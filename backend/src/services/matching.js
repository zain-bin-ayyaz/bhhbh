// =====================================================================
// The core business logic of FYP Connect: fair, automatic forwarding.
//
//  1. A group picks 3 supervisors (rank 1, 2, 3).
//  2. Only ONE request is "pending" at a time (starting with rank 1).
//  3. If a supervisor rejects -> the request moves to the next choice.
//  4. If the next supervisor is already full -> skip them automatically.
//  5. If nobody is left -> group becomes "unassigned" and the
//     coordinator places it manually.
//  6. When a supervisor becomes full, their other pending requests are
//     forwarded automatically so no group waits for nothing.
// =====================================================================

class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function log(client, groupId, message) {
  await client.query('INSERT INTO activity_log (group_id, message) VALUES ($1, $2)', [groupId, message]);
}

// How many groups a supervisor has, and how many they can take
async function getLoad(client, supervisorId) {
  const { rows } = await client.query(
    `SELECT u.name, COALESCE(sp.capacity, 0) AS capacity,
            (SELECT COUNT(*)::int FROM groups g WHERE g.supervisor_id = u.id) AS taken
       FROM users u
       LEFT JOIN supervisor_profiles sp ON sp.user_id = u.id
      WHERE u.id = $1`,
    [supervisorId]
  );
  const r = rows[0];
  return { name: r.name, capacity: r.capacity, taken: r.taken, isFull: r.taken >= r.capacity };
}

// Send the group's request to its next available choice
async function forwardToNext(client, groupId) {
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { rows } = await client.query(
      `SELECT p.id, p.rank, p.supervisor_id, u.is_active
         FROM preferences p JOIN users u ON u.id = p.supervisor_id
        WHERE p.group_id = $1 AND p.status = 'waiting'
        ORDER BY p.rank LIMIT 1`,
      [groupId]
    );

    if (rows.length === 0) {
      await client.query(`UPDATE groups SET status = 'unassigned' WHERE id = $1`, [groupId]);
      await log(client, groupId, 'No choices left. Waiting for the coordinator to place this group.');
      return { status: 'unassigned' };
    }

    const next = rows[0];
    const load = await getLoad(client, next.supervisor_id);

    if (load.isFull || !next.is_active) {
      const reason = load.isFull ? 'Supervisor is full' : 'Supervisor account is inactive';
      await client.query(
        `UPDATE preferences SET status = 'skipped', note = $2, responded_at = NOW() WHERE id = $1`,
        [next.id, reason]
      );
      await log(client, groupId, `Choice ${next.rank} (${load.name}) skipped automatically: ${reason}.`);
      continue; // try the next choice
    }

    await client.query(`UPDATE preferences SET status = 'pending', sent_at = NOW() WHERE id = $1`, [next.id]);
    await client.query(`UPDATE groups SET status = 'pending' WHERE id = $1`, [groupId]);
    await log(client, groupId, `Request sent to ${load.name} (choice ${next.rank}).`);
    return { status: 'pending', supervisorId: next.supervisor_id };
  }
}

// Called when a group submits its top-3
async function submitPreferences(client, groupId, supervisorIds) {
  if (!Array.isArray(supervisorIds) || supervisorIds.length !== 3) {
    throw new AppError(400, 'Please choose exactly 3 supervisors');
  }
  if (new Set(supervisorIds.map(Number)).size !== 3) {
    throw new AppError(400, 'Please choose 3 different supervisors');
  }
  const { rows } = await client.query(
    `SELECT COUNT(*)::int AS n FROM users WHERE id = ANY($1::int[]) AND role = 'supervisor' AND is_active`,
    [supervisorIds.map(Number)]
  );
  if (rows[0].n !== 3) throw new AppError(400, 'One of the chosen supervisors is not valid');

  for (let i = 0; i < 3; i++) {
    await client.query(
      'INSERT INTO preferences (group_id, supervisor_id, rank) VALUES ($1, $2, $3)',
      [groupId, Number(supervisorIds[i]), i + 1]
    );
  }
  await log(client, groupId, 'Group submitted its top-3 supervisor choices.');
  return forwardToNext(client, groupId);
}

