// /api/admin -> manage user accounts (create, activate/deactivate, reset password, delete)
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { AppError } = require('../services/matching');
const { wrap } = require('../utils');

const ROLES = ['student', 'supervisor', 'coordinator', 'admin'];

router.use(requireAuth, requireRole('admin'));

router.get('/users', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.role, u.roll_no, u.is_active, u.created_at,
            sp.research_areas, sp.capacity
       FROM users u LEFT JOIN supervisor_profiles sp ON sp.user_id = u.id
      ORDER BY u.role, u.name`
  );
  res.json(rows);
}));

router.post('/users', wrap(async (req, res) => {
  const { name, email, password, role, roll_no, research_areas, capacity } = req.body || {};
  if (!name || !email || !password || !role) throw new AppError(400, 'Name, email, password and role are required');
  if (!ROLES.includes(role)) throw new AppError(400, 'Invalid role');
  if (password.length < 6) throw new AppError(400, 'Password must be at least 6 characters');

  const exists = await query('SELECT 1 FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
  if (exists.rows.length) throw new AppError(409, 'This email is already registered');

  const hash = await bcrypt.hash(password, 10);
  const user = await withTransaction(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO users (name, email, password_hash, role, roll_no) VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role, roll_no, is_active`,
      [name.trim(), email.trim().toLowerCase(), hash, role, roll_no || null]
    );
    if (role === 'supervisor') {
      await c.query(
        'INSERT INTO supervisor_profiles (user_id, research_areas, capacity) VALUES ($1, $2, $3)',
        [rows[0].id, research_areas || '', Number(capacity) || 2]
      );
    }
    return rows[0];
  });
  res.status(201).json(user);
}));

router.patch('/users/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  const { is_active, password } = req.body || {};
  if (id === req.user.id && is_active === false) throw new AppError(400, 'You cannot disable your own account');

  if (typeof is_active === 'boolean') {
    await query('UPDATE users SET is_active = $2 WHERE id = $1', [id, is_active]);
  }
  if (password) {
    if (password.length < 6) throw new AppError(400, 'Password must be at least 6 characters');
    await query('UPDATE users SET password_hash = $2 WHERE id = $1', [id, await bcrypt.hash(password, 10)]);
  }
  res.json({ ok: true });
}));

router.delete('/users/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) throw new AppError(400, 'You cannot delete your own account');
  const busy = await query(
    `SELECT 1 FROM groups WHERE supervisor_id = $1
     UNION SELECT 1 FROM preferences WHERE supervisor_id = $1 AND status = 'pending'`,
    [id]
  );
  if (busy.rows.length) throw new AppError(400, 'This supervisor has groups or pending requests. Disable the account instead.');
  await query('DELETE FROM users WHERE id = $1', [id]);
  res.json({ ok: true });
}));

module.exports = router;
