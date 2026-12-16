// /api/supervisor -> see requests, accept / reject, update research areas & capacity
const router = require('express').Router();
const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { loadGroups } = require('../services/groups');
const { acceptRequest, rejectRequest, getLoad, AppError } = require('../services/matching');
const { wrap } = require('../utils');

router.use(requireAuth, requireRole('supervisor'));

// Dashboard data: pending requests + my groups + past decisions
router.get('/dashboard', wrap(async (req, res) => {
  const me = req.user.id;
  const pending = await loadGroups(
    `WHERE g.id IN (SELECT group_id FROM preferences WHERE supervisor_id = $1 AND status = 'pending')`, [me]
  );
  const mine = await loadGroups('WHERE g.supervisor_id = $1', [me]);
  const { rows: history } = await query(
    `SELECT p.id, p.rank, p.status, p.note, p.responded_at, g.name AS group_name, g.project_title
       FROM preferences p JOIN groups g ON g.id = p.group_id
      WHERE p.supervisor_id = $1 AND p.status IN ('accepted', 'rejected')
      ORDER BY p.responded_at DESC NULLS LAST`,
    [me]
  );
  const { rows: prof } = await query('SELECT research_areas, capacity FROM supervisor_profiles WHERE user_id = $1', [me]);
  const load = await getLoad({ query }, me);

  // attach the preference id + rank (for the accept/reject buttons)
  const pendingWithPref = pending.map((g) => {
    const p = g.preferences.find((x) => x.supervisor_id === me && x.status === 'pending');
    return { ...g, preference_id: p.id, my_rank: p.rank };
  });

  res.json({
    profile: prof[0] || { research_areas: '', capacity: 0 },
    load,
    pending: pendingWithPref,
    groups: mine,
    history,
  });
}));

router.post('/requests/:prefId/accept', wrap(async (req, res) => {
  await withTransaction((c) => acceptRequest(c, Number(req.params.prefId), req.user.id));
  res.json({ ok: true });
}));

router.post('/requests/:prefId/reject', wrap(async (req, res) => {
  const reason = (req.body || {}).reason;
  await withTransaction((c) => rejectRequest(c, Number(req.params.prefId), req.user.id, reason));
  res.json({ ok: true });
}));

// Review a group's submission: approve or ask for changes
router.post('/submissions/:id/review', wrap(async (req, res) => {
  const { status, feedback, marks } = req.body || {};
  if (!['approved', 'changes'].includes(status)) throw new AppError(400, 'Choose Approve or Needs changes');
  if (status === 'changes' && !feedback) throw new AppError(400, 'Please write what needs to change');
  const m = marks === '' || marks === undefined || marks === null ? null : Number(marks);
  if (m !== null && (!Number.isInteger(m) || m < 0 || m > 10)) throw new AppError(400, 'Marks must be from 0 to 10');

  const { rows } = await query(
    `SELECT s.id, s.group_id, ms.title FROM submissions s
       JOIN groups g ON g.id = s.group_id JOIN milestones ms ON ms.id = s.milestone_id
      WHERE s.id = $1 AND g.supervisor_id = $2`,
    [Number(req.params.id), req.user.id]
  );
  if (!rows[0]) throw new AppError(404, 'Submission not found');

  await query(
    `UPDATE submissions SET status = $2, feedback = $3, marks = $4, reviewed_at = NOW() WHERE id = $1`,
    [rows[0].id, status, feedback || null, m]
  );
  await query('INSERT INTO activity_log (group_id, message) VALUES ($1, $2)', [
    rows[0].group_id,
    `${req.user.name} reviewed ${rows[0].title}: ${status === 'approved' ? 'Approved' : 'Needs changes'}${m !== null ? ` (${m}/10)` : ''}.`,
  ]);
  res.json({ ok: true });
}));

router.put('/profile', wrap(async (req, res) => {
  const { research_areas, capacity } = req.body || {};
  const cap = Number(capacity);
  if (!Number.isInteger(cap) || cap < 0 || cap > 10) throw new AppError(400, 'Capacity must be a number from 0 to 10');

  const load = await getLoad({ query }, req.user.id);
  if (cap < load.taken) throw new AppError(400, `You already have ${load.taken} groups. Capacity cannot be lower than that.`);

  await query(
    `INSERT INTO supervisor_profiles (user_id, research_areas, capacity) VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE SET research_areas = $2, capacity = $3`,
    [req.user.id, research_areas || '', cap]
  );
  res.json({ ok: true });
}));

module.exports = router;
