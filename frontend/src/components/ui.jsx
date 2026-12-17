// Small reusable UI pieces used on every dashboard
import { motion, AnimatePresence } from 'framer-motion';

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

// Shared motion presets so every list/card animates in the same rhythm
export const listContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};
export const listItem = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
};

export function StatusBadge({ status }) {
  return (
    <motion.span
      key={status}
      className={`badge badge-${status}`}
      initial={{ opacity: 0, scale: 0.75 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      {STATUS_TEXT[status] || status}
    </motion.span>
  );
}

export function Alert({ type = 'error', children, onClose }) {
  return (
    <AnimatePresence>
      {children && (
        <motion.div
          className={`alert alert-${type}`}
          initial={{ opacity: 0, y: -8, height: 0, marginBottom: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto', marginBottom: 16 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          <span>{children}</span>
          {onClose && (
            <button className="alert-close" onClick={onClose} aria-label="Close">
              ×
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function StatCard({ label, value, tone }) {
  return (
    <motion.div
      className={`stat ${tone ? `stat-${tone}` : ''}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4, transition: { duration: 0.18 } }}
      whileTap={{ scale: 0.98 }}
    >
      <motion.div
        key={value}
        className="stat-value"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {value}
      </motion.div>
      <div className="stat-label">{label}</div>
    </motion.div>
  );
}

export function CapacityBar({ taken, capacity }) {
  const pct = capacity ? Math.min(100, Math.round((taken / capacity) * 100)) : 100;
  const full = taken >= capacity;
  return (
    <div className="cap">
      <div className="cap-bar">
        <motion.div
          className={`cap-fill ${full ? 'full' : ''}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        />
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
    <motion.ol className="pref-list" variants={listContainer} initial="hidden" animate="show">
      {preferences.map((p) => (
        <motion.li key={p.id} className={`pref pref-${p.status}`} variants={listItem}>
          <span className="pref-rank">{p.rank}</span>
          <div className="pref-body">
            <strong>{p.supervisor_name}</strong>
            {p.note && <div className="muted small">{p.note}</div>}
          </div>
          <StatusBadge status={p.status} />
        </motion.li>
      ))}
    </motion.ol>
  );
}

export function ActivityList({ activity }) {
  if (!activity?.length) return null;
  return (
    <motion.ul className="activity" variants={listContainer} initial="hidden" animate="show">
      {activity.map((a) => (
        <motion.li key={a.id} variants={listItem}>
          <span className="dot" />
          <div>
            <div>{a.message}</div>
            <div className="muted small">{new Date(a.created_at).toLocaleString()}</div>
          </div>
        </motion.li>
      ))}
    </motion.ul>
  );
}

export function Members({ members, leaderId }) {
  return (
    <motion.ul className="members" variants={listContainer} initial="hidden" animate="show">
      {members.map((m) => (
        <motion.li key={m.id} variants={listItem}>
          <span className="avatar">{m.name.split(' ').map((x) => x[0]).join('').slice(0, 2)}</span>
          <span>
            {m.name} {m.id === leaderId && <span className="tag">Leader</span>}
            <div className="muted small">{m.roll_no || m.email}</div>
          </span>
        </motion.li>
      ))}
    </motion.ul>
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
    <motion.span
      className={`match match-${tone}`}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      Match: {matched.length}/{tags.length} topics
    </motion.span>
  );
}

export function TopicTags({ domain, researchAreas }) {
  const { tags, matched } = matchTopics(domain, researchAreas);
  if (!tags.length) return null;
  return (
    <motion.div className="areas" variants={listContainer} initial="hidden" animate="show">
      {tags.map((t) => (
        <motion.span key={t} className={`tag ${matched.includes(t) ? 'tag-match' : ''}`} variants={listItem}>
          {t}
        </motion.span>
      ))}
    </motion.div>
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
  return (
    <motion.span
      key={status}
      className={`badge sub-${status}`}
      initial={{ opacity: 0, scale: 0.75 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      {SUB_TEXT[status]}
    </motion.span>
  );
}

export function ProgressBar({ done, total }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="cap">
      <div className="cap-bar progress">
        <motion.div
          className="cap-fill"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        />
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
