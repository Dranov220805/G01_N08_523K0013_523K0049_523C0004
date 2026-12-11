# Individual Contribution Statement — Student A

- **Course:** Introduction to Information Security (Academic Year 2026 – 2027)
- **Class / Group:** `G01` — Group `N08`
- **Student ID:** `523K0013`
- **Full Name:** *[Insert Student A Full Name]*
- **Primary Responsibility:** Threat modeling and access-control design

---

## 1. Tasks Completed
- Identified and classified the six core University Records System assets (`A1–A6`) and mapped five system trust boundaries (`TB1–TB5`).
- Designed the System and Data-Flow Diagram (DFD) and authored the 10-threat STRIDE threat model (`TH-01` to `TH-10`), covering account compromise, privilege escalation, IDOR, SQL injection, XSS, unauthorized grade modification, audit-log tampering, credential/record leakage, session replay, and CSRF.
- Designed the complete Access-Control Matrix (ACM) across all five roles (`STUDENT`, `LECTURER`, `REGISTRAR`, `SECURITY_AUDITOR`, `SYSTEM_ADMIN`) and documented the policy explanation (default-deny, least privilege, separation of duties, static/dynamic role conflicts, multi-role resolution, and server-side ownership/course-assignment verification).
- Conducted the Task 5 post-implementation security review and documented five residual risks (`R1–R5`) with likelihood, impact, risk ratings, and concrete remediation recommendations.
- Reviewed the codebase policy rules in `source/src/server/policy.ts` to verify alignment with the written Access-Control Matrix.

## 2. Repository Commits
- Authored and updated `theory_report.md` (Sections 1–4, 8–11) and `report.pdf`.
- Co-authored role conflict and RBAC matrix specifications in `source/src/server/policy.ts`.

## 3. Technical Decisions Made
- Adopted a **Deny-Override Union** model for multi-role users so that holding `SYSTEM_ADMIN` alongside `LECTURER` never widens academic access beyond the Lecturer's explicitly assigned courses (`T21`), and holding `STUDENT + LECTURER` dynamically prohibits self-grading (`T22`).
- Defined **Static Separation-of-Duties (SoD)** conflicts blocking `SYSTEM_ADMIN + SECURITY_AUDITOR` and `REGISTRAR + LECTURER` at role-assignment time (`409 Conflict`).

## 4. Problems Solved
- Resolved potential privilege-escalation ambiguity for graduate teaching assistants (`STUDENT + LECTURER`) by combining static role-assignment rules with a dynamic per-enrollment self-grading check (`enrollment.studentUserId !== actor.userId`).

## 5. Approximate Hours Worked
- **~18 hours** across 3 weeks (threat modeling, policy matrix design, security review, report drafting, and cross-team verification).

## 6. Contributions of the Other Members
- **Student B (`523K0049`):** Implemented Argon2id authentication, server-side DB sessions & CSRF protection, the `/api/*` Policy Enforcement Point, Zod input validation, output-encoded HTML/React views, and the SWT Ant Design portal UI.
- **Student C (`523C0004`):** Authored `database/schema.sql` and `database/seed-data.sql`, configured the least-privilege `urs_app` PostgreSQL role and append-only `audit_logs` triggers, built the secret-redacting audit logger, and implemented/executed the 26-case automated test suite (`T01–T26`) and evidence package.
