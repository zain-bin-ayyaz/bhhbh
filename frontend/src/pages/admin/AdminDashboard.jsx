// Admin module: manage user accounts
import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext.jsx';
import { Alert, StatCard } from '../../components/ui.jsx';

const EMPTY = { name: '', email: '', password: '', role: 'student', roll_no: '', research_areas: '', capacity: 2 };

export default function AdminDashboard() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [roleFilter, setRoleFilter] = useState('all');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = () => api('/admin/users').then(setUsers).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const run = async (fn, msg) => {
    setError('');
    setSuccess('');
    try {
      await fn();
      setSuccess(msg);
      await load();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const count = (r) => users.filter((u) => u.role === r).length;
  const shown = users.filter(
    (u) => (roleFilter === 'all' || u.role === roleFilter) && `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Admin — user accounts</h1>
          <p className="muted">Create accounts, disable them, or reset passwords.</p>
        </div>
      </div>

      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert type="success" onClose={() => setSuccess('')}>{success}</Alert>

      <div className="stats">
        <StatCard label="Students" value={count('student')} tone="blue" />
        <StatCard label="Supervisors" value={count('supervisor')} tone="green" />
        <StatCard label="Coordinators" value={count('coordinator')} tone="amber" />
        <StatCard label="Disabled" value={users.filter((u) => !u.is_active).length} tone="red" />
      </div>

      <div className="grid-admin">
        <form
          className="card"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(() => api('/admin/users', { method: 'POST', body: form }), `Account created for ${form.name}.`);
            if (ok) setForm(EMPTY);
          }}
        >
          <h3>Add a user</h3>
          <label>
            Role
            <select value={form.role} onChange={set('role')}>
              <option value="student">Student</option>
              <option value="supervisor">Supervisor</option>
              <option value="coordinator">Coordinator</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label>
            Full name
            <input value={form.name} onChange={set('name')} required />
          </label>
          <label>
            Email
            <input type="email" value={form.email} onChange={set('email')} required />
          </label>
          <label>
            Temporary password
            <input value={form.password} onChange={set('password')} minLength={6} required />
          </label>
          {form.role === 'student' && (
            <label>
              Roll number
              <input value={form.roll_no} onChange={set('roll_no')} />
            </label>
          )}
          {form.role === 'supervisor' && (
            <>
              <label>
                Research areas
                <input value={form.research_areas} onChange={set('research_areas')} placeholder="AI, Web, Security" />
              </label>
              <label>
                Capacity (groups)
                <input type="number" min={0} max={10} value={form.capacity} onChange={set('capacity')} />
              </label>
            </>
          )}
          <button className="btn btn-primary">Create account</button>
        </form>

        <section className="card">
          <div className="section-head">
            <h3>All users</h3>
            <div className="row-actions">
              <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                <option value="all">All roles</option>
                <option value="student">Students</option>
                <option value="supervisor">Supervisors</option>
                <option value="coordinator">Coordinators</option>
                <option value="admin">Admins</option>
              </select>
              <input className="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((u) => (
                <tr key={u.id} className={u.is_active ? '' : 'row-disabled'}>
                  <td>
                    <strong>{u.name}</strong>
                    <div className="muted small">{u.email}</div>
                  </td>
                  <td>
                    <span className={`role-chip role-${u.role}`}>{u.role}</span>
                  </td>
                  <td>{u.is_active ? 'Active' : 'Disabled'}</td>
                  <td>
                    {u.id !== me.id && (
                      <div className="row-actions">
                        <button
                          className="btn btn-light small"
                          onClick={() =>
                            run(
                              () => api(`/admin/users/${u.id}`, { method: 'PATCH', body: { is_active: !u.is_active } }),
                              `${u.name} is now ${u.is_active ? 'disabled' : 'active'}.`
                            )
                          }
                        >
                          {u.is_active ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          className="btn btn-light small"
                          onClick={() => {
                            const p = window.prompt(`New password for ${u.name} (min 6 characters):`);
                            if (p) run(() => api(`/admin/users/${u.id}`, { method: 'PATCH', body: { password: p } }), 'Password reset.');
                          }}
                        >
                          Reset password
                        </button>
                        <button
                          className="btn btn-danger-ghost small"
                          onClick={() =>
                            window.confirm(`Delete ${u.name}? This cannot be undone.`) &&
                            run(() => api(`/admin/users/${u.id}`, { method: 'DELETE' }), `${u.name} was deleted.`)
                          }
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
