// /api/student -> everything a student does: make a group, add members, send top-3
const router = require('express').Router();
const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { loadGroups } = require('../services/groups');
const { submitPreferences, AppError } = require('../services/matching');
const { wrap } = require('../utils');

const MAX_GROUP_SIZE = Number(process.env.MAX_GROUP_SIZE || 3);

router.use(requireAuth, requireRole('student'));

async function myGroupId(studentId) {
  const { rows } = await query('SELECT group_id FROM group_members WHERE student_id = $1', [studentId]);
  return rows[0]?.group_id || null;
}

async function requireLeader(req) {
  const gid = await myGroupId(req.user.id);
  if (!gid) throw new AppError(400, 'You are not in a group yet');
  const { rows } = await query('SELECT * FROM groups WHERE id = $1', [gid]);
  if (rows[0].leader_id !== req.user.id) throw new AppError(403, 'Only the group leader can do this');
  return rows[0];
}

// My group (or null)
router.get('/group', wrap(async (req, res) => {
  const gid = await myGroupId(req.user.id);
  if (!gid) return res.json({ group: null, maxGroupSize: MAX_GROUP_SIZE });
  const [group] = await loadGroups('WHERE g.id = $1', [gid]);
  res.json({ group, maxGroupSize: MAX_GROUP_SIZE });
}));

