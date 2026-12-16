# How FYP Connect works (simple explanation)

## The 3 parts

```
 ┌──────────────────┐   HTTP + JSON    ┌──────────────────┐     SQL      ┌──────────────────┐
 │   FRONTEND       │  ─────────────▶  │   BACKEND        │  ─────────▶  │   DATABASE       │
 │   React (Vite)   │                  │   Node + Express │              │   PostgreSQL     │
 │   port 3000      │  ◀─────────────  │   port 5000      │  ◀─────────  │   port 5432      │
 └──────────────────┘    JSON answer   └──────────────────┘    rows      └──────────────────┘
   What the user sees      Rules + security                   Where data is saved
```

1. **Frontend (React)** is the website in the browser: pages, buttons, forms. It does not talk to the database.
   When you click a button it sends a request like `POST /api/student/group` to the backend.
2. **Backend (Express)** receives the request, checks who you are (JWT token), checks the rules
   (e.g. "max 3 members"), then reads/writes the database and sends back JSON.
3. **Database (PostgreSQL)** stores everything in tables: `users`, `supervisor_profiles`, `groups`,
   `group_members`, `preferences`, `activity_log`.

## Example: a supervisor clicks "Decline"

1. React calls `POST /api/supervisor/requests/12/reject` with the login token.
2. `middleware/auth.js` checks the token and that the user is a **supervisor**.
3. `services/matching.js` → `rejectRequest()` runs in a **transaction**:
   - marks choice as `rejected`
   - finds the next `waiting` choice
   - if that supervisor is full → marks it `skipped` and tries the next one
   - else marks it `pending` (now that supervisor sees it)
   - if no choice is left → group status becomes `unassigned` (coordinator's list)
   - writes a line to `activity_log`
4. Backend answers `{ ok: true }`; React reloads the dashboard.

## Login (JWT)

- On login the backend checks the password with **bcrypt** (passwords are never saved as plain text)
  and returns a **token**.
- The frontend saves the token in `localStorage` and sends it in every request:
  `Authorization: Bearer <token>`.
- Each route says which role can use it, e.g. `requireRole('coordinator', 'admin')`.

## Docker

| Container | Image | What it runs |
|---|---|---|
| `fyp_db` | `postgres:16-alpine` | The database |
| `fyp_backend` | built from `backend/Dockerfile` | `node src/server.js` |
| `fyp_frontend` | built from `frontend/Dockerfile` | Vite dev server |

`docker-compose.yml` starts all three on one private network. Inside that network, containers find each
other by **name**: the backend connects to `db:5432`, and the frontend forwards `/api` calls to `backend:5000`.
On your computer you only open `localhost:3000`.

Why Docker? Everybody on the team gets the **same** Node and PostgreSQL versions with one command:
no "it works on my laptop" problems.

## Status meanings

| Group status | Meaning |
|---|---|
| `forming` | Group is being made, choices not sent yet |
| `pending` | A supervisor is looking at the request |
| `assigned` | A supervisor accepted |
| `unassigned` | All choices declined, coordinator must place it |

| Choice status | Meaning |
|---|---|
| `waiting` | Not sent yet (earlier choice still deciding) |
| `pending` | With this supervisor now |
| `accepted` / `rejected` | Supervisor answered |
| `skipped` | Supervisor was full, or group was already assigned |