// Assign the group and close its other choices
async function assignGroup(client, groupId, supervisorId) {
  await client.query(`UPDATE groups SET status = 'assigned', supervisor_id = $2 WHERE id = $1`, [groupId, supervisorId]);
  await client.query(
    `UPDATE preferences SET status = 'skipped', note = 'Group already assigned', responded_at = NOW()
      WHERE group_id = $1 AND status IN ('waiting', 'pending') AND supervisor_id <> $2`,
    [groupId, supervisorId]
  );
}

// If the supervisor just became full, move their other pending requests on
async function releaseIfFull(client, supervisorId) {
  const load = await getLoad(client, supervisorId);
  if (!load.isFull) return;
  const { rows } = await client.query(
    `SELECT id, group_id FROM preferences WHERE supervisor_id = $1 AND status = 'pending'`,
    [supervisorId]
  );
  for (const p of rows) {
    await client.query(
      `UPDATE preferences SET status = 'skipped', note = 'Supervisor became full', responded_at = NOW() WHERE id = $1`,
      [p.id]
    );
    await log(client, p.group_id, `${load.name} is now full. Moving request to the next choice.`);
    await forwardToNext(client, p.group_id);
  }
}

async function getPendingRequest(client, prefId, supervisorId) {
  const { rows } = await client.query(
    `SELECT * FROM preferences WHERE id = $1 AND supervisor_id = $2 FOR UPDATE`,
    [prefId, supervisorId]
  );
  if (rows.length === 0) throw new AppError(404, 'Request not found');
  if (rows[0].status !== 'pending') throw new AppError(400, 'This request was already answered');
  return rows[0];
}

async function acceptRequest(client, prefId, supervisorId) {
  const pref = await getPendingRequest(client, prefId, supervisorId);
  const load = await getLoad(client, supervisorId);
  if (load.isFull) throw new AppError(400, 'You are already full. Increase your capacity first.');

  await client.query(
    `UPDATE preferences SET status = 'accepted', responded_at = NOW() WHERE id = $1`,
    [pref.id]
  );
  await assignGroup(client, pref.group_id, supervisorId);
  await log(client, pref.group_id, `${load.name} accepted the request. Group is assigned.`);
  await releaseIfFull(client, supervisorId);
}

async function rejectRequest(client, prefId, supervisorId, reason) {
  const pref = await getPendingRequest(client, prefId, supervisorId);
  const load = await getLoad(client, supervisorId);
  await client.query(
    `UPDATE preferences SET status = 'rejected', note = $2, responded_at = NOW() WHERE id = $1`,
    [pref.id, reason || null]
  );
  await log(client, pref.group_id, `${load.name} declined the request${reason ? `: "${reason}"` : ''}.`);
  return forwardToNext(client, pref.group_id);
}

// Coordinator places a group by hand
async function manualAssign(client, groupId, supervisorId) {
  const { rows } = await client.query('SELECT * FROM groups WHERE id = $1 FOR UPDATE', [groupId]);
  if (rows.length === 0) throw new AppError(404, 'Group not found');
  if (rows[0].status === 'assigned') throw new AppError(400, 'This group already has a supervisor');

  const sup = await client.query(`SELECT id FROM users WHERE id = $1 AND role = 'supervisor' AND is_active`, [supervisorId]);
  if (sup.rows.length === 0) throw new AppError(400, 'Supervisor not found');

  const load = await getLoad(client, supervisorId);
  if (load.isFull) throw new AppError(400, `${load.name} is already full (${load.taken}/${load.capacity})`);

  await client.query(
    `UPDATE preferences SET status = 'accepted', responded_at = NOW(), note = 'Assigned by coordinator'
      WHERE group_id = $1 AND supervisor_id = $2`,
    [groupId, supervisorId]
  );
  await assignGroup(client, groupId, supervisorId);
  await log(client, groupId, `Coordinator assigned the group to ${load.name}.`);
  await releaseIfFull(client, supervisorId);
}

module.exports = {
  AppError,
  getLoad,
  submitPreferences,
  acceptRequest,
  rejectRequest,
  manualAssign,
  forwardToNext,
};