// Create a group (I become the leader)
router.post('/group', wrap(async (req, res) => {
  const { name, project_title, project_description, domain, tech_stack, objectives } = req.body || {};
  if (!name || !project_title) return res.status(400).json({ error: 'Group name and project title are required' });
  if (await myGroupId(req.user.id)) return res.status(400).json({ error: 'You are already in a group' });

  const gid = await withTransaction(async (c) => {
    const g = await c.query(
      `INSERT INTO groups (name, project_title, project_description, leader_id, domain, tech_stack, objectives)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [name.trim(), project_title.trim(), project_description || '', req.user.id, domain || '', tech_stack || '', objectives || '']
    );
    await c.query('INSERT INTO group_members (group_id, student_id) VALUES ($1, $2)', [g.rows[0].id, req.user.id]);
    await c.query('INSERT INTO activity_log (group_id, message) VALUES ($1, $2)', [g.rows[0].id, `Group created by ${req.user.name}.`]);
    return g.rows[0].id;
  });
  const [group] = await loadGroups('WHERE g.id = $1', [gid]);
  res.status(201).json({ group });
}));

// Students who are not in any group yet (to add as members)
router.get('/available-students', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT id, name, email, roll_no FROM users
      WHERE role = 'student' AND is_active
        AND id NOT IN (SELECT student_id FROM group_members)
      ORDER BY name`
  );
  res.json(rows);
}));

// Leader adds a member by email
router.post('/group/members', wrap(async (req, res) => {
  const group = await requireLeader(req);
  if (group.status !== 'forming') throw new AppError(400, 'You cannot change members after sending requests');

  const { email } = req.body || {};
  const { rows } = await query(`SELECT id, name FROM users WHERE LOWER(email) = LOWER($1) AND role = 'student' AND is_active`, [(email || '').trim()]);
  if (!rows[0]) throw new AppError(404, 'No student found with this email');
  if (await myGroupId(rows[0].id)) throw new AppError(400, `${rows[0].name} is already in a group`);

  const count = await query('SELECT COUNT(*)::int AS n FROM group_members WHERE group_id = $1', [group.id]);
  if (count.rows[0].n >= MAX_GROUP_SIZE) throw new AppError(400, `A group can have at most ${MAX_GROUP_SIZE} members`);

  await query('INSERT INTO group_members (group_id, student_id) VALUES ($1, $2)', [group.id, rows[0].id]);
  await query('INSERT INTO activity_log (group_id, message) VALUES ($1, $2)', [group.id, `${rows[0].name} joined the group.`]);
  const [full] = await loadGroups('WHERE g.id = $1', [group.id]);
  res.json({ group: full });
}));

// Leader removes a member
router.delete('/group/members/:studentId', wrap(async (req, res) => {
  const group = await requireLeader(req);
  if (group.status !== 'forming') throw new AppError(400, 'You cannot change members after sending requests');
  const sid = Number(req.params.studentId);
  if (sid === req.user.id) throw new AppError(400, 'The leader cannot be removed');

  await query('DELETE FROM group_members WHERE group_id = $1 AND student_id = $2', [group.id, sid]);
  const [full] = await loadGroups('WHERE g.id = $1', [group.id]);
  res.json({ group: full });
}));

// Leader sends the top-3 choices -> request goes to choice 1 automatically
router.post('/group/preferences', wrap(async (req, res) => {
  const group = await requireLeader(req);
  if (group.status !== 'forming') throw new AppError(400, 'Choices were already sent');

  await withTransaction((c) => submitPreferences(c, group.id, (req.body || {}).supervisorIds));
  const [full] = await loadGroups('WHERE g.id = $1', [group.id]);
  res.json({ group: full });
}));

// Leader edits the proposal (only while still forming)
router.put('/group', wrap(async (req, res) => {
  const group = await requireLeader(req);
  if (group.status !== 'forming') throw new AppError(400, 'You cannot edit the proposal after sending requests');
  const { project_title, project_description, domain, tech_stack, objectives } = req.body || {};
  if (!project_title) throw new AppError(400, 'Project title is required');
  await query(
    `UPDATE groups SET project_title = $2, project_description = $3, domain = $4, tech_stack = $5, objectives = $6 WHERE id = $1`,
    [group.id, project_title.trim(), project_description || '', domain || '', tech_stack || '', objectives || '']
  );
  const [full] = await loadGroups('WHERE g.id = $1', [group.id]);
  res.json({ group: full });
}));

// ---------- Project tracking ----------

// Any member submits (or re-submits) work for a milestone
router.post('/submissions', wrap(async (req, res) => {
  const gid = await myGroupId(req.user.id);
  if (!gid) throw new AppError(400, 'You are not in a group yet');
  const { rows: g } = await query('SELECT status FROM groups WHERE id = $1', [gid]);
  if (g[0].status !== 'assigned') throw new AppError(400, 'You can submit work after a supervisor is assigned');

  const { milestoneId, link, note } = req.body || {};
  if (!link || !/^https?:\/\//i.test(link.trim())) throw new AppError(400, 'Please give a valid link (Google Drive, GitHub, etc.)');
  const { rows: m } = await query('SELECT title FROM milestones WHERE id = $1', [Number(milestoneId)]);
  if (!m[0]) throw new AppError(404, 'Milestone not found');

  const { rows: old } = await query('SELECT status FROM submissions WHERE group_id = $1 AND milestone_id = $2', [gid, Number(milestoneId)]);
  if (old[0]?.status === 'approved') throw new AppError(400, 'This milestone is already approved');

  await query(
    `INSERT INTO submissions (group_id, milestone_id, link, note) VALUES ($1, $2, $3, $4)
     ON CONFLICT (group_id, milestone_id)
     DO UPDATE SET link = $3, note = $4, status = 'submitted', submitted_at = NOW()`,
    [gid, Number(milestoneId), link.trim(), note || '']
  );
  await query('INSERT INTO activity_log (group_id, message) VALUES ($1, $2)', [
    gid, `${req.user.name} submitted: ${m[0].title}${old[0] ? ' (updated)' : ''}.`,
  ]);
  res.json({ ok: true });
}));

// Leader deletes the group (only while still forming)
router.delete('/group', wrap(async (req, res) => {
  const group = await requireLeader(req);
  if (group.status !== 'forming') throw new AppError(400, 'You cannot delete a group after sending requests');
  await query('DELETE FROM groups WHERE id = $1', [group.id]);
  res.json({ ok: true });
}));

module.exports = router;
