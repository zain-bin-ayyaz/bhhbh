import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
      <form className="auth-card" onSubmit={submit}>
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
        <button className="btn btn-primary full">Create account</button>
        <p className="muted small center">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
