// Student module: create group -> add members -> choose top-3 -> track the request
import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  ActivityList, Alert, CapacityBar, Members, PreferenceList, StatusBadge, ProposalDetails, MatchBadge,
  ProgressBar, SubmissionBadge, formatDate, milestoneStatus,
} from '../../components/ui.jsx';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [group, setGroup] = useState(undefined);
  const [maxSize, setMaxSize] = useState(3);
  const [supervisors, setSupervisors] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async () => {
    try {
      const [g, s, m] = await Promise.all([api('/student/group'), api('/supervisors'), api('/supervisors/milestones')]);
      setGroup(g.group);
      setMilestones(m);
      setMaxSize(g.maxGroupSize);
      setSupervisors(s);
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  // Runs an action, shows the error or success message, and reloads data
  const run = async (fn, msg) => {
    setError('');
    setSuccess('');
    try {
      await fn();
      if (msg) setSuccess(msg);
      await load();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };

  if (group === undefined) return <p className="muted">Loading...</p>;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hi, {user.name.split(' ')[0]}</h1>
          <p className="muted">
            {group?.status === 'assigned'
              ? 'Submit your project work for each milestone and see your supervisor feedback.'
              : 'Make your group and send your top 3 supervisor choices.'}
          </p>
        </div>
        {group && <StatusBadge status={group.status} />}
      </div>

      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert type="success" onClose={() => setSuccess('')}>{success}</Alert>

      <Steps group={group} />

      {!group && <CreateGroup onCreate={(form) => run(() => api('/student/group', { method: 'POST', body: form }), 'Group created. Now add your members.')} />}

      {group && (
        <div className="grid-2">
          <section className="card">
            <h3>{group.name}</h3>
            <p className="project-title">{group.project_title}</p>
            {group.project_description && <p className="muted">{group.project_description}</p>}
            <ProposalDetails group={group} />
            {group.status === 'forming' && group.leader_id === user.id && (
              <EditProposal group={group} onSave={(form) => run(() => api('/student/group', { method: 'PUT', body: form }), 'Proposal updated.')} />
            )}
            <h4>
              Members ({group.members.length}/{maxSize})
            </h4>
            <Members members={group.members} leaderId={group.leader_id} />
            {group.status === 'forming' && group.leader_id === user.id && (
              <ManageMembers group={group} maxSize={maxSize} run={run} />
            )}
          </section>

          <section className="card">
            {group.status === 'assigned' ? (
              <div className="assigned-box">
                <div className="muted small">Your supervisor</div>
                <div className="assigned-name">{group.supervisor_name}</div>
              </div>
            ) : group.status === 'unassigned' ? (
              <Alert type="warning">All your choices were declined. The coordinator will place your group soon.</Alert>
            ) : null}

            {group.status === 'forming' ? (
              group.leader_id === user.id ? (
                <ChoosePreferences
                  supervisors={supervisors}
                  onSubmit={(ids) =>
                    run(() => api('/student/group/preferences', { method: 'POST', body: { supervisorIds: ids } }), 'Request sent to your first available choice.')
                  }
                />
              ) : (
                <p className="muted">Waiting for your group leader to send the top-3 choices.</p>
              )
            ) : (
              <>
                <h3>Your choices</h3>
                <PreferenceList preferences={group.preferences} />
              </>
            )}

            <h4>History</h4>
            <ActivityList activity={group.activity} />
          </section>
        </div>
      )}

      {group?.status === 'assigned' && (
        <ProjectProgress
          group={group}
          milestones={milestones}
          onSubmit={(body) => run(() => api('/student/submissions', { method: 'POST', body }), 'Work submitted. Your supervisor will review it.')}
        />
      )}

      <SupervisorDirectory supervisors={supervisors} domain={group?.domain} />
    </>
  );
}

function Steps({ group }) {
  const step = !group ? 1 : group.status === 'forming' ? 2 : group.status === 'assigned' ? 4 : 3;
  const items = ['Create group', 'Add members & choose top 3', 'Waiting for supervisor', 'Project work'];
  return (
    <ol className="steps">
      {items.map((t, i) => (
        <li key={t} className={i + 1 < step ? 'done' : i + 1 === step ? 'current' : ''}>
          <span>{i + 1 < step ? '✓' : i + 1}</span>
          {t}
        </li>
      ))}
    </ol>
  );
}

function CreateGroup({ onCreate }) {
  const [form, setForm] = useState({ name: '', project_title: '', project_description: '', domain: '', tech_stack: '', objectives: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <form
      className="card"
      onSubmit={(e) => {
        e.preventDefault();
        onCreate(form);
      }}
    >
      <h3>Create your group</h3>
      <p className="muted">You will be the group leader. You can add members after this.</p>
      <div className="grid-2 tight">
        <label>
          Group name
          <input value={form.name} onChange={set('name')} placeholder="Team Delta" required />
        </label>
        <label>
          Project title
          <input value={form.project_title} onChange={set('project_title')} placeholder="Smart Library System" required />
        </label>
      </div>
      <label>
        Short project description
        <textarea rows={3} value={form.project_description} onChange={set('project_description')} />
      </label>
      <ProposalFields form={form} set={set} />
      <button className="btn btn-primary">Create group</button>
    </form>
  );
}

// Extra proposal fields: help supervisors decide
function ProposalFields({ form, set }) {
  return (
    <>
      <label>
        Project topics / domain (comma separated)
        <input value={form.domain} onChange={set('domain')} placeholder="Artificial Intelligence, Web Development" />
      </label>
      <div className="grid-2 tight">
        <label>
          Main objectives
          <textarea rows={2} value={form.objectives} onChange={set('objectives')} placeholder="What will your system do?" />
        </label>
        <label>
          Tech stack
          <textarea rows={2} value={form.tech_stack} onChange={set('tech_stack')} placeholder="React, Node.js, PostgreSQL" />
        </label>
      </div>
    </>
  );
}

function EditProposal({ group, onSave }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    project_title: group.project_title,
    project_description: group.project_description || '',
    domain: group.domain || '',
    tech_stack: group.tech_stack || '',
    objectives: group.objectives || '',
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  if (!open)
    return (
      <button className="btn btn-light small" onClick={() => setOpen(true)}>
        Edit proposal
      </button>
    );
  return (
    <form
      className="manage"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(form).then((ok) => ok && setOpen(false));
      }}
    >
      <label>
        Project title
        <input value={form.project_title} onChange={set('project_title')} required />
      </label>
      <label>
        Description
        <textarea rows={2} value={form.project_description} onChange={set('project_description')} />
      </label>
      <ProposalFields form={form} set={set} />
      <div className="row-actions">
        <button className="btn btn-primary small">Save proposal</button>
        <button type="button" className="btn btn-light small" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// Project tracking: milestones, submissions and supervisor feedback
function ProjectProgress({ group, milestones, onSubmit }) {
  const approved = group.submissions.filter((s) => s.status === 'approved').length;
  return (
    <section className="card">
      <div className="section-head">
        <h3>Project progress</h3>
        <div style={{ minWidth: 260 }}>
          <ProgressBar done={approved} total={milestones.length} />
        </div>
      </div>
      <ul className="milestones">
        {milestones.map((m) => (
          <MilestoneItem key={m.id} milestone={m} {...milestoneStatus(m, group.submissions)} onSubmit={onSubmit} />
        ))}
      </ul>
    </section>
  );
}

function MilestoneItem({ milestone, status, submission, onSubmit }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState(submission?.link || '');
  const [note, setNote] = useState('');
  const canSubmit = status !== 'approved';
  return (
    <li className="milestone">
      <div className="milestone-head">
        <div>
          <strong>{milestone.title}</strong>
          <div className="muted small">
            Due {formatDate(milestone.due_date)} · {milestone.description}
          </div>
        </div>
        <SubmissionBadge status={status} />
      </div>
      {submission && (
        <div className="small" style={{ marginTop: 6 }}>
          <a href={submission.link} target="_blank" rel="noreferrer">
            Open submitted work
          </a>
          {submission.marks !== null && <span className="tag" style={{ marginLeft: 8 }}>Marks: {submission.marks}/10</span>}
        </div>
      )}
      {submission?.feedback && <div className="feedback">Supervisor: {submission.feedback}</div>}
      {canSubmit &&
        (open ? (
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit({ milestoneId: milestone.id, link, note }).then((ok) => ok && setOpen(false));
            }}
          >
            <input placeholder="Link to your work (Google Drive / GitHub)" value={link} onChange={(e) => setLink(e.target.value)} required />
            <input placeholder="Short note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn btn-primary">Submit</button>
          </form>
        ) : (
          <button className="btn btn-light small" style={{ marginTop: 8 }} onClick={() => setOpen(true)}>
            {submission ? 'Submit again' : 'Submit work'}
          </button>
        ))}
    </li>
  );
}

