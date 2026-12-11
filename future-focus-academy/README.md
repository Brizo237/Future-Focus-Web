# Future Focus Academy — Full-stack implementation

A development foundation for Future Focus Academy. Includes a React + TypeScript client, Express API, PostgreSQL schema, secure session authentication, role-based authorization, student registration approval, configurable subject catalogue, enrollments/teacher assignment, course → module → lesson structure, progress, timetable, live-class link management, past-question metadata, assignments, quiz/exam authoring and attempts, bookmarks, study plans, notifications, messaging and audit records.

**Delivery status:** This is an implementation starter with working backend routes for the modules listed above, not yet a production-complete LMS. Private object-storage uploads/downloads, teacher marking workflow, complete admin management screens, Zoom/Google API meeting creation, email/SMS delivery, payment-provider integration/webhook verification, full reporting and production deployment hardening remain. Payment initiation deliberately returns HTTP 503 until a provider adapter and verified webhook are configured. No Mobile Money PIN is requested or stored.

## Stack
React 18 + TypeScript + Vite + Tailwind; Node.js 20+ + Express + Zod + bcrypt + JWT in HttpOnly cookie; PostgreSQL 15+.

## Local setup
1. Install Node.js 20+ and PostgreSQL 15+.
2. Start the local database with `docker compose up -d` (or create a PostgreSQL database named `future_focus` manually).
3. Set `DATABASE_URL` in your shell, then run:
   ```bash
   psql "$DATABASE_URL" -f database/schema.sql
   psql "$DATABASE_URL" -f database/seed.sql
   ```
4. Copy `.env.example` to `.env`. Set `DATABASE_URL`, a random `JWT_SECRET` of at least 32 characters, and `CLIENT_ORIGIN`.
5. From the repository root run `npm install`.
6. Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` (12+ chars), then run `npm run bootstrap:admin`.
7. Start both apps: `npm run dev`.
8. Open `http://localhost:5173`; API health: `http://localhost:4000/api/health`.

Student registrations are pending until an administrator approves them. Teacher and admin accounts must be provisioned by authorized staff. Rotate/remove bootstrap credentials after initial setup. Never commit `.env`.

## Environment
| Variable | Purpose |
|---|---|
| `NODE_ENV` | development or production |
| `PORT` | API port, default 4000 |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Session signing secret, minimum 32 chars |
| `CLIENT_ORIGIN` | Exact allowed frontend origin |
| `BOOTSTRAP_ADMIN_EMAIL` | First administrator email |
| `BOOTSTRAP_ADMIN_PASSWORD` | First administrator password |

## API outline
All authenticated routes use the HttpOnly `ffa_session` cookie. Inspect Zod schemas and SQL in `server/src/index.ts` for payloads.
- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- Dashboard: `GET /api/dashboard/summary`
- Admin: `GET /api/admin/registrations`, `PATCH /api/admin/registrations/:id/approve`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `POST /api/admin/subjects`, `POST /api/admin/teacher-assignments`, `POST /api/admin/teachers`
- Academic: `GET /api/subjects`, `POST /api/enrollments`, `GET /api/enrollments/me`
- Courses: `POST/GET /api/courses`, `POST /api/courses/:id/modules`, `POST /api/modules/:id/lessons`, `GET /api/courses/:id/content`, `POST /api/lessons/:id/complete`
- Timetable/live classes: `GET /api/timetable/me`, `POST /api/timetable`, `GET/POST /api/live-classes`
- Resources: `GET/POST /api/resources`, `PATCH /api/admin/resources/:id/publish` (metadata only; no binary upload yet)
- Revision: `GET/POST /api/past-questions`
- Assignments: `GET/POST /api/assignments`, `POST /api/assignments/:id/submissions`
- Assessments: `POST /api/assessments`, `POST /api/assessments/:id/questions`, `GET /api/assessments`, `POST /api/assessments/:id/start`, `PUT /api/attempts/:id/answers`, `POST /api/attempts/:id/submit`
- Student tools: bookmarks, study plans, notifications, messaging, attendance and results
- Payments: `POST /api/payments/intents` deliberately disabled pending provider integration.

Never trust a role, price, score, payment status or resource entitlement supplied by the browser. Server-side authorization is mandatory.

## Seven development phases
1. **Foundation/authentication/roles/database/registration/dashboards** — implemented foundation, pending student registration approval, secure sessions, role-gated API and initial dashboards.
2. **Subjects/enrollment/teacher assignment/timetable** — configurable subjects, admin-created teacher accounts, enrollment, teacher-subject assignment and timetable endpoints included; full admin UI and automatic assignment rules remain.
3. **Lessons/materials/past questions/assignments/quizzes/exams** — course/module/lesson structure, progress, question-bank metadata, assignment submission and assessment-attempt APIs included; private file upload/storage and complete marking UI remain.
4. **Live classes/notifications/attendance** — teacher meeting-link scheduling and notification/message data model included; attendance UX, delivery worker and Zoom/Meet API provisioning remain.
5. **Payments/paid resources** — transaction/entitlement schema included; provider adapter, signed callback verification, reconciliation, receipts and access-control enforcement must be implemented before accepting money.
6. **Analytics/reports/revision** — learning and question-bank records included; report dashboards, study analytics and revision recommendations remain.
7. **Security testing/mobile optimization/deployment/documentation** — initial baseline includes bcrypt, HttpOnly cookies, role middleware, Zod validation, Helmet, CORS, rate limiting and parameterized SQL. Complete CSRF strategy, tests, upload malware scanning, audit coverage, backup restore tests, accessibility/performance tests and production deployment before launch.

## Cameroon official subject structures
The seed catalogue is an editable starting list from the supplied brief, **not a certification of current official subject combinations, TVEE specialties or paper structures**. Confirm current structures with the relevant Cameroon GCE Board and TVEE/technical examination authorities before publication. TVEE specialties are configurable and intentionally not presented as an official exhaustive list.

## Group workflow
Agree API contracts, naming, roles and migrations before parallel work. Use feature branches and pull requests, require review and tests, keep schema changes in reviewed migrations, and never commit credentials, real student records, payment tokens or private learning resources.

## Production checklist
Use HTTPS, managed PostgreSQL with TLS, secret management, private object storage, signed short-lived downloads, email provider, verified MTN MoMo/Orange Money/card provider webhooks, Zoom/Meet OAuth/API credentials, backups, monitoring and incident response. Run security, load, accessibility and recovery tests before enrolling real students.

---
## Update: engagement and deployment layer
- **New API module** `server/src/engage.ts` (mounted in `index.ts`): notifications (unread count, mark read), XP/streaks/badges/leaderboards, daily practice, GCE question bank, tournaments (create, add questions, publish, play, rank, finish and award prize), automatic tutor assignment, premium courses unlocked by prizes, EN/FR preference.
- **Migrations** run automatically on start (`server/src/migrate.ts`): `schema.sql`, `seed.sql`, `002_engagement.sql`, `003_seed_questions.sql`. Starter questions are examples; teachers must review and extend them.
- **One service in production**: Express serves the built React app and the API from the same address (see `render.yaml`).
- New environment notes: `CLIENT_ORIGIN` accepts a comma-separated list (custom domain, www, onrender.com). `DATABASE_SSL=true` only for external database connections.
- Still not built: file uploads/private storage, payments, exam-taking screen for teacher-authored exams, email/SMS delivery.
