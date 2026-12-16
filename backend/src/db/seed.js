// Demo data so the website has something to show on first run.
// All demo accounts use the password: password123
const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('./index');

async function seedIfEmpty() {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM users');
  if (rows[0].n > 0) return;

  console.log('Seeding demo data...');
  const hash = await bcrypt.hash('password123', 10);

  await withTransaction(async (c) => {
    const addUser = async (name, email, role, rollNo = null) => {
      const r = await c.query(
        'INSERT INTO users (name, email, password_hash, role, roll_no) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [name, email, hash, role, rollNo]
      );
      return r.rows[0].id;
    };

    await addUser('System Admin', 'admin@fyp.edu', 'admin');
    await addUser('Dr. Coordinator', 'coordinator@fyp.edu', 'coordinator');

    const supervisors = [
      ['Dr. Ayesha Khan', 'ayesha@fyp.edu', 'Artificial Intelligence, Machine Learning, NLP', 3],
      ['Dr. Bilal Hussain', 'bilal@fyp.edu', 'Web Development, Cloud Computing', 2],
      ['Dr. Sana Riaz', 'sana@fyp.edu', 'Cyber Security, Computer Networks', 2],
      ['Dr. Imran Ali', 'imran@fyp.edu', 'Data Science, Internet of Things', 1],
      ['Dr. Hina Malik', 'hina@fyp.edu', 'Software Engineering, Human-Computer Interaction', 2],
    ];
    const sup = {};
    for (const [name, email, areas, cap] of supervisors) {
      const id = await addUser(name, email, 'supervisor');
      await c.query(
        'INSERT INTO supervisor_profiles (user_id, research_areas, capacity) VALUES ($1,$2,$3)',
        [id, areas, cap]
      );
      sup[email.split('@')[0]] = id;
    }

    const studentNames = [
      'Ali Raza', 'Fatima Noor', 'Hamza Tariq', 'Zara Ahmed', 'Usman Khalid', 'Maryam Iqbal',
      'Hassan Javed', 'Ayesha Siddiqui', 'Bilal Aslam', 'Hira Shah', 'Omer Farooq', 'Sara Mehmood',
    ];
    const st = [];
    for (let i = 0; i < studentNames.length; i++) {
      st.push(await addUser(studentNames[i], `student${i + 1}@fyp.edu`, 'student', `FA22-BSE-${String(i + 1).padStart(3, '0')}`));
    }

    const addGroup = async (name, title, desc, members, status, supervisorId = null, extra = {}) => {
      const g = await c.query(
        `INSERT INTO groups (name, project_title, project_description, leader_id, status, supervisor_id, domain, tech_stack, objectives)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [name, title, desc, members[0], status, supervisorId, extra.domain || '', extra.tech || '', extra.objectives || '']
      );
      const gid = g.rows[0].id;
      for (const m of members) {
        await c.query('INSERT INTO group_members (group_id, student_id) VALUES ($1,$2)', [gid, m]);
      }
      return gid;
    };
    const addPref = (gid, supId, rank, status, note = null) =>
      c.query(
        `INSERT INTO preferences (group_id, supervisor_id, rank, status, note, sent_at, responded_at)
         VALUES ($1,$2,$3,$4::varchar,$5,
           CASE WHEN $4::varchar IN ('pending','accepted','rejected') THEN NOW() END,
           CASE WHEN $4::varchar IN ('accepted','rejected') THEN NOW() END)`,
        [gid, supId, rank, status, note]
      );
    const log = (gid, msg) => c.query('INSERT INTO activity_log (group_id, message) VALUES ($1,$2)', [gid, msg]);

    // Group 1: waiting for Dr. Ayesha (1st choice)
    const g1 = await addGroup('Team Alpha', 'Smart Attendance System using Face Recognition',
      'Automatic class attendance with a camera and a face recognition model.', [st[3], st[4], st[5]], 'pending', null, {
        domain: 'Artificial Intelligence, Machine Learning, Computer Vision',
        tech: 'Python, OpenCV, React, Node.js',
        objectives: 'Detect faces in class photos; mark attendance automatically; give teachers a report page.',
      });
    await addPref(g1, sup.ayesha, 1, 'pending');
    await addPref(g1, sup.imran, 2, 'waiting');
    await addPref(g1, sup.hina, 3, 'waiting');
    await log(g1, 'Group submitted top-3 choices. Request sent to Dr. Ayesha Khan (choice 1).');

    // Group 2: already accepted by Dr. Imran (he is now full: capacity 1)
    const g2 = await addGroup('Team Beta', 'Campus Navigator Mobile App',
      'Indoor navigation for the university campus using IoT beacons.', [st[6], st[7]], 'assigned', sup.imran, {
        domain: 'Internet of Things, Mobile Development',
        tech: 'Flutter, BLE beacons, Firebase',
        objectives: 'Show indoor directions to classrooms and offices; work without GPS.',
      });
    await addPref(g2, sup.imran, 1, 'accepted');
    await addPref(g2, sup.bilal, 2, 'skipped', 'Group already assigned');
    await addPref(g2, sup.sana, 3, 'skipped', 'Group already assigned');
    await log(g2, 'Dr. Imran Ali accepted the request. Group is assigned.');

    // Team Beta has already started its project work (for the tracking demo)
    const ms = (await c.query('SELECT id FROM milestones ORDER BY due_date')).rows;
    if (ms.length >= 2) {
      await c.query(
        `INSERT INTO submissions (group_id, milestone_id, link, note, status, feedback, marks, reviewed_at)
         VALUES ($1,$2,'https://drive.google.com/campus-navigator-proposal','Final proposal v2','approved',
                 'Good scope. Add a risk section in the SRS.', 9, NOW())`,
        [g2, ms[0].id]
      );
      await c.query(
        `INSERT INTO submissions (group_id, milestone_id, link, note) VALUES ($1,$2,'https://github.com/team-beta/campus-navigator/blob/main/SRS.pdf','SRS with use cases')`,
        [g2, ms[1].id]
      );
      await log(g2, 'Submitted: Project Proposal (approved, 9/10).');
      await log(g2, 'Submitted: SRS Document. Waiting for supervisor review.');
    }

    // Group 3: rejected by all 3 -> needs the coordinator
    const g3 = await addGroup('Team Gamma', 'Personal Health Tracker',
      'A web app to track daily health habits with charts.', [st[8], st[9], st[10]], 'unassigned', null, {
        domain: 'Web Development, Data Science',
        tech: 'React, Express, PostgreSQL, Chart.js',
        objectives: 'Log water, sleep and steps; show weekly charts; send reminders.',
      });
    await addPref(g3, sup.sana, 1, 'rejected', 'Topic is outside my research area');
    await addPref(g3, sup.bilal, 2, 'rejected', 'Already have enough groups in this area');
    await addPref(g3, sup.hina, 3, 'rejected', 'Not available this semester');
    await log(g3, 'All 3 supervisors declined. Waiting for the coordinator to place this group.');
  });

  console.log('Demo data ready. Password for all demo accounts: password123');
}

// Default project deadlines (only added if the coordinator has none yet)
async function seedMilestonesIfEmpty() {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM milestones');
  if (rows[0].n > 0) return;
  const items = [
    ['Project Proposal', 'Problem, objectives, scope and tech stack (1-2 pages).', -30],
    ['SRS Document', 'Requirements, use cases and use case diagram.', -5],
    ['Design Document', 'Architecture, ERD, class and sequence diagrams.', 14],
    ['Mid Evaluation Demo', 'Working prototype of the main module.', 45],
    ['Final Report & Demo', 'Complete system, final report and presentation.', 120],
  ];
  for (const [title, desc, days] of items) {
    await query(
      `INSERT INTO milestones (title, description, due_date) VALUES ($1, $2, CURRENT_DATE + $3::int)`,
      [title, desc, days]
    );
  }
}

module.exports = { seedIfEmpty, seedMilestonesIfEmpty };
