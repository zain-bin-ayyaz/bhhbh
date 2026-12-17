// /api/auth  -> login, register (students), current user
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { query } = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { wrap } = require('../utils');

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, roll_no: u.roll_no });

router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  const { rows } = await query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  if (!user.is_active) return res.status(403).json({ error: 'Your account is disabled. Contact the admin.' });

  res.json({ token: signToken(user), user: publicUser(user) });
}));

// Students can create their own account
router.post('/register', wrap(async (req, res) => {
  const { name, email, password, roll_no } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const exists = await query('SELECT 1 FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
  if (exists.rows.length) return res.status(409).json({ error: 'This email is already registered' });

  const hash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role, roll_no)
     VALUES ($1, $2, $3, 'student', $4) RETURNING *`,
    [name.trim(), email.trim().toLowerCase(), hash, roll_no || null]
  );
  res.status(201).json({ token: signToken(rows[0]), user: publicUser(rows[0]) });
}));

router.get('/me', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  res.json(publicUser(rows[0]));
}));

// Any logged-in user can change their own password
router.put('/password', requireAuth, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current and new password are required' });
  }
  if (newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });

  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
    return res.status(401).json({ error: 'Current password is wrong' });
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, user.id]);
  res.json({ ok: true });
}));

module.exports = router;
