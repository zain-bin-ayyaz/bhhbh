-- FYP Connect database schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          VARCHAR(20) NOT NULL CHECK (role IN ('student','supervisor','coordinator','admin')),
  roll_no       VARCHAR(30),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Extra info for supervisors: research areas + how many groups they can take
CREATE TABLE IF NOT EXISTS supervisor_profiles (
  user_id        INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  research_areas TEXT NOT NULL DEFAULT '',
  capacity       INTEGER NOT NULL DEFAULT 2 CHECK (capacity >= 0)
);

-- A project group. status: forming -> pending -> assigned | unassigned
CREATE TABLE IF NOT EXISTS groups (
  id                  SERIAL PRIMARY KEY,
  name                VARCHAR(100) NOT NULL,
  project_title       VARCHAR(200) NOT NULL,
  project_description TEXT DEFAULT '',
  leader_id           INTEGER REFERENCES users(id) ON DELETE SET NULL,
  supervisor_id       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status              VARCHAR(20) NOT NULL DEFAULT 'forming'
                      CHECK (status IN ('forming','pending','assigned','unassigned')),
  created_at          TIMESTAMP NOT NULL DEFAULT NOW()
);

-- One student can be in only one group (UNIQUE student_id)
CREATE TABLE IF NOT EXISTS group_members (
  group_id   INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, student_id)
);

-- The top-3 choices of a group.
-- status: waiting (not sent yet) | pending (with supervisor now) | accepted | rejected | skipped
CREATE TABLE IF NOT EXISTS preferences (
  id            SERIAL PRIMARY KEY,
  group_id      INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  supervisor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rank          INTEGER NOT NULL CHECK (rank BETWEEN 1 AND 3),
  status        VARCHAR(20) NOT NULL DEFAULT 'waiting'
                CHECK (status IN ('waiting','pending','accepted','rejected','skipped')),
  note          TEXT,
  sent_at       TIMESTAMP,
  responded_at  TIMESTAMP,
  UNIQUE (group_id, rank),
  UNIQUE (group_id, supervisor_id)
);

-- Proposal details (added in v2; ALTER keeps old databases working)
ALTER TABLE groups ADD COLUMN IF NOT EXISTS domain     TEXT DEFAULT '';  -- tags, e.g. "AI, Web"
ALTER TABLE groups ADD COLUMN IF NOT EXISTS tech_stack TEXT DEFAULT '';
ALTER TABLE groups ADD COLUMN IF NOT EXISTS objectives TEXT DEFAULT '';

-- Project tracking: deadlines set by the coordinator (same for all groups)
CREATE TABLE IF NOT EXISTS milestones (
  id          SERIAL PRIMARY KEY,
  title       VARCHAR(150) NOT NULL,
  description TEXT DEFAULT '',
  due_date    DATE NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- A group's work for a milestone, reviewed by its supervisor
-- status: submitted (waiting for review) | approved | changes (needs changes)
CREATE TABLE IF NOT EXISTS submissions (
  id           SERIAL PRIMARY KEY,
  group_id     INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  milestone_id INTEGER NOT NULL REFERENCES milestones(id) ON DELETE CASCADE,
  link         TEXT NOT NULL,
  note         TEXT DEFAULT '',
  status       VARCHAR(20) NOT NULL DEFAULT 'submitted'
               CHECK (status IN ('submitted','approved','changes')),
  feedback     TEXT,
  marks        INTEGER CHECK (marks BETWEEN 0 AND 10),
  submitted_at TIMESTAMP NOT NULL DEFAULT NOW(),
  reviewed_at  TIMESTAMP,
  UNIQUE (group_id, milestone_id)
);

-- History of what happened to each group (shown on dashboards)
CREATE TABLE IF NOT EXISTS activity_log (
  id         SERIAL PRIMARY KEY,
  group_id   INTEGER REFERENCES groups(id) ON DELETE CASCADE,
  message    TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
