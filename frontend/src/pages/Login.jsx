import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../App.jsx';
import { Alert } from '../components/ui.jsx';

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
      <div className="auth-hero">
        <div className="brand big">
          <span className="logo">FC</span>
          <span>FYP Connect</span>
        </div>
        <h1>Find your FYP supervisor, fairly.</h1>
        <p>
          Make a group, pick your top 3 supervisors, and let the system forward your request automatically if
          someone says no.
        </p>
        <ul className="hero-points">
          <li>See every supervisor's research areas and free slots</li>
          <li>Automatic forwarding to your next choice</li>
          <li>Coordinator sees all groups on one page</li>
        </ul>
      </div>

      <form className="auth-card" onSubmit={submit}>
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
        <button className="btn btn-primary full" disabled={busy}>
          {busy ? 'Logging in...' : 'Log in'}
        </button>
        <p className="muted small center">
          New student? <Link to="/register">Create an account</Link>
        </p>

        <div className="demo">
          <div className="muted small">Demo accounts (password: password123)</div>
          <div className="demo-buttons">
            {DEMO.map(([label, mail]) => (
              <button
                type="button"
                key={mail}
                className="btn btn-light"
                onClick={() => {
                  setEmail(mail);
                  setPassword('password123');
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}
