# FYP Connect

A website that helps final-year students get a project supervisor in a fair and easy way.

Students make a group and choose their **top 3 supervisors**. If the first supervisor says no (or is already full),
the request **moves to the next choice automatically**. The coordinator sees every group on one page and places any
group that is left.

## Main modules

| # | Module | Who uses it | What it does |
|---|---|---|---|
| 1 | User & account management | Admin | Create accounts, roles, enable/disable, reset passwords |
| 2 | Supervisor profile | Supervisor | Research areas + capacity (how many groups) |
| 3 | Group & proposal | Student | Make a group, add members, write the proposal (topics, objectives, tech stack) |
| 4 | Preference & matching engine | System | Top-3 choices, automatic forwarding, capacity limits |
| 5 | Supervisor review | Supervisor | See proposal + **match score**, accept or decline |
| 6 | Project tracking | Student + Supervisor | Milestones, submit work (link), approve / needs changes, marks, progress bar |
| 7 | Coordinator dashboard | Coordinator | All groups, place left-over groups, set milestone deadlines, see late work |

| Layer | Tool |
|---|---|
| Frontend | React 18 + Vite + React Router |
| Backend | Node.js + Express (REST API, JWT login) |
| Database | PostgreSQL 16 |
| Run everything | Docker + Docker Compose |
| Project management | GitHub Projects (Kanban), Scrum, 2-week sprints |

---

## 1. Run it (the easy way: Docker)

You need **Docker Desktop** installed and running.

```bash
docker compose up --build
```

Wait until you see `FYP Connect API running on http://localhost:5000`, then open **http://localhost:3000**.

To stop: press `Ctrl + C`, then `docker compose down`.
To start again with **fresh demo data**: `docker compose down -v` and then `docker compose up --build`.

## 2. Demo accounts

All passwords are **`password123`**. The login page also has one-click demo buttons.

| Role | Email | What to show |
|---|---|---|
| Student | `student1@fyp.edu` (also student2, 3, 12 are free) | Create group, add member, choose top 3 |
| Supervisor | `ayesha@fyp.edu` | Accept / decline the request from Team Alpha |
| Supervisor | `imran@fyp.edu` | Already full (1/1), so groups that pick him are skipped |
| Coordinator | `coordinator@fyp.edu` | All groups, place "Team Gamma" (declined by everyone) |
| Admin | `admin@fyp.edu` | Create / disable users, reset passwords |

### Suggested live demo (about 3 minutes)
1. Log in as **student1** → create a group → add `student2@fyp.edu` → choose **Dr. Imran Ali, Dr. Ayesha Khan, Dr. Sana Riaz** → Send.
   The history shows Dr. Imran was **skipped automatically** because he is full, so the request went to Dr. Ayesha.
2. Log in as **ayesha** → **Decline** with a reason. The request moves to Dr. Sana.
3. Log in as **sana@fyp.edu** → **Accept**. The student now sees "Supervisor assigned".
4. Log in as **coordinator** → open the **Needs coordinator** tab → assign **Team Gamma** to a free supervisor.
5. Log in as **imran@fyp.edu** → under *My groups*, Team Beta's **SRS Document** is waiting → write feedback, give marks, click **Approve**.
6. Log in as **student7@fyp.edu** (Team Beta) → *Project progress* shows the feedback, marks and the progress bar → submit the **Design Document** link.
7. Log in as **coordinator** → *Project milestones* → add a new deadline (e.g. "Poster").
8. Log in as **admin** → create a new supervisor account.

## 3. Run without Docker (optional)

You need Node.js 20+ and PostgreSQL installed.

```bash
# database (once)
psql -U postgres -c "CREATE USER fyp WITH PASSWORD 'fyp123';"
psql -U postgres -c "CREATE DATABASE fypconnect OWNER fyp;"

# terminal 1 - backend
cd backend
npm install
npm run dev          # http://localhost:5000

# terminal 2 - frontend
cd frontend
npm install
npm run dev          # http://localhost:3000
```

Tables and demo data are created automatically when the backend starts.

## 4. Folder structure (and who owns what)

```
fyp-connect/
├── docker-compose.yml         # starts db + backend + frontend together
├── docs/HOW-IT-WORKS.md       # how all the parts connect (read this before presenting)
├── backend/                   # Abu Saeed (lead) + Awais Ahmed
│   ├── Dockerfile
│   └── src/
│       ├── server.js          # start: wait for DB, create tables, seed, listen
│       ├── app.js             # Express app + all routes
│       ├── db/                # schema.sql, connection pool, demo data
│       ├── middleware/auth.js # JWT login check + role check
│       ├── services/matching.js  # ★ auto-forwarding logic (the core feature)
│       └── routes/            # auth, student, supervisor, coordinator, admin
└── frontend/
    ├── Dockerfile
    └── src/
        ├── api.js             # every call to the backend goes through here
        ├── context/AuthContext.jsx
        ├── components/        # shared UI (badges, cards, layout)
        └── pages/
            ├── Login.jsx, Register.jsx
            ├── student/       # Zahoor Ahmed
            ├── supervisor/    # M Salman
            ├── coordinator/   # M Salman
            └── admin/         # M Salman
```

## 5. API endpoints

| Method | URL | Who | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | everyone | Log in, get a token |
| POST | `/api/auth/register` | new students | Create a student account |
| GET | `/api/auth/me` | logged in | Current user |
| GET | `/api/supervisors` | logged in | Supervisors, research areas, free slots |
| GET | `/api/student/group` | student | My group, choices and history |
| POST | `/api/student/group` | student | Create a group |
| POST | `/api/student/group/members` | group leader | Add a member by email |
| DELETE | `/api/student/group/members/:id` | group leader | Remove a member |
| POST | `/api/student/group/preferences` | group leader | Send top-3 choices |
| GET | `/api/supervisor/dashboard` | supervisor | Requests, my groups, history |
| POST | `/api/supervisor/requests/:id/accept` | supervisor | Accept a request |
| POST | `/api/supervisor/requests/:id/reject` | supervisor | Decline (moves to next choice) |
| PUT | `/api/supervisor/profile` | supervisor | Research areas + capacity |
| POST | `/api/supervisor/submissions/:id/review` | supervisor | Approve / needs changes + feedback + marks |
| GET | `/api/supervisors/milestones` | logged in | List of project deadlines |
| PUT | `/api/student/group` | group leader | Edit the proposal (before sending choices) |
| POST | `/api/student/submissions` | group member | Submit work (link) for a milestone |
| POST/DELETE | `/api/coordinator/milestones` | coordinator | Add / delete a milestone |
| GET | `/api/coordinator/overview` | coordinator | All groups, stats, supervisor load |
| POST | `/api/coordinator/groups/:id/assign` | coordinator | Place a group manually |
| GET/POST | `/api/admin/users` | admin | List / create users |
| PATCH/DELETE | `/api/admin/users/:id` | admin | Enable/disable, reset password, delete |

## 6. Business rules

- One student can be in only **one** group; max **3** members per group.
- Only the **group leader** adds members and sends choices.
- Choices must be **3 different** supervisors.
- Only **one** supervisor sees the request at a time (rank 1 → 2 → 3).
- A full or disabled supervisor is **skipped automatically**.
- When a supervisor becomes full, their other waiting requests are **forwarded automatically**.
- If all 3 decline, the group becomes **Needs coordinator**.
- The coordinator cannot assign a group to a supervisor who is full.
- Groups can submit work only after a supervisor is assigned. An approved milestone cannot be submitted again.
- "Needs changes" must include feedback. Marks are 0-10.
- A milestone is **late** if its due date has passed and the group submitted nothing.
