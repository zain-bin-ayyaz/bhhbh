// Coordinator module: all groups on one page + place groups that are left
import { useEffect, useState } from 'react';
import { api } from '../../api';
import {
  ActivityList, Alert, CapacityBar, PreferenceList, StatCard, StatusBadge, ProposalDetails, ProgressBar, formatDate, isPast,
} from '../../components/ui.jsx';

const FILTERS = [
  ['all', 'All'],
  ['unassigned', 'Needs coordinator'],
  ['pending', 'Waiting for reply'],
  ['assigned', 'Assigned'],
  ['forming', 'Forming'],
];

export default function CoordinatorDashboard() {
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = () => api('/coordinator/overview').then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const assign = async (group, supervisorId) => {
    setError('');
    setSuccess('');
    try {
      await api(`/coordinator/groups/${group.id}/assign`, { method: 'POST', body: { supervisorId: Number(supervisorId) } });
      setSuccess(`${group.name} was assigned.`);
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  if (!data) return <p className="muted">Loading...</p>;
  const { stats, groups, supervisors, milestones } = data;
  const runSimple = async (fn, msg) => {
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
  const shown = groups.filter(
    (g) =>
      (filter === 'all' || g.status === filter) &&
      `${g.name} ${g.project_title} ${g.members.map((m) => m.name).join(' ')}`.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Coordinator dashboard</h1>
          <p className="muted">Every group and every supervisor on one page.</p>
        </div>
        <button className="btn btn-light" onClick={load}>
          Refresh
        </button>
      </div>

      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert type="success" onClose={() => setSuccess('')}>{success}</Alert>

      <div className="stats">
        <StatCard label="Total groups" value={stats.totalGroups} />
        <StatCard label="Assigned" value={stats.assigned} tone="green" />
        <StatCard label="Waiting for reply" value={stats.pending} tone="amber" />
        <StatCard label="Need coordinator" value={stats.unassigned} tone="red" />
        <StatCard label="Students without group" value={stats.studentsWithoutGroup} tone="blue" />
        <StatCard label="Late submissions" value={stats.lateSubmissions} tone="red" />
      </div>

      <section className="card">
        <div className="section-head">
          <h3>All groups</h3>
          <input className="search" placeholder="Search group, project or student" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="tabs">
          {FILTERS.map(([key, label]) => (
            <button key={key} className={`tab ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
              {label}
              <span className="tab-count">{key === 'all' ? groups.length : groups.filter((g) => g.status === key).length}</span>
            </button>
          ))}
        </div>

        <table className="table">
          <thead>
            <tr>
              <th>Group</th>
              <th>Members</th>
              <th>Status</th>
              <th>Supervisor / current request</th>
              <th>Progress</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((g) => {
              const current = g.preferences.find((p) => p.status === 'pending');
              return (
                <GroupRow
                  key={g.id}
                  group={g}
                  current={current}
                  open={open === g.id}
                  onToggle={() => setOpen(open === g.id ? null : g.id)}
                  supervisors={supervisors}
                  totalMilestones={milestones.length}
                  onAssign={(sid) => assign(g, sid)}
                />
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={6} className="muted center">
                  No groups here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <MilestoneManager
        milestones={milestones}
        onAdd={(body) => runSimple(() => api('/coordinator/milestones', { method: 'POST', body }), `Milestone "${body.title}" added.`)}
        onDelete={(m) =>
          window.confirm(`Delete "${m.title}"? Submissions for it will also be deleted.`) &&
          runSimple(() => api(`/coordinator/milestones/${m.id}`, { method: 'DELETE' }), 'Milestone deleted.')
        }
      />

      <section className="card">
        <h3>Supervisor load</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Supervisor</th>
              <th>Research areas</th>
              <th>Pending requests</th>
              <th style={{ width: 220 }}>Groups</th>
            </tr>
          </thead>
          <tbody>
            {supervisors.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.name}</strong>
                </td>
                <td className="muted small">{s.research_areas}</td>
                <td>{s.pending}</td>
                <td>
                  <CapacityBar taken={s.taken} capacity={s.capacity} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function GroupRow({ group, current, open, onToggle, supervisors, totalMilestones, onAssign }) {
  const [sid, setSid] = useState('');
  const canAssign = group.status === 'unassigned' || group.status === 'pending';
  return (
    <>
      <tr className={group.status === 'unassigned' ? 'row-alert' : ''}>
        <td>
          <strong>{group.name}</strong>
          <div className="muted small">{group.project_title}</div>
        </td>
        <td className="small">{group.members.map((m) => m.name).join(', ')}</td>
        <td>
          <StatusBadge status={group.status} />
        </td>
        <td className="small">
          {group.supervisor_name || (current ? `With ${current.supervisor_name} (choice ${current.rank})` : '—')}
        </td>
        <td style={{ minWidth: 170 }}>
          {group.status === 'assigned' ? (
            <>
              <ProgressBar done={group.submissions.filter((s) => s.status === 'approved').length} total={totalMilestones} />
              {group.late?.length > 0 && <div className="small" style={{ color: 'var(--red)' }}>Late: {group.late.join(', ')}</div>}
            </>
          ) : (
            <span className="muted small">—</span>
          )}
        </td>
        <td>
          <button className="btn btn-light small" onClick={onToggle}>
            {open ? 'Hide' : 'Details'}
          </button>
        </td>
      </tr>
      {open && (
        <tr className="details-row">
          <td colSpan={6}>
            <h4 style={{ marginTop: 0 }}>Proposal</h4>
            <ProposalDetails group={group} />
            <div className="grid-3">
              <div>
                <h4>Choices</h4>
                <PreferenceList preferences={group.preferences} />
              </div>
              <div>
                <h4>History</h4>
                <ActivityList activity={group.activity.slice(0, 6)} />
              </div>
              <div>
                <h4>Place this group</h4>
                {canAssign ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onAssign(sid);
                    }}
                  >
                    <select value={sid} onChange={(e) => setSid(e.target.value)} required>
                      <option value="">Choose a supervisor</option>
                      {supervisors.map((s) => (
                        <option key={s.id} value={s.id} disabled={s.taken >= s.capacity}>
                          {s.name} ({s.taken}/{s.capacity}){s.taken >= s.capacity ? ' — full' : ''}
                        </option>
                      ))}
                    </select>
                    <button className="btn btn-primary">Assign</button>
                  </form>
                ) : (
                  <p className="muted small">
                    {group.status === 'assigned' ? 'Already assigned.' : 'The group has not sent choices yet.'}
                  </p>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function MilestoneManager({ milestones, onAdd, onDelete }) {
  const empty = { title: '', due_date: '', description: '' };
  const [form, setForm] = useState(empty);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <section className="card">
      <h3>Project milestones (deadlines for all groups)</h3>
      <table className="table">
        <thead>
          <tr>
            <th>Milestone</th>
            <th>Due date</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {milestones.map((m) => (
            <tr key={m.id}>
              <td>
                <strong>{m.title}</strong>
                <div className="muted small">{m.description}</div>
              </td>
              <td>
                {formatDate(m.due_date)} {isPast(m.due_date) && <span className="muted small">(passed)</span>}
              </td>
              <td>
                <button className="btn btn-danger-ghost small" onClick={() => onDelete(m)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          onAdd(form).then((ok) => ok && setForm(empty));
        }}
      >
        <input placeholder="New milestone, e.g. Poster" value={form.title} onChange={set('title')} required />
        <input placeholder="Short description" value={form.description} onChange={set('description')} />
        <input type="date" value={form.due_date} onChange={set('due_date')} required style={{ maxWidth: 170 }} />
        <button className="btn btn-primary">Add</button>
      </form>
    </section>
  );
}
