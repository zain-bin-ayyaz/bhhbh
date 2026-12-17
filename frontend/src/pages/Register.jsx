import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert } from '../components/ui.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', roll_no: '', password: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await register(form);
      navigate('/student');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="auth-page single">
      <motion.form
        className="auth-card"
        onSubmit={submit}
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <h2>Create student account</h2>
        <Alert>{error}</Alert>
        <label>
          Full name
          <input value={form.name} onChange={set('name')} required />
        </label>
        <label>
          University email
          <input type="email" value={form.email} onChange={set('email')} required />
        </label>
        <label>
          Roll number
          <input value={form.roll_no} onChange={set('roll_no')} placeholder="FA22-BSE-001" />
        </label>
        <label>
          Password
          <input type="password" value={form.password} onChange={set('password')} minLength={6} required />
        </label>
        <motion.button className="btn btn-primary full" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
          Create account
        </motion.button>
        <p className="muted small center">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </motion.form>
    </div>
  );
}