function ManageMembers({ group, maxSize, run }) {
  const [email, setEmail] = useState('');
  const [available, setAvailable] = useState([]);
  useEffect(() => {
    api('/student/available-students').then(setAvailable).catch(() => {});
  }, [group.members.length]);

  return (
    <div className="manage">
      {group.members.length < maxSize && (
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => api('/student/group/members', { method: 'POST', body: { email } }), 'Member added.').then((ok) => ok && setEmail(''));
          }}
        >
          <input list="students" placeholder="Member email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <datalist id="students">
            {available.map((s) => (
              <option key={s.id} value={s.email}>
                {s.name}
              </option>
            ))}
          </datalist>
          <button className="btn btn-primary">Add</button>
        </form>
      )}
      <div className="row-actions">
        {group.members
          .filter((m) => m.id !== group.leader_id)
          .map((m) => (
            <button key={m.id} className="btn btn-light small" onClick={() => run(() => api(`/student/group/members/${m.id}`, { method: 'DELETE' }))}>
              Remove {m.name.split(' ')[0]}
            </button>
          ))}
        <button
          className="btn btn-danger-ghost small"
          onClick={() => window.confirm('Delete this group?') && run(() => api('/student/group', { method: 'DELETE' }), 'Group deleted.')}
        >
          Delete group
        </button>
      </div>
    </div>
  );
}

