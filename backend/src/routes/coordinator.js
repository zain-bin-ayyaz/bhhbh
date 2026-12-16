// /api/coordinator -> see every group on one page and place groups that are left
const router = require('express').Router();
const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { loadGroups } = require('../services/groups');
const { manualAssign } = require('../services/matching');
const { wrap } = require('../utils');

router.use(requireAuth, requireRole('coordinator', 'admin'));

router.get('/overview', wrap(async (req, res) => {
  const groups = await loadGroups();
  const { rows: supervisors } = await query(
    `SELECT u.id, u.name, sp.research_areas, sp.capacity,
            (SELECT COUNT(*)::int FROM groups g WHERE g.supervisor_id = u.id) AS taken,
            (SELECT COUNT(*)::int FROM preferences p WHERE p.supervisor_id = u.id AND p.status = 'pending') AS pending
       FROM users u JOIN supervisor_profiles sp ON sp.user_id = u.id
      WHERE u.role = 'supervisor' AND u.is_active
      ORDER BY u.name`
  );
  const { rows: s } = await query(
    `SELECT COUNT(*)::int AS students,
            (SELECT COUNT(*)::int FROM group_members) AS in_groups
       FROM users WHERE role = 'student' AND is_active`
  );
  const { rows: milestones } = await query('SELECT * FROM milestones ORDER BY due_date');
  const count = (st) => groups.filter((g) => g.status === st).length;

  // A milestone is "late" for an assigned group if its due date passed and nothing was submitted
  const today = new Date().toISOString().slice(0, 10);
  const past = milestones.filter((m) => m.due_date < today);
  let late = 0;
  for (const g of groups.filter((x) => x.status === 'assigned')) {
    g.late = past.filter((m) => !g.submissions.some((s) => s.milestone_id === m.id)).map((m) => m.title);
    late += g.late.length;
  }

  res.json({
    stats: {
      totalGroups: groups.length,
      forming: count('forming'),
      pending: count('pending'),
      assigned: count('assigned'),
      unassigned: count('unassigned'),
      students: s[0].students,
      studentsWithoutGroup: s[0].students - s[0].in_groups,
      totalCapacity: supervisors.reduce((a, x) => a + x.capacity, 0),
      lateSubmissions: late,
    },
    groups,
    supervisors,
    milestones,
  });
}));

router.post('/groups/:id/assign', wrap(async (req, res) => {
  await withTransaction((c) => manualAssign(c, Number(req.params.id), Number((req.body || {}).supervisorId)));
  res.json({ ok: true });
}));

// ---------- Milestones (project deadlines) ----------
router.post('/milestones', wrap(async (req, res) => {
  const { title, description, due_date } = req.body || {};
  if (!title || !due_date) return res.status(400).json({ error: 'Title and due date are required' });
  const { rows } = await query(
    'INSERT INTO milestones (title, description, due_date) VALUES ($1, $2, $3) RETURNING *',
    [title.trim(), description || '', due_date]
  );
  res.status(201).json(rows[0]);
}));

router.delete('/milestones/:id', wrap(async (req, res) => {
  await query('DELETE FROM milestones WHERE id = $1', [Number(req.params.id)]);
  res.json({ ok: true });
}));

module.exports = router;
