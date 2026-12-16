// Supervisor module: accept / decline requests, see my groups, update research areas & capacity
import { useEffect, useState } from 'react';
import { api } from '../../api';
import {
  Alert, CapacityBar, Members, StatCard, StatusBadge, MatchBadge, ProposalDetails, ProgressBar,
  SubmissionBadge, formatDate, milestoneStatus,
} from '../../components/ui.jsx';

export default function SupervisorDashboard() {
  const [data, setData] = useState(null);
  const [milestones, setMilestones] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = () =>
    Promise.all([api('/supervisor/dashboard'), api('/supervisors/milestones')])
      .then(([d, m]) => {
        setData(d);
        setMilestones(m);
      })
      .catch((e) => setError(e.message));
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

  if (!data) return <p className="muted">Loading...</p>;
  const { load: myLoad, pending, groups, history, profile } = data;
  const toReview = groups.reduce((n, g) => n + g.submissions.filter((x) => x.status === 'submitted').length, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Supervisor dashboard</h1>
          <p className="muted">Review requests from student groups.</p>
        </div>
        <div style={{ minWidth: 220 }}>
          <div className="muted small">Your groups</div>
          <CapacityBar taken={myLoad.taken} capacity={myLoad.capacity} />
        </div>
      </div>

      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert type="success" onClose={() => setSuccess('')}>{success}</Alert>

      <div className="stats">
        <StatCard label="New requests" value={pending.length} tone="amber" />
        <StatCard label="My groups" value={groups.length} tone="green" />
        <StatCard label="Work to review" value={toReview} tone="red" />
        <StatCard label="Free slots" value={Math.max(myLoad.capacity - myLoad.taken, 0)} tone="blue" />
      </div>

      <section className="card">
        <h3>Requests waiting for you</h3>
        {myLoad.isFull && pending.length > 0 && (
          <Alert type="warning">You are full. Increase your capacity below to accept more groups.</Alert>
        )}
        {pending.length === 0 && <p className="muted">No new requests right now.</p>}
        <div className="request-list">
          {pending.map((g) => (
            <RequestCard
              key={g.id}
              group={g}
              researchAreas={profile.research_areas}
              disabled={myLoad.isFull}
              onAccept={() => run(() => api(`/supervisor/requests/${g.preference_id}/accept`, { method: 'POST' }), `You accepted ${g.name}.`)}
              onReject={(reason) =>
                run(
                  () => api(`/supervisor/requests/${g.preference_id}/reject`, { method: 'POST', body: { reason } }),
                  `You declined ${g.name}. The request moved to their next choice.`
                )
              }
            />
          ))}
        </div>
      </section>

      <section className="card">
        <h3>My groups: project progress</h3>
        {groups.length === 0 && <p className="muted">You have not accepted any group yet.</p>}
        {groups.map((g) => (
          <MyGroup
            key={g.id}
            group={g}
            milestones={milestones}
            onReview={(id, body) => run(() => api(`/supervisor/submissions/${id}/review`, { method: 'POST', body }), `Review saved for ${g.name}.`)}
          />
        ))}
      </section>

      <div className="grid-2">
        <section className="card">
          <h3>Past decisions</h3>
          {history.length === 0 && <p className="muted small">No decisions yet.</p>}
          <ul className="history">
            {history.map((h) => (
              <li key={h.id}>
                <span>{h.group_name}</span>
                <StatusBadge status={h.status} />
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <ProfileForm
            profile={profile}
            onSave={(p) => run(() => api('/supervisor/profile', { method: 'PUT', body: p }), 'Profile saved.')}
          />
        </section>
      </div>
    </>
  );
}

function RequestCard({ group, researchAreas, disabled, onAccept, onReject }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  return (
    <div className="request">
      <div className="request-top">
        <div>
          <strong>{group.name}</strong> <span className="tag">You are choice {group.my_rank}</span>{' '}
          <MatchBadge domain={group.domain} researchAreas={researchAreas} />
          <p className="project-title">{group.project_title}</p>
          {group.project_description && <p className="muted small">{group.project_description}</p>}
          <ProposalDetails group={group} researchAreas={researchAreas} />
        </div>
      </div>
      <Members members={group.members} leaderId={group.leader_id} />
      {!rejecting ? (
        <div className="row-actions">
          <button className="btn btn-success" disabled={disabled} onClick={onAccept}>
            Accept
          </button>
          <button className="btn btn-danger-ghost" onClick={() => setRejecting(true)}>
            Decline
          </button>
        </div>
      ) : (
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            onReject(reason);
          }}
        >
          <input placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className="btn btn-danger">Confirm decline</button>
          <button type="button" className="btn btn-light" onClick={() => setRejecting(false)}>
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}

function MyGroup({ group, milestones, onReview }) {
  const approved = group.submissions.filter((s) => s.status === 'approved').length;
  const [open, setOpen] = useState(group.submissions.some((s) => s.status === 'submitted'));
  return (
    <div className="mini-group">
      <div className="mini-head">
        <div>
          <strong>{group.name}</strong>
          <div className="project-title">{group.project_title}</div>
        </div>
        <div style={{ minWidth: 240 }}>
          <ProgressBar done={approved} total={milestones.length} />
        </div>
      </div>
      <div className="small muted">{group.members.map((m) => m.name).join(', ')}</div>
      <button className="btn btn-light small" style={{ margin: '8px 0' }} onClick={() => setOpen(!open)}>
        {open ? 'Hide milestones' : 'Show milestones'}
      </button>
      {open && (
        <ul className="milestones">
          {milestones.map((m) => {
            const { status, submission } = milestoneStatus(m, group.submissions);
            return (
              <li key={m.id} className="milestone">
                <div className="milestone-head">
                  <div>
                    <strong>{m.title}</strong>
                    <div className="muted small">Due {formatDate(m.due_date)}</div>
                  </div>
                  <SubmissionBadge status={status} />
                </div>
                {submission && (
                  <div className="small" style={{ marginTop: 6 }}>
                    <a href={submission.link} target="_blank" rel="noreferrer">
                      Open submitted work
                    </a>
                    {submission.note && <span className="muted"> · "{submission.note}"</span>}
                    {submission.marks !== null && <span className="tag" style={{ marginLeft: 8 }}>Marks: {submission.marks}/10</span>}
                  </div>
                )}
                {submission?.feedback && <div className="feedback">Your feedback: {submission.feedback}</div>}
                {submission?.status === 'submitted' && <ReviewForm onReview={(body) => onReview(submission.id, body)} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ReviewForm({ onReview }) {
  const [feedback, setFeedback] = useState('');
  const [marks, setMarks] = useState('');
  const send = (status) => onReview({ status, feedback, marks });
  return (
    <div className="review-box">
      <div className="inline-form">
        <input placeholder="Feedback for the group" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        <input type="number" min={0} max={10} placeholder="Marks /10" value={marks} onChange={(e) => setMarks(e.target.value)} />
      </div>
      <div className="row-actions">
        <button className="btn btn-success small" onClick={() => send('approved')}>
          Approve
        </button>
        <button className="btn btn-danger-ghost small" onClick={() => send('changes')}>
          Needs changes
        </button>
      </div>
    </div>
  );
}

function ProfileForm({ profile, onSave }) {
  const [areas, setAreas] = useState(profile.research_areas);
  const [capacity, setCapacity] = useState(profile.capacity);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ research_areas: areas, capacity: Number(capacity) });
      }}
    >
      <h3>My profile</h3>
      <label>
        Research areas (comma separated)
        <textarea rows={2} value={areas} onChange={(e) => setAreas(e.target.value)} />
      </label>
      <label>
        How many groups can you take?
        <input type="number" min={0} max={10} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
      </label>
      <button className="btn btn-primary">Save</button>
    </form>
  );
}