function ChoosePreferences({ supervisors, onSubmit }) {
  const [choice, setChoice] = useState(['', '', '']);
  const setAt = (i) => (e) => {
    const next = [...choice];
    next[i] = e.target.value;
    setChoice(next);
  };
  const ready = choice.every(Boolean) && new Set(choice).size === 3;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (window.confirm('Send your choices? You cannot change members or choices after this.')) onSubmit(choice.map(Number));
      }}
    >
      <h3>Choose your top 3 supervisors</h3>
      <p className="muted small">
        Your request goes to choice 1 first. If they decline or are full, it moves to the next choice automatically.
      </p>
      {[0, 1, 2].map((i) => (
        <label key={i}>
          Choice {i + 1}
          <select value={choice[i]} onChange={setAt(i)} required>
            <option value="">Select a supervisor</option>
            {supervisors.map((s) => (
              <option key={s.id} value={s.id} disabled={choice.includes(String(s.id)) && choice[i] !== String(s.id)}>
                {s.name} ({s.available} slot{s.available === 1 ? '' : 's'} free)
              </option>
            ))}
          </select>
        </label>
      ))}
      <button className="btn btn-primary" disabled={!ready}>
        Send request
      </button>
    </form>
  );
}

function SupervisorDirectory({ supervisors, domain }) {
  const [q, setQ] = useState('');
  const list = supervisors.filter((s) => `${s.name} ${s.research_areas}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <section className="card">
      <div className="section-head">
        <h3>Supervisors</h3>
        <input className="search" placeholder="Search by name or research area" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="sup-grid">
        {list.map((s) => (
          <div key={s.id} className={`sup-card ${s.available === 0 ? 'is-full' : ''}`}>
            <strong>{s.name}</strong>
            {domain && (
              <div>
                <MatchBadge domain={domain} researchAreas={s.research_areas} />
              </div>
            )}
            <div className="areas">
              {s.research_areas
                .split(',')
                .filter(Boolean)
                .map((a) => (
                  <span key={a} className="tag">
                    {a.trim()}
                  </span>
                ))}
            </div>
            <CapacityBar taken={s.taken} capacity={s.capacity} />
          </div>
        ))}
        {list.length === 0 && <p className="muted">No supervisor matches your search.</p>}
      </div>
    </section>
  );
}
