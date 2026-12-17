// Public marketing page shown at "/" before a visitor logs in.
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../App.jsx';
import TiltCard from '../components/TiltCard.jsx';
import { listContainer, listItem } from '../components/ui.jsx';

const STEPS = [
  { n: '01', title: 'Form your group', desc: 'Create a group, add up to 3 members, and write your project proposal.' },
  { n: '02', title: 'Pick 3 supervisors', desc: 'Rank your top 3. Requests go out one at a time, automatically.' },
  { n: '03', title: 'Track your project', desc: 'Once matched, submit milestones and get supervisor feedback and marks.' },
];

const FEATURES = [
  { icon: '⟳', title: 'Fair matching', desc: "Requests forward automatically to your next choice if a supervisor declines or is full." },
  { icon: '◎', title: 'Live capacity', desc: "See every supervisor's research areas and free slots before you choose." },
  { icon: '▦', title: 'Milestone tracking', desc: 'Submit work, get feedback and marks, all on one timeline.' },
  { icon: '▣', title: 'One view per role', desc: 'Students, supervisors, coordinators and admins each see exactly what they need.' },
];

const ORBIT_CHIPS = ['AI', 'Web', 'IoT', 'ML', 'Data', 'UX'];

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="landing">
      <nav className="land-nav">
        <div className="brand">
          <span className="logo">FC</span>
          <span>FYP Connect</span>
        </div>
        <div className="land-nav-actions">
          {user ? (
            <Link className="btn btn-primary" to={homeFor(user.role)}>
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link className="btn btn-ghost" to="/login">
                Log in
              </Link>
              <Link className="btn btn-primary" to="/register">
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>

      <header className="land-hero">
        <motion.div className="land-hero-copy" variants={listContainer} initial="hidden" animate="show">
          <motion.span className="land-kicker" variants={listItem}>
            Final Year Project matching, sorted
          </motion.span>
          <motion.h1 className="land-title" variants={listItem}>
            Find your FYP supervisor, fairly.
          </motion.h1>
          <motion.p className="land-sub" variants={listItem}>
            Make a group, pick your top 3 supervisors, and let the system forward your request automatically if
            someone says no. No chasing people in corridors.
          </motion.p>
          <motion.div className="land-cta-row" variants={listItem}>
            <Link className="btn btn-primary" to={user ? homeFor(user.role) : '/register'}>
              {user ? 'Go to your dashboard' : 'Get started free'}
            </Link>
            {!user && (
              <Link className="btn btn-light" to="/login">
                I already have an account
              </Link>
            )}
          </motion.div>
        </motion.div>

        <div className="land-hero-art">
          <div className="blob blob-a" />
          <div className="blob blob-b" />
          <div className="orbit-wrap">
            <div className="orbit-ring">
              {ORBIT_CHIPS.map((t, i) => (
                <span key={t} className="orbit-chip" style={{ '--i': i, '--n': ORBIT_CHIPS.length }}>
                  <span className="orbit-chip-face">{t}</span>
                </span>
              ))}
            </div>
            <div className="orbit-core">
              <TiltCard className="mockup-card" max={10}>
                <div className="mockup-chrome">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="mockup-body">
                  <div className="mockup-stats">
                    <div className="stat stat-green">
                      <div className="stat-value">12</div>
                      <div className="stat-label">Assigned</div>
                    </div>
                    <div className="stat stat-amber">
                      <div className="stat-value">4</div>
                      <div className="stat-label">Pending</div>
                    </div>
                  </div>
                  <div className="pref pref-accepted">
                    <span className="pref-rank">1</span>
                    <div className="pref-body">
                      <strong>Dr. Ayesha Khan</strong>
                      <div className="muted small">AI, Computer Vision</div>
                    </div>
                    <span className="badge badge-accepted">Accepted</span>
                  </div>
                </div>
              </TiltCard>
            </div>
          </div>
        </div>
      </header>

      <section className="land-section">
        <h2 className="land-h2 center">How it works</h2>
        <div className="land-steps">
          {STEPS.map((s) => (
            <FlipStep key={s.n} step={s} />
          ))}
        </div>
      </section>

      <section className="land-section">
        <h2 className="land-h2 center">Built for every role</h2>
        <div className="land-features">
          {FEATURES.map((f) => (
            <TiltCard key={f.title} className="feature-card" max={8}>
              <div className="feature-icon">{f.icon}</div>
              <h3>{f.title}</h3>
              <p className="muted small">{f.desc}</p>
            </TiltCard>
          ))}
        </div>
      </section>

      <section className="land-cta-section">
        <h2 className="land-h2">Ready to get matched?</h2>
        <p className="muted">Create your group in minutes, no spreadsheets required.</p>
        <Link className="btn btn-primary" to={user ? homeFor(user.role) : '/register'}>
          {user ? 'Go to your dashboard' : 'Get started free'}
        </Link>
      </section>

      <footer className="land-footer">
        <span>© {new Date().getFullYear()} FYP Connect</span>
      </footer>
    </div>
  );
}

// A step card that flips in 3D on hover to reveal its detail
function FlipStep({ step }) {
  return (
    <div className="flip-wrap">
      <motion.div className="flip-card" initial="idle" whileHover="flipped" animate="idle">
        <motion.div
          className="flip-face flip-front"
          variants={{ idle: { rotateY: 0 }, flipped: { rotateY: 180 } }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="flip-num">{step.n}</span>
          <h3>{step.title}</h3>
          <span className="muted small">Hover to read more</span>
        </motion.div>
        <motion.div
          className="flip-face flip-back"
          variants={{ idle: { rotateY: -180 }, flipped: { rotateY: 0 } }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <p>{step.desc}</p>
        </motion.div>
      </motion.div>
    </div>
  );
}
