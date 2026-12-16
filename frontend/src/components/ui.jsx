// Small reusable UI pieces used on every dashboard

const STATUS_TEXT = {
  forming: 'Forming',
  pending: 'Waiting for reply',
  assigned: 'Assigned',
  unassigned: 'Needs coordinator',
  waiting: 'Not sent yet',
  accepted: 'Accepted',
  rejected: 'Declined',
  skipped: 'Skipped',
};

export function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{STATUS_TEXT[status] || status}</span>;
}

export function Alert({ type = 'error', children, onClose }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${type}`}>
      <span>{children}</span>
      {onClose && (
        <button className="alert-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      )}
    </div>
  );
}

export function StatCard({ label, value, tone }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export function CapacityBar({ taken, capacity }) {
  const pct = capacity ? Math.min(100, Math.round((taken / capacity) * 100)) : 100;
  const full = taken >= capacity;
  return (
    <div className="cap">
      <div className="cap-bar">
        <div className={`cap-fill ${full ? 'full' : ''}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="cap-text">
        {taken}/{capacity} {full ? '· Full' : ''}
      </span>
    </div>
  );
}

export function PreferenceList({ preferences }) {
  if (!preferences?.length) return <p className="muted small">No choices sent yet.</p>;
  return (
    <ol className="pref-list">
      {preferences.map((p) => (
        <li key={p.id} className={`pref pref-${p.status}`}>
          <span className="pref-rank">{p.rank}</span>
          <div className="pref-body">
            <strong>{p.supervisor_name}</strong>
            {p.note && <div className="muted small">{p.note}</div>}
          </div>
          <StatusBadge status={p.status} />
        </li>
      ))}
    </ol>
  );
}

export function ActivityList({ activity }) {
  if (!activity?.length) return null;
  return (
    <ul className="activity">
      {activity.map((a) => (
        <li key={a.id}>
          <span className="dot" />
          <div>
            <div>{a.message}</div>
            <div className="muted small">{new Date(a.created_at).toLocaleString()}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Members({ members, leaderId }) {
  return (
    <ul className="members">
      {members.map((m) => (
        <li key={m.id}>
          <span className="avatar">{m.name.split(' ').map((x) => x[0]).join('').slice(0, 2)}</span>
          <span>
            {m.name} {m.id === leaderId && <span className="tag">Leader</span>}
            <div className="muted small">{m.roll_no || m.email}</div>
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------- v2: proposal match + project tracking helpers ----------

export const splitTags = (text) =>
  (text || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

// Common words that should not count as a match on their own
const GENERIC = ['development', 'engineering', 'computer', 'computing', 'science', 'system', 'systems', 'application', 'applications', 'technology'];

// Which of the group's topics match the supervisor's research areas
export function matchTopics(domain, researchAreas) {
  const areas = (researchAreas || '').toLowerCase();
  const tags = splitTags(domain);
  const matched = tags.filter((tag) => {
    const t = tag.toLowerCase();
    if (areas.includes(t)) return true;
    return t.split(/\s+/).some((word) => word.length > 3 && !GENERIC.includes(word) && areas.includes(word));
  });
  return { tags, matched };
}

export function MatchBadge({ domain, researchAreas }) {
  const { tags, matched } = matchTopics(domain, researchAreas);
  if (!tags.length) return null;
  const tone = matched.length === 0 ? 'low' : matched.length === tags.length ? 'high' : 'mid';
  return (
    <span className={`match match-${tone}`}>
      Match: {matched.length}/{tags.length} topics
    </span>
  );
}

export function TopicTags({ domain, researchAreas }) {
  const { tags, matched } = matchTopics(domain, researchAreas);
  if (!tags.length) return null;
  return (
    <div className="areas">
      {tags.map((t) => (
        <span key={t} className={`tag ${matched.includes(t) ? 'tag-match' : ''}`}>
          {t}
        </span>
      ))}
    </div>
  );
}

export function ProposalDetails({ group, researchAreas }) {
  return (
    <div className="proposal">
      <TopicTags domain={group.domain} researchAreas={researchAreas} />
      {group.objectives && (
        <div>
          <span className="label">Objectives:</span> {group.objectives}
        </div>
      )}
      {group.tech_stack && (
        <div>
          <span className="label">Tech stack:</span> {group.tech_stack}
        </div>
      )}
    </div>
  );
}

export const formatDate = (d) =>
  new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const isPast = (d) => String(d).slice(0, 10) < new Date().toISOString().slice(0, 10);

const SUB_TEXT = { submitted: 'Waiting for review', approved: 'Approved', changes: 'Needs changes', missing: 'Not submitted', late: 'Late' };

export function SubmissionBadge({ status }) {
  return <span className={`badge sub-${status}`}>{SUB_TEXT[status]}</span>;
}

export function ProgressBar({ done, total }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="cap">
      <div className="cap-bar progress">
        <div className="cap-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="cap-text">
        {done}/{total} milestones · {pct}%
      </span>
    </div>
  );
}

// Status of one milestone for one group
export function milestoneStatus(milestone, submissions) {
  const s = submissions.find((x) => x.milestone_id === milestone.id);
  if (s) return { status: s.status, submission: s };
  return { status: isPast(milestone.due_date) ? 'late' : 'missing', submission: null };
}
