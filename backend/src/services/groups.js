// Helper to load full group details (members, choices, history) in one go
const { query } = require('../db');

async function loadGroups(whereSql = '', params = []) {
  const { rows: groups } = await query(
    `SELECT g.*, s.name AS supervisor_name, l.name AS leader_name
       FROM groups g
       LEFT JOIN users s ON s.id = g.supervisor_id
       LEFT JOIN users l ON l.id = g.leader_id
       ${whereSql}
      ORDER BY g.created_at DESC, g.id DESC`,
    params
  );
  if (groups.length === 0) return [];
  const ids = groups.map((g) => g.id);

  const { rows: members } = await query(
    `SELECT gm.group_id, u.id, u.name, u.email, u.roll_no
       FROM group_members gm JOIN users u ON u.id = gm.student_id
      WHERE gm.group_id = ANY($1::int[]) ORDER BY u.name`,
    [ids]
  );
  const { rows: prefs } = await query(
    `SELECT p.*, u.name AS supervisor_name, sp.research_areas
       FROM preferences p
       JOIN users u ON u.id = p.supervisor_id
       LEFT JOIN supervisor_profiles sp ON sp.user_id = u.id
      WHERE p.group_id = ANY($1::int[]) ORDER BY p.rank`,
    [ids]
  );
  const { rows: activity } = await query(
    `SELECT * FROM activity_log WHERE group_id = ANY($1::int[]) ORDER BY created_at DESC, id DESC`,
    [ids]
  );

  const { rows: submissions } = await query(
    `SELECT s.*, m.title AS milestone_title, m.due_date
       FROM submissions s JOIN milestones m ON m.id = s.milestone_id
      WHERE s.group_id = ANY($1::int[]) ORDER BY m.due_date`,
    [ids]
  );

  return groups.map((g) => ({
    ...g,
    members: members.filter((m) => m.group_id === g.id),
    preferences: prefs.filter((p) => p.group_id === g.id),
    activity: activity.filter((a) => a.group_id === g.id),
    submissions: submissions.filter((x) => x.group_id === g.id),
  }));
}

module.exports = { loadGroups };
