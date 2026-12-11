# Individual Contribution Statement — Student B

- **Course:** Introduction to Information Security (Academic Year 2026 – 2027)
- **Class / Group:** `G01` — Group `N08`
- **Student ID:** `523K0049`
- **Full Name:** *[Insert Student B Full Name]*
- **Primary Responsibility:** Authentication, authorization, and implementation

---

## 1. Tasks Completed
- Implemented Argon2id password hashing and verification (`source/src/server/auth.ts`) with dummy-hash timing equalization, disabled-account rejection, and uniform generic login failure responses.
- Built server-side session management backed by PostgreSQL (`sessions` table storing SHA-256 token digests), `HttpOnly; SameSite=Lax` cookies, immediate session row deletion on logout and account disablement, and synchronizer `X-CSRF-Token` enforcement.
- Implemented the centralized server-side `/api/*` router (`source/src/server/router.ts`), enforcing default-deny RBAC and record-level ownership/course-assignment guards on every endpoint.
- Implemented server-side input validation (`source/src/server/validators.ts` using `zod`), HTML entity output encoding + `Content-Security-Policy` headers, and generic error handling that suppresses stack traces and SQL details.
- Built the six role-aware web portal pages (`signin`, `dashboard`, `student`, `lecturer`, `registrar`, `audit`, `admin`) using the `SWT` Ant Design UI toolkit.

## 2. Repository Commits
- Implemented `source/src/server/auth.ts`, `source/src/server/validators.ts`, `source/src/server/router.ts`, and `source/next.config.ts`.
- Implemented `source/src/client/*`, `source/src/layouts/*`, and `source/src/app/**` UI views.
- Contributed Sections 4 & 5 (Security Architecture & Implementation Explanation) of `theory_report.md`.

## 3. Technical Decisions Made
- Chose opaque 256-bit random session tokens hashed with SHA-256 in PostgreSQL over stateless JWTs so sessions can be instantaneously invalidated server-side upon user logout (`T04`) or administrator account deactivation (`T23`).
- Designed a unified Web `Request` / `Response` API dispatcher so Next.js Route Handlers and automated security tests execute the exact same server-side authentication, CSRF, validation, and authorization code paths.

## 4. Problems Solved
- Eliminated client-only route guard weaknesses in the starter UI template by moving all session verification, active-account checks, role loading, and record-scope checks to the server on every request, and adding a Live Security Policy Verifier on `/dashboard` to prove UI button hiding is not relied upon.

## 5. Approximate Hours Worked
- **~22 hours** across 3 weeks (backend authentication/authorization engine, input validation, output encoding, full-stack portal UI, and integration testing).

## 6. Contributions of the Other Members
- **Student A (`523K0013`):** Led asset/boundary analysis, Data-Flow Diagram, 10-threat STRIDE model, Access-Control Matrix, Separation-of-Duties & multi-role policy rules, Task 5 remaining risk analysis, and report synthesis.
- **Student C (`523C0004`):** Engineered PostgreSQL schema constraints, least-privilege `urs_app` DB permissions, append-only `audit_logs` triggers, Argon2id seed data, secret-redacting audit service, automated 26-test suite (`T01–T26`), and security evidence capture.
