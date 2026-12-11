# University Records System (URS) — Secure Access Control

**Institution:** Ton Duc Thang University — Faculty of Information Technology  
**Course:** Introduction to Information Security (Academic Year 2026 – 2027)  
**Submission Package:** `G01_N08_523K0013_523K0049_523C0004`

| Member | Student ID | Primary Responsibility |
| :--- | :--- | :--- |
| **Student A** | `523K0013` | Threat modeling and access-control design |
| **Student B** | `523K0049` | Authentication, authorization, and implementation |
| **Student C** | `523C0004` | Database security, testing, and audit logging |

---

## 1. Overview & Security Highlights

This repository implements a web-based **University Records System** built with **Next.js 16 (App Router) + TypeScript + Ant Design (`SWT` UI Toolkit) + PostgreSQL 17**, enforcing defense-in-depth security controls:

- **Authentication & Password Hashing:** Passwords hashed exclusively with **Argon2id** (`m=19456 KiB`, `t=2`, `p=1`, unique 16-byte CSPRNG salt), enforced down to a PostgreSQL `CHECK (password_hash LIKE '$argon2id$%')` constraint. Uniform generic login failure messages prevent username enumeration, and disabled accounts are rejected at login and mid-session.
- **Session & CSRF Protection:** Server-side opaque 256-bit sessions (stored as SHA-256 hashes in PostgreSQL `sessions`), bound to `HttpOnly; SameSite=Lax` cookies, paired with constant-time synchronizer `X-CSRF-Token` verification on all state-changing requests. Logout immediately deletes the session row from PostgreSQL.
- **Server-Side RBAC & Record-Level Authorization:** Default-deny Policy Enforcement Point supporting multi-role accounts, static/dynamic Separation of Duties (SoD), student record ownership (`profile.user_id === session.user_id`), and lecturer course-assignment checks (`course_lecturers`).
- **Database & Software Hardening:** 100% parameterized SQL queries (`$1, $2` via `pg`), strict server-side `zod` input validation, output-encoded HTML/JSX rendering + `Content-Security-Policy`, least-privilege PostgreSQL runtime account (`urs_app`), and an **append-only `audit_logs` table** protected by both `REVOKE UPDATE, DELETE, TRUNCATE` and PostgreSQL immutability triggers.

---

## 2. Quick Start (Step-by-Step)

### Prerequisites
- **Node.js** `>= 20.x` and **npm**
- **Docker Desktop** (with `docker compose`)

### Step 1 — Configure Environment Secrets
Copy `.env.example` to `.env` in the repository root and set strong passwords (never commit `.env`):

```powershell
Copy-Item .env.example .env
```

*(Ensure `URS_APP_DB_PASSWORD` in `.env` matches the password embedded in `DATABASE_URL`, and `POSTGRES_PASSWORD` matches `DATABASE_ADMIN_URL`.)*

### Step 2 — Start Hardened PostgreSQL Database
From the repository root (`G01_N08_523K0013_523K0049_523C0004/`):

```powershell
docker compose up -d --wait
```

This starts PostgreSQL 17 on `localhost:5433` and automatically executes:
1. `database/schema.sql` — Creates normalized tables, `CHECK` constraints, `urs_app` least-privilege grants, and `audit_logs` immutability triggers.
2. `database/init-app-role.sh` — Injects `URS_APP_DB_PASSWORD` from `.env` into `urs_app` without hardcoding credentials in SQL files.
3. `database/seed-data.sql` — Seeds roles, Argon2id-hashed demo users, student profiles, courses, enrollments, and initial grades.

### Step 3 — Install Dependencies & Run Web Application
```powershell
cd source
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

*(For a production build, run `npm run build` followed by `npm run start`.)*

---

## 3. Running Automated Security Tests (`T01–T26`)

With the PostgreSQL container running, execute the repeatable 26-test security suite from `source/`:

```powershell
cd source
npm test
```

- Runs all **20 mandatory tests (`T01–T20`)** plus **6 original tests (`T21–T26`)** covering authentication, RBAC, IDOR, multi-role scoping, Separation-of-Duties conflicts, session revocation, SQL injection, stored XSS output encoding, input validation, secret redaction, and `urs_app` database-level audit-log immutability.
- Automatically writes machine-readable and Markdown test execution reports to `evidence/test-results.json` and `evidence/test-results.md`, then resets the database to a clean demo state.

---

## 4. Seeded Demo Accounts

*(For academic grading and live demonstration only)*

| Username | Password | Assigned Role(s) | Scope / Test Purpose |
| :--- | :--- | :--- | :--- |
| `student1` | `Student1@2026!` | `STUDENT` | Views own profile & `CS101` grade; updates own contact info (`T01, T06, T07, T08, T19`) |
| `student2` | `Student2@2026!` | `STUDENT` | Target record for IDOR & live session revocation tests (`T07, T23`) |
| `disabled_student` | `Disabled@2026!` | `STUDENT` *(Disabled)* | Verifies disabled accounts cannot authenticate (`T03`) |
| `lecturer1` | `Lecturer1@2026!` | `LECTURER` | Assigned to `CS101` only; rejected on unassigned `CS202` (`T09, T10, T11, T25`) |
| `lecturer2` | `Lecturer2@2026!` | `LECTURER` | Assigned to `CS202` and `CS303` |
| `registrar1` | `Registrar1@2026!` | `REGISTRAR` | Manages student records & enrollments; read-only grades (`T12, T13, T18`) |
| `auditor1` | `Auditor1@2026!` | `SECURITY_AUDITOR` | Read-only access to `audit_logs` & RBAC matrix (`T14, T15, T20`) |
| `admin1` | `Admin1@2026!` | `SYSTEM_ADMIN` | Manages users & roles; denied automatic academic access (`T16, T17, T23`) |
| `dual_admin_lec` | `DualRole@2026!` | `SYSTEM_ADMIN` + `LECTURER` | Multi-role account; grading still restricted strictly to assigned `CS101` (`T21`) |
| `ta_student` | `TaStudent@2026!` | `STUDENT` + `LECTURER` | Dynamic SoD blocks modifying own grade in `CS101` (`T22`) |

---

## 5. Repository Structure

```text
G01_N08_523K0013_523K0049_523C0004/
├── README.md                  # Setup, execution, and testing guide
├── theory_report.md           # Full written security report source
├── report.pdf                 # Exported 5–10 page written security report
├── docker-compose.yml         # PostgreSQL 17 service definition
├── .env.example               # Safe environment variable template
├── database/
│   ├── schema.sql             # Schema, constraints, urs_app grants & audit triggers
│   ├── init-app-role.sh       # Sets urs_app password from .env at container init
│   └── seed-data.sql          # Argon2id-hashed demo accounts & academic seed data
├── source/                    # Next.js 16 + TypeScript + SWT AntD UI & Server API
├── tests/
│   ├── security.test.ts       # Repeatable 26-case security test suite (T01–T26)
│   └── helpers/dbReset.ts     # Deterministic database reset & seed helper
├── evidence/                  # Screenshots & automated test execution outputs
├── contribution/              # Individual member contribution statements (A, B, C)
└── demo-video-link.txt        # Link & outline for <= 8-minute demonstration video
```
