// /api/supervisors -> public list of supervisors with research areas and free slots
const router = require('express').Router();
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { wrap } = require('../utils');

router.get('/', requireAuth, wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, sp.research_areas, sp.capacity,
            (SELECT COUNT(*)::int FROM groups g WHERE g.supervisor_id = u.id) AS taken
       FROM users u
       JOIN supervisor_profiles sp ON sp.user_id = u.id
      WHERE u.role = 'supervisor' AND u.is_active
      ORDER BY u.name`
  );
  res.json(rows.map((r) => ({ ...r, available: Math.max(r.capacity - r.taken, 0) })));
}));

// Project deadlines (everyone can see them)
router.get('/milestones', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM milestones ORDER BY due_date');
  res.json(rows);
}));

module.exports = router;
