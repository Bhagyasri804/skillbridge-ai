# SkillBridge AI – Multi-Role Career Development Platform

> **Build Your Skills. Shape Your Future.**  
> A full-stack, role-based career navigation and readiness platform connecting Students, Mentors, Recruiters, Placement Officers, and Platform Administrators.

---

## 🚀 Key Features

### Role-Based Dashboards

1. **Student Dashboard (`/dashboard`) — Preserved & Enhanced**:
   - **Job Readiness Score**, **Target Career Affinity**, and **Skill Gap Analysis** (*Skills You Have* vs. *Skills You Need to Learn*).
   - **Interactive Technical Skill Assessment (`/assessment`)** across 12 competencies with live role-matching preview.
   - **Curated Learning Roadmaps (`/roadmap`)** with phase-by-phase checkpoints and free learning resources.
   - **AI Career Advisor** with personalized action steps.
   - **Profile & Privacy Consent**: Select Institution/Department and explicitly opt in/out of sharing your portfolio with verified Recruiters (disabled by default).
   - **Mentor Feedback**: View personalized feedback and progress reviews from assigned mentors.
   - All authenticated student skills, target careers, roadmap progress, and assessments persist in SQLite.

2. **Admin Dashboard (`/admin`) — Exclusive `ADMIN` Access**:
   - Real-time platform KPIs: total registered users, role breakdown (`STUDENT`, `MENTOR`, `RECRUITER`, `PLACEMENT_OFFICER`, `ADMIN`), active/inactive accounts, and usage metrics.
   - **User Management**: Search, filter by role/status, sort, provision accounts, assign/update roles and institutional affiliations, and activate/deactivate accounts.
   - **Mentor-Student Assignment Manager**: Pair students with mentors for coaching cohorts.
   - **Institutions & Departments**: Create and organize colleges/universities and academic departments.
   - **Secure Role Invitations**: Generate single-use, email-locked invite tokens for onboarding privileged roles.
   - **Analytics & Audit Trail**: Career interest statistics, most popular skills, 30-day registration trends, recent registrations, and platform activity logs.

3. **Mentor Dashboard (`/mentor`) — `MENTOR` Access**:
   - Strictly scoped to students explicitly assigned to the mentor.
   - Cohort KPIs: assigned students, currently learning count, pending reviews, and average readiness.
   - Student-wise skill portfolio, assessment performance history, roadmap progress tracking, and skill-gap analysis.
   - Add personalized feedback with category, progress rating, and review status.

4. **Recruiter Dashboard (`/recruiter`) — `RECRUITER` Access**:
   - **Consent-First Candidate Directory**: Only exposes students who have explicitly opted into recruiter profile sharing (`share_with_recruiters = 1`) and have active accounts.
   - Search by name, skill, or role; filter by technical skills, career interest, and minimum job readiness.
   - View candidate skill portfolios, job-readiness scores, and skill-matching percentages.
   - Shortlist candidates and manage pipeline stages (`SHORTLISTED`, `INTERVIEWING`, `OFFERED`, `ARCHIVED`) with notes.

5. **Placement Officer Dashboard (`/placement`) — `PLACEMENT_OFFICER` Access**:
   - Strictly scoped to the officer's assigned institution (`institution_id`).
   - Campus-wide & department-wise readiness analytics, career preferences, skill distribution charts, and skill-gap reports.
   - Identify students requiring additional training (`readiness < 55%` or manually flagged).
   - Track placement preparation statuses, aptitude/mock interview scores, and export institutional CSV placement reports.

---

## 🔐 Roles & Security Architecture

| Role | Registration / Assignment | Scope & Access Boundaries |
|---|---|---|
| `STUDENT` | Default for all public `/api/auth/register` sign-ups | Own Student Dashboard, Skill Assessment, Roadmap, Profile & Recruiter Consent |
| `MENTOR` | Assigned by Admin or single-use Admin invite token | Strictly assigned students only (`mentor_student_assignments`) |
| `RECRUITER` | Assigned by Admin or single-use Admin invite token | Strictly consented (`share_with_recruiters = 1`) & active students only |
| `PLACEMENT_OFFICER` | Assigned by Admin or single-use Admin invite token | Strictly students within their assigned `institution_id` |
| `ADMIN` | Bootstrapped via CLI (`npm run create-admin`) or promoted by existing Admin | Exclusive access to `/api/admin/*` and `/admin` |

### Security Controls
- Public registration (`POST /api/auth/register`) strictly defaults to `STUDENT` and rejects (`403`) attempts to self-assign privileged roles.
- JWT signing secret is loaded from `JWT_SECRET` (no hardcoded default secret in source code; process-scoped cryptographic fallback in non-production dev/test if unset; strictly required in production).
- HTTP-only cookies (`SameSite=Lax`, `HttpOnly`) with `bcryptjs` password hashing.
- Deactivated users (`is_active = 0`) are blocked on login and invalidated immediately on active session checks (`requireAuth`).
- `password_hash` is never returned in any API response.

---

## 🗄️ Database Schema & Additive Migrations

Migrations live in `server/db/migrations/` and run automatically on server startup (or manually via `npm run migrate`):

