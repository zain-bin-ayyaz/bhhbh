import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../App.jsx';
import { Alert, listContainer, listItem } from '../components/ui.jsx';

const DEMO = [
  ['Student', 'student1@fyp.edu'],
  ['Supervisor', 'ayesha@fyp.edu'],
  ['Coordinator', 'coordinator@fyp.edu'],
  ['Admin', 'admin@fyp.edu'],
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await login(email, password);
      navigate(homeFor(u.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <motion.div className="auth-hero" variants={listContainer} initial="hidden" animate="show">
        <motion.div className="brand big" variants={listItem}>
          <span className="logo">FC</span>
          <span>FYP Connect</span>
        </motion.div>
        <motion.h1 variants={listItem}>Find your FYP supervisor, fairly.</motion.h1>
        <motion.p variants={listItem}>
          Make a group, pick your top 3 supervisors, and let the system forward your request automatically if
          someone says no.
        </motion.p>
        <motion.ul className="hero-points" variants={listContainer}>
          <motion.li variants={listItem}>See every supervisor's research areas and free slots</motion.li>
          <motion.li variants={listItem}>Automatic forwarding to your next choice</motion.li>
          <motion.li variants={listItem}>Coordinator sees all groups on one page</motion.li>
        </motion.ul>
      </motion.div>

      <motion.form
        className="auth-card"
        onSubmit={submit}
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      >
        <h2>Log in</h2>
        <Alert>{error}</Alert>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <motion.button
          className="btn btn-primary full"
          disabled={busy}
          whileHover={{ scale: busy ? 1 : 1.02 }}
          whileTap={{ scale: busy ? 1 : 0.98 }}
        >
          {busy ? 'Logging in...' : 'Log in'}
        </motion.button>
        <p className="muted small center">
          New student? <Link to="/register">Create an account</Link>
        </p>

        <div className="demo">
          <div className="muted small">Demo accounts (password: password123)</div>
          <motion.div className="demo-buttons" variants={listContainer} initial="hidden" animate="show">
            {DEMO.map(([label, mail]) => (
              <motion.button
                type="button"
                key={mail}
                className="btn btn-light"
                variants={listItem}
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  setEmail(mail);
                  setPassword('password123');
                }}
              >
                {label}
              </motion.button>
            ))}
          </motion.div>
        </div>
      </motion.form>
    </div>
  );
}
