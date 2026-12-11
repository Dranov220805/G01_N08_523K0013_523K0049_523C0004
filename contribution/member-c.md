# Individual Contribution Statement — Student C

- **Course:** Introduction to Information Security (Academic Year 2026 – 2027)
- **Class / Group:** `G01` — Group `N08`
- **Student ID:** `523C0004`
- **Full Name:** *[Insert Student C Full Name]*
- **Primary Responsibility:** Database security, testing, and audit logging

---

## 1. Tasks Completed
- Designed and implemented `database/schema.sql` with relational integrity constraints, grade domain checks (`0..10`), Argon2id password hash `CHECK` constraint, least-privilege `urs_app` role grants, and `audit_logs` immutability triggers (`BEFORE UPDATE OR DELETE` and `BEFORE TRUNCATE`).
- Created `docker-compose.yml`, `.env.example`, `database/init-app-role.sh`, and `database/seed-data.sql` (provisioning 10 Argon2id-hashed demo accounts across single-role, multi-role, and disabled states with zero hardcoded DB credentials in Git).
- Implemented parameterized PostgreSQL access (`source/src/server/db.ts`) and the append-only audit logger (`source/src/server/audit.ts`) covering all 8 required audit event categories and recursive secret/token redaction.
- Authored and executed the 26-case automated security test suite (`tests/security.test.ts` + `tests/helpers/dbReset.ts`) covering mandatory `T01–T20` and original `T21–T26`, and collected screenshots and test artifacts in `evidence/`.

## 2. Repository Commits
- Authored `database/schema.sql`, `database/init-app-role.sh`, `database/seed-data.sql`, `docker-compose.yml`, and `.env.example`.
- Implemented `source/src/server/db.ts`, `source/src/server/audit.ts`, `tests/security.test.ts`, and `tests/helpers/dbReset.ts`.
- Authored Sections 6 & 7 (Database-Security Controls & Test Plan/Results) of `theory_report.md` and populated `evidence/`.

## 3. Technical Decisions Made
- Enforced **dual-layer append-only protection** on `audit_logs`: revoked `UPDATE`, `DELETE`, and `TRUNCATE` privileges from `urs_app` AND added PL/pgSQL immutability triggers so even future privilege misconfigurations cannot alter historical logs (`T24`).
- Injected `urs_app`'s database password dynamically at container initialization via `psql` stdin variable interpolation (`:'app_pw'`) from `.env`, keeping committed SQL files 100% free of secrets.

## 4. Problems Solved
- Guaranteed repeatable, order-independent security test execution (`T01–T26`) by building `tests/helpers/dbReset.ts` to cleanly re-apply schema, role grants, and Argon2id seed fixtures before and after test runs while exporting structured evidence to `evidence/test-results.json`.

## 5. Approximate Hours Worked
- **~20 hours** across 3 weeks (database schema & privilege hardening, audit logging with secret redaction, 26 automated tests, and evidence generation).

## 6. Contributions of the Other Members
- **Student A (`523K0013`):** Designed the threat model, Data-Flow Diagram, Access-Control Matrix, Separation-of-Duties & multi-role conflict policy, Task 5 risk assessment, and main written report structure.
- **Student B (`523K0049`):** Built Argon2id authentication, PostgreSQL session & CSRF handling, server-side RBAC/record-level API endpoints, Zod validation, XSS output encoding, and the SWT Ant Design web interface.