1. `001_create_users_table.sql` — Base `users` table.
2. `002_add_roles_institutions_and_profiles.sql` — Additive columns on `users` (`role`, `is_active`, `institution_id`, `department_id`, `last_login_at`), plus `institutions`, `departments`, `student_profiles`, `student_skills`, `student_roadmap_progress`, and `student_assessments`. Existing users automatically retain the `STUDENT` role.
3. `003_create_role_workflows_tables.sql` — `mentor_student_assignments`, `mentor_feedback`, `recruiter_shortlists`, `placement_records`, `activity_logs`, and `role_invitations`.

---

## 📡 API Endpoints

### Authentication & Shared (`/api/auth`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/health` | Service and database health check | Public |
| `POST` | `/api/auth/register` | Register student (or invited privileged user) | Public |
| `POST` | `/api/auth/login` | Verify credentials, check active status, set cookie | Public |
| `POST` | `/api/auth/logout` | Clear HTTP-only session cookie | Public |
| `GET` | `/api/auth/institutions` | List institutions and departments | Public |
| `GET` | `/api/auth/me` | Fetch current authenticated user | Protected |

### Student (`/api/student`) — `STUDENT`
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/student/dashboard-data` | Fetch profile, skills, roadmap progress, assessments, mentor feedback |
| `PUT` | `/api/student/profile` | Update profile, institution/department, and recruiter consent |
| `PUT` | `/api/student/skills` | Save assessed skills, recalculate readiness, record assessment snapshot |
| `PUT` | `/api/student/target-career` | Update primary target career ID |
| `POST` | `/api/student/roadmap/toggle` | Toggle roadmap checkpoint completion |
| `POST` | `/api/student/reset` | Reset student skills and roadmap progress |

### Admin (`/api/admin`) — `ADMIN`
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/admin/overview` | Platform KPIs, usage stats, career/skill analytics, trends, activity logs |
| `GET` | `/api/admin/users` | Search, filter, and sort users |
| `POST` | `/api/admin/users` | Provision user with any role and institutional affiliation |
| `PATCH` | `/api/admin/users/:id/role` | Update user role, institution, and department |
| `PATCH` | `/api/admin/users/:id/status` | Activate or deactivate user account |
| `GET/POST/DELETE` | `/api/admin/assignments` | List, create, or deactivate mentor-student assignments |
| `GET/POST` | `/api/admin/institutions` | List/create institutions and `/:id/departments` |
| `GET/POST` | `/api/admin/invitations` | List and generate single-use privileged role invite tokens |

### Mentor (`/api/mentor`) — `MENTOR`
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/mentor/overview` | Assigned students overview, priority queue, cohort trends, skill-gap summary |
| `GET` | `/api/mentor/students/:studentId` | Detailed portfolio, assessment trend, roadmap completion, skill gaps (assigned only) |
| `GET` | `/api/mentor/feedback` | List mentor feedback history across actively assigned students |
| `POST` | `/api/mentor/students/:studentId/feedback` | Add personalized mentor feedback (assigned only) |
| `PATCH` | `/api/mentor/feedback/:feedbackId` | Edit feedback text, category, rating, and review status (assigned only) |

### Recruiter (`/api/recruiter`) — `RECRUITER`
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/recruiter/candidates` | Search & filter consented candidates (`share_with_recruiters = 1`) |
| `GET` | `/api/recruiter/candidates/:studentId` | View consented candidate portfolio (`403` if not consented) |
| `GET/POST/PATCH/DELETE` | `/api/recruiter/shortlist` | View and manage shortlisted candidates |

### Placement Officer (`/api/placement`) — `PLACEMENT_OFFICER`
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/placement/overview` | Institutional & department analytics, skill gaps, training flags |
| `GET` | `/api/placement/students/:studentId` | Student placement details (own institution only) |
| `PATCH` | `/api/placement/students/:studentId` | Update placement prep status, scores, and remarks (own institution only) |
| `GET` | `/api/placement/export` | Export CSV placement report scoped to institution |

---

## 💻 Setup & Running Locally

### 1. Install Dependencies
```powershell
npm install
npm --prefix server install
```

### 2. Configure Environment (`server/.env`)
Copy `server/.env.example` to `server/.env` and set a strong `JWT_SECRET`:
```env
PORT=5000
CLIENT_URL=http://localhost:5173
DATABASE_PATH=./db/data/skillbridge.db
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

### 3. Run Database Migrations
```powershell
npm run migrate
```

### 4. Bootstrap First Admin User (Secure CLI)
No admin credentials are hardcoded in source code. Create your initial admin safely via CLI or environment variables:
```powershell
npm --prefix server run create-admin -- --name "Platform Admin" --email "admin@yourdomain.com" --password "ChooseAStrongPassword"
```
*(Or omit flags to be prompted interactively.)*

### 5. Run Backend & Frontend
```powershell
npm run dev:all
```
- Frontend: `http://localhost:5173/`
- Backend API: `http://localhost:5000/api`

---

## 🧪 Testing & Production Build

### Backend Automated Tests
```powershell
npm --prefix server test
```
Tests cover additive migration compatibility, default `STUDENT` registration, unauthorized role assignment rejection, admin exclusive operations, mentor student-assignment scoping, recruiter candidate consent enforcement, placement officer institutional isolation, CSV export, and JWT/cookie session validation.

### Frontend Production Build
```powershell
npm run build
```
