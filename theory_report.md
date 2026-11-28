# Design, Implement, and Audit Secure Access Control: University Records System

> **Faculty of Information Technology — Ton Duc Thang University**  
> **Course:** Introduction to Information Security  
> **Academic Year:** 2026 – 2027  
> **Class / Group:** `G01` — Group `N08`  
> **Submission Package:** `G01_N08_523K0013_523K0049_523C0004`

| Member Role | Student ID | Full Name | Primary Responsibility |
| :--- | :--- | :--- | :--- |
| **Student A** | `523K0013` | *[Insert Full Name]* | Threat modeling and access-control design |
| **Student B** | `523K0049` | *[Insert Full Name]* | Authentication, authorization, and implementation |
| **Student C** | `523C0004` | *[Insert Full Name]* | Database security, testing, and audit logging |

---

## 1. System Overview

The **University Records System (URS)** is a web-based academic administration application designed to manage sensitive university data while enforcing strong **Confidentiality, Integrity, Availability (CIA)**, and **Accountability** guarantees. Academic records—particularly student grades, personal contact details, and role assignments—are high-value targets for unauthorized disclosure, fraud, and privilege abuse.

### 1.1 Managed Data Domains

The system stores and protects six core data domains:

1. **User Accounts** — Login credentials (usernames, Argon2id password hashes), account status (`active` / `disabled`), and server-side session records.
2. **Student Profiles** — Personal and academic identity attributes (student code, full name, program/major, email, phone number, address).
3. **Courses** — Course catalog entries (course code, title, credits, term) and lecturer-to-course assignments.
4. **Course Enrollment** — Many-to-many records linking students to courses per academic term.
5. **Grades** — Academic evaluation records (midterm, final, total numeric score, letter grade, last updated metadata) tied to an enrollment.
6. **Security Audit Logs** — Append-only, tamper-resistant event records capturing authentication, administration, grade mutations, and rejected unauthorized attempts.

### 1.2 Supported Roles

The system implements **Role-Based Access Control (RBAC)** augmented with **record-level (object-scoped) ownership and assignment checks** across five roles:

| Role | Summary of Authorized Operations | Explicit Restrictions |
| :--- | :--- | :--- |
| **Student** | View own profile, enrollments, and grades; update own contact information (email, phone, address). | Cannot view/modify other students' records; cannot modify grades or academic profile fields. |
| **Lecturer** | View students enrolled in assigned courses; create and update grades for assigned courses. | Cannot view/modify grades for unassigned courses; cannot manage enrollments or user accounts. |
| **Registrar** | Create and update student records; manage course enrollments; view grades across courses. | **Cannot create or modify grades**; cannot manage user accounts or roles. |
| **Security Auditor** | Read security audit logs and access-control configuration (roles, role assignments, policies). | **Strictly read-only**; cannot modify any academic, account, or log data. |
| **System Administrator** | Create/disable user accounts; assign and remove user roles. | **Cannot view or modify grades or academic records** unless separately authorized via another role. |

A user may hold **more than one role**. The system strictly enforces **default-deny**: every endpoint and action is rejected unless explicitly authorized on the server side.

---

## 2. Threat Model and Security Requirements (Task 1)

### 2.1 Important Assets

| Asset ID | Asset Name | Classification | Primary Security Properties & Impact if Compromised |
| :--- | :--- | :--- | :--- |
| **A1** | User Credentials & Active Sessions | Strictly Confidential | **C, I**: Compromise enables account takeover, impersonation, and unauthorized access across roles. |
| **A2** | Student Grades | High Integrity / Confidential | **I, C**: Unauthorized alteration undermines institutional academic integrity and accreditation; leakage violates privacy. |
| **A3** | Student Profiles & Enrollments | Confidential (PII) | **C, I**: Exposure leaks student personally identifiable information (PII); tampering corrupts academic transcripts. |
| **A4** | RBAC & Course Assignment Configuration | High Integrity | **I**: Tampering allows unauthorized privilege escalation or bypassing lecturer course scoping. |
| **A5** | Security Audit Logs | High Integrity / Confidential | **I, A**: Deletion or modification destroys forensic evidence and hides malicious insider or external activity. |
| **A6** | Database Credentials & Application Secrets | Strictly Confidential | **C**: Exposure allows direct database access, bypassing all application-level access controls and audit logging. |

### 2.2 System Users and Trust Boundaries

**System Actors:**
- **Unauthenticated Internet/Campus User** (untrusted; can only reach login page/endpoint).
- **Authenticated Internal Roles** (Student, Lecturer, Registrar, Security Auditor, System Administrator — semi-trusted strictly within their least-privilege scope).
- **Database Migration / DBA Operator** (trusted out-of-band operator used only during provisioning; never used by web runtime).

**Trust Boundaries:**
- **TB1 — Client Browser ↔ Web Application Server:** All HTTP requests, cookies, query strings, form fields, and URL parameters are untrusted and attacker-controllable. UI state (hidden buttons/links) provides zero security.
- **TB2 — Unauthenticated Layer ↔ Authenticated Session Layer:** Transition requires valid credentials, active account status, and server-side session verification.
- **TB3 — General Authenticated Route ↔ Privileged / Record-Scoped Business Logic:** Enforces Role-Based + Record-Level Authorization (ownership and course assignment) before touching data.
- **TB4 — Web Application Server ↔ PostgreSQL Database:** Enforces parameterized queries and connects via a least-privilege database user (`urs_app`), isolating runtime SQL execution from schema administration and audit-log mutation.
- **TB5 — Operational Tables ↔ Append-Only Audit Log Store:** Separate database privileges and `BEFORE UPDATE OR DELETE` triggers prevent even a compromised application runtime from altering or deleting historical audit entries.

### 2.3 System and Data-Flow Diagram (DFD)

```mermaid
flowchart LR
    subgraph ClientZone["Untrusted Zone: Client Browser"]
        U_Anon["Unauthenticated User"]
        U_Auth["Authenticated Users<br/>(Student, Lecturer, Registrar,<br/>Auditor, System Admin)"]
    end

    subgraph AppZone["Trusted Zone: Web Application Server (Next.js 16 + TypeScript)"]
        direction TB
        MW_Sec["HTTP Security & Validation Layer<br/>(CSP Headers, CSRF Verify, Zod Validator)"]
        AuthSvc["Authentication & Session Service<br/>(Argon2id Verify, Session Lookup)"]
        AuthzPEP["Server-Side Policy Enforcement Point<br/>(Default-Deny RBAC + Record Scope)"]
        
        subgraph Handlers["Domain Services"]
            Svc_Acad["Academic Service<br/>(Profiles, Courses, Enrollments, Grades)"]
            Svc_Admin["Admin Service<br/>(Users & Role Assignments)"]
            Svc_AuditRead["Audit & Policy Reader<br/>(Read-Only Auditor View)"]
        end
        
        AuditWriter["Audit Logger<br/>(Redacts Secrets, Appends Events)"]
        ViewEngine["Output-Encoded View Engine<br/>(React JSX + Escaped HTML / JSON)"]
    end

    subgraph DBZone["Restricted Zone: PostgreSQL Database (Least-Privilege Role: urs_app)"]
        direction TB
        DS_Auth[("D1: users, roles,<br/>user_roles, sessions")]
        DS_Acad[("D2: student_profiles, courses,<br/>course_lecturers, enrollments, grades")]
        subgraph AppendOnlyZone["TB5: Append-Only Boundary (INSERT/SELECT Only + Immutability Trigger)"]
            DS_Audit[("D3: audit_logs")]
        end
    end

    U_Anon -->|"TB1: Login Credentials (HTTPS)"| MW_Sec
    U_Auth -->|"TB1: Requests + HttpOnly Session Cookie"| MW_Sec
    MW_Sec -->|"TB2: Validated Request"| AuthSvc
    AuthSvc <-->|"TB4: Parameterized Lookup / Session CRUD"| DS_Auth
    AuthSvc -->|"Authenticated Principal + Active Roles"| AuthzPEP
    AuthzPEP -->|"TB3: Authorized Academic Op"| Svc_Acad
    AuthzPEP -->|"TB3: Authorized Admin Op"| Svc_Admin
    AuthzPEP -->|"TB3: Authorized Read-Only Audit Op"| Svc_AuditRead
    AuthzPEP -->|"Rejected Access Event"| AuditWriter
    AuthSvc -->|"Login/Logout/Fail Event"| AuditWriter
    Svc_Acad -->|"Grade Create/Update Event"| AuditWriter
    Svc_Admin -->|"User/Role Change Event"| AuditWriter
    Svc_Acad <-->|"TB4: Parameterized SQL ($1..$n)"| DS_Acad
    Svc_Admin <-->|"TB4: Parameterized SQL ($1..$n)"| DS_Auth
    Svc_AuditRead -->|"TB4: SELECT Only"| DS_Audit
    Svc_AuditRead -->|"TB4: SELECT Only"| DS_Auth
    AuditWriter -->|"TB5: INSERT Only"| DS_Audit
    Svc_Acad --> ViewEngine
    Svc_Admin --> ViewEngine
    Svc_AuditRead --> ViewEngine
    ViewEngine -->|"TB1: Encoded HTML / Generic Errors"| U_Auth
```

### 2.4 Threat-Model Table

The threat model evaluates **10 concrete threats** (covering all 8 mandatory assignment categories plus session replay and CSRF/SoD abuse) categorized using **STRIDE**:

| ID | Threat & Aspect | STRIDE | Target Asset / Boundary | Attack Scenario | Possible Impact | Severity | Security Control |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TH-01** | **Account Compromise** (Weak passwords, user enumeration, disabled account login) | Spoofing | A1 / TB1, TB2 | Attacker guesses or cracks leaked passwords, probes login errors to enumerate valid usernames, or logs into a deactivated employee/student account. | Unauthorized access under a legitimate identity; exposure or alteration of records. | **High** | Hash all passwords with **Argon2id** (unique random salt); return uniform generic login failure message; verify `is_active = TRUE` on login and every authenticated request; log all failed logins. |
| **TH-02** | **Privilege Escalation** (Vertical / Role Tampering) | Elevation of Privilege | A2, A4 / TB1, TB3 | A Student, Registrar, Auditor, or System Admin submits direct POST/PUT requests to grade-modification or role-assignment endpoints (bypassing hidden UI buttons), or tampers with client-side role fields. | Unauthorized grade changes, creation of rogue admin accounts, violation of Separation of Duties. | **Critical** | Server-side **default-deny RBAC middleware** resolving roles solely from the DB for the authenticated session user; never trust client-supplied roles; reject unauthorized requests with `403 Forbidden` without mutating state and log the event. |
| **TH-03** | **Insecure Direct Object References (IDOR)** (Horizontal Privilege Escalation) | Information Disclosure / Tampering | A2, A3 / TB1, TB3 | A Student changes `/students/101/grades` to `/students/102/grades`, or a Lecturer submits `PUT /grades/55` targeting a student in a course not assigned to that lecturer. | Leakage of other students' grades/PII; unauthorized grade modification outside assigned courses. | **Critical** | Enforce **record-level authorization** on the server: bind student queries to `student_profiles.user_id = session.user_id` and lecturer queries to `EXISTS (SELECT 1 FROM course_lecturers WHERE course_id = target.course_id AND lecturer_user_id = session.user_id)`; reject and log violations. |
| **TH-04** | **SQL Injection (SQLi)** | Tampering / Info Disclosure / EoP | A1–A5 / TB1, TB4 | Attacker injects payloads like `' OR '1'='1' --` or `'; UPDATE grades SET score=10; --` into login fields, search bars, or ID parameters. | Authentication bypass, full database exfiltration, unauthorized grade modification, or schema destruction. | **Critical** | Use **100% parameterized SQL queries (`$1, $2`)** via `pg` driver with zero string concatenation; enforce strict server-side input validation (Zod schemas); connect with least-privilege DB role `urs_app` (no DDL/superuser rights). |
| **TH-05** | **Cross-Site Scripting (XSS)** (Stored & Reflected) | Tampering / Spoofing | A1, A3 / TB1 | A Student stores `<script>fetch(...)</script>` in their contact address or bio, or an attacker crafts a malicious search query; when a Registrar or Lecturer views the profile, the script executes in their browser. | Session hijacking (if cookies readable), unauthorized actions executed as Registrar/Lecturer, defacement. | **High** | Enforce context-aware **output encoding** (React JSX auto-escaping + server-side `escapeHtml()` on HTML card views, zero `dangerouslySetInnerHTML`); validate inputs server-side; set strict `Content-Security-Policy` (`script-src 'self'`), `X-Content-Type-Options: nosniff`, and `HttpOnly` session cookies. |
| **TH-06** | **Unauthorized Grade Modification** (Insider Abuse / Role Overreach) | Tampering | A2 / TB3 | A Registrar (who has read access to grades), System Admin, Auditor, Student, or unassigned Lecturer attempts to insert or update a grade record. | Academic fraud, corrupted GPA/transcripts, institutional reputation damage. | **Critical** | Separate duties strictly: only `Lecturer` role assigned to the specific `course_id` (and not the graded student themselves) may insert/update `grades`; Registrars, Admins, Auditors, and Students are explicitly denied write access; all allowed and rejected grade attempts are audit-logged. |
| **TH-07** | **Audit-Log Tampering** | Repudiation / Tampering | A5 / TB4, TB5 | A malicious insider or compromised app attempts to `DELETE` or `UPDATE` rows in `audit_logs` to erase traces of unauthorized grade edits or rogue role grants. | Loss of forensic integrity and non-repudiation; inability to detect breaches during audits. | **High** | Enforce **append-only audit logs at the database layer**: grant `urs_app` only `SELECT, INSERT` on `audit_logs` (explicitly `REVOKE UPDATE, DELETE, TRUNCATE`) AND attach a PostgreSQL `BEFORE UPDATE OR DELETE` trigger raising an exception. |
| **TH-08** | **Leakage of Credentials or Sensitive Records** | Information Disclosure | A1, A3, A6 / TB1, TB4 | Secrets or DB passwords are committed to Git; verbose error pages dump SQL queries/stack traces; passwords or session tokens are written to audit/application logs. | Direct DB compromise, exposure of internal architecture/SQL schema, credential harvesting from logs. | **High** | Store all secrets in `.env` excluded via `.gitignore` (commit only `.env.example`); configure centralized error handler returning generic user-safe messages (no stack traces, SQL, or DB config); enforce log redaction rules prohibiting passwords, tokens, and credentials in `audit_logs`. |
| **TH-09** | **Session Replay / Fixation After Logout** | Spoofing | A1 / TB2 | An attacker captures a session cookie from a shared lab computer and replays it after the user clicks Logout, or forces a known session ID before login. | Continued unauthorized access after user believes they are signed out. | **High** | Store sessions server-side in PostgreSQL `sessions` table with cryptographically random 256-bit tokens; **delete session record immediately on logout**; regenerate session ID on login; enforce `HttpOnly`, `SameSite=Lax`, and idle/absolute expiration. |
| **TH-10** | **Cross-Site Request Forgery (CSRF)** | Tampering / EoP | A2, A4 / TB1, TB3 | A malicious external website triggers a hidden state-changing POST form to the URS while a Lecturer or System Admin is logged in, silently changing a grade or assigning a role. | Unauthorized state modification executed under victim's active session. | **Medium-High** | Implement server-verified **CSRF synchronizer tokens** on all state-changing forms (`POST`/`PUT`/`PATCH`/`DELETE`) combined with `SameSite=Lax` cookies. |

### 2.5 Mapping to Mandatory Security Rules

- **Authentication (Sec 3.1):** Addressed by TH-01, TH-08, TH-09 (Argon2id hashing, generic login errors, server-side logout invalidation, disabled account rejection).
- **Authorization (Sec 3.2):** Addressed by TH-02, TH-03, TH-06, TH-10 (server-side RBAC + record-level ownership/course scoping, default-deny, non-mutating 403 rejections).
- **Database & Software Security (Sec 3.3):** Addressed by TH-04, TH-05, TH-07, TH-08 (parameterized SQL, server-side validation, safe output encoding, append-only audit logs, least-privilege DB user, no committed secrets, generic error pages).

---

## 3. Access-Control Policy (Task 2)

### 3.1 Complete Access-Control Matrix (ACM)

**Legend:** `Allow` = Permitted unconditionally for role; `Allow (Scoped)` = Permitted only when stated condition is verified server-side; `Deny` = Explicitly prohibited (returns `403 Forbidden`, no data change); `N/A (Deny)` = Resource/operation not applicable to role and denied under default-deny.

| Resource | Operation | Student | Lecturer | Registrar | Security Auditor | System Administrator | Scope Condition / Explicit Prohibition |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **User Accounts** | View own account metadata | Allow | Allow | Allow | Allow | Allow | `target.user_id == actor.id` (never exposes password hash) |
| **User Accounts** | List / view all user accounts | Deny | Deny | Deny | Allow (Read-only) | Allow | Auditor may view for access-control review; password hashes excluded |
| **User Accounts** | Create user account | Deny | Deny | Deny | Deny | Allow | Logged as `USER_CREATED`; password hashed before insert |
| **User Accounts** | Enable / disable user account | Deny | Deny | Deny | Deny | Allow | Logged as `USER_DISABLED`/`USER_ENABLED`; disabling revokes active sessions; Admin cannot disable self |
| **RBAC Config & Roles** | View roles & role assignments | Deny | Deny | Deny | Allow | Allow | Read-only inspection of access-control configuration |
| **RBAC Config & Roles** | Assign / remove user roles | Deny | Deny | Deny | Deny | Allow | Logged as `ROLE_ASSIGNED`/`ROLE_REMOVED`; subject to Role Conflict checks (Sec 3.2.4) |
| **Student Profiles** | View own profile | Allow | N/A (Deny) | N/A (Deny) | N/A (Deny) | N/A (Deny) | `profile.user_id == actor.id` |
| **Student Profiles** | Update own contact info (email, phone, address) | Allow | N/A (Deny) | N/A (Deny) | N/A (Deny) | N/A (Deny) | `profile.user_id == actor.id`; restricted allow-list of contact fields only (cannot alter student code, name, or major) |
| **Student Profiles** | View another student's profile | Deny | Allow (Assigned course only) | Allow | Deny | Deny | Lecturer: only students enrolled in a course where `actor.id` is assigned lecturer; Admin denied unless holding another authorized role |
| **Student Profiles** | Create / update student academic record | Deny | Deny | Allow | Deny | Deny | Registrar manages student records; Auditor & Admin explicitly prohibited |
| **Courses** | View course list & own assigned courses | Allow (Enrolled/Catalog) | Allow (Assigned) | Allow | Allow (Read-only) | Deny | Admin has no automatic access to academic catalog/records |
| **Courses** | Assign lecturer to course | Deny | Deny | Allow | Deny | Deny | Registrar manages academic course/enrollment administration |
| **Enrollments** | View own enrollments | Allow | N/A (Deny) | N/A (Deny) | N/A (Deny) | N/A (Deny) | `enrollment.student_user_id == actor.id` |
| **Enrollments** | View enrolled roster for a course | Deny | Allow (Assigned course only) | Allow | Deny | Deny | Lecturer: `course_id IN actor.assigned_courses` |
| **Enrollments** | Create / update / drop enrollment | Deny | Deny | Allow | Deny | Deny | Only Registrar manages enrollment; Students, Lecturers, Auditors, Admins explicitly denied |
| **Grades** | View own grade | Allow | N/A (Deny) | N/A (Deny) | N/A (Deny) | N/A (Deny) | `enrollment.student_user_id == actor.id` |
| **Grades** | View another student's grade | Deny | Allow (Assigned course only) | Allow | Deny | Deny | Lecturer: `grade.course_id IN actor.assigned_courses`; Admin explicitly denied unless separately holding Lecturer/Registrar |
| **Grades** | Create / modify grade | Deny | Allow (Assigned course only) | **Deny** | **Deny** | **Deny** | Lecturer: `course_id IN actor.assigned_courses` **AND** `grade.student_user_id != actor.id` (no self-grading). Registrar, Auditor, Student, Admin explicitly prohibited; all attempts logged |
| **Grades** | Delete grade | Deny | Deny | Deny | Deny | Deny | Explicitly prohibited for all roles to preserve academic history |
| **Security Audit Logs** | Read audit logs | Deny | Deny | Deny | Allow | Deny | Only Security Auditor may read audit logs (Admin separated from audit review) |
| **Security Audit Logs** | Append audit entry | System Only | System Only | System Only | System Only | System Only | Performed internally by server-side Audit Logger; no public write endpoint |
| **Security Audit Logs** | Modify or delete audit logs | **Deny** | **Deny** | **Deny** | **Deny** | **Deny** | Explicitly prohibited for ALL roles and enforced by DB privileges + trigger |

### 3.2 Access-Control Policy Explanation *(Concise ≤ 2-Page Specification)*

#### 1. Default-Deny Policy
Every HTTP route and service operation in the URS operates under a strict **fail-closed (default-deny)** model. Unauthenticated requests are denied (`401 Unauthorized`) except for explicit public routes (`/login`, static CSS). Authenticated requests pass through a centralized server-side **Policy Enforcement Point (PEP)** that checks an explicit permission matrix. If no explicit `Allow` rule matches the actor's active roles and record-level predicates—or if an error occurs while evaluating permissions—access is immediately rejected with `403 Forbidden`, zero database mutations occur, and sensitive rejections are written to `audit_logs`. Hiding buttons or menus in the UI is solely for usability and is never relied upon for access control.

#### 2. Least Privilege
Each role receives only the minimum permissions necessary to perform its university function—nothing more:
- **Application layer:** Students can update only three whitelisted contact fields (`email`, `phone`, `address`), never their name, student ID, enrollment, or grades. Security Auditors have strictly read-only permissions on `audit_logs` and RBAC configuration. System Administrators manage accounts and roles without inheriting read or write access to academic tables (`student_profiles`, `enrollments`, `grades`).
- **Database layer:** The application runtime connects using a dedicated PostgreSQL role (`urs_app`) granted only the minimum table-level DML privileges required (`SELECT, INSERT, UPDATE` on operational tables, `SELECT, INSERT` on `audit_logs`), with zero `DDL` (`ALTER`, `DROP`), superuser, or audit-log modification rights.

#### 3. Separation of Duties (SoD)
Critical workflows are partitioned across distinct roles so no single actor can both execute and conceal fraudulent actions:
- **Enrollment vs. Grading:** **Registrars** manage student records and course enrollments and may *view* grades for transcript verification, but are strictly blocked from *creating or modifying* grades. Conversely, **Lecturers** enter grades for assigned courses but cannot create fake student profiles or enroll students.
- **Administration vs. Academic Operations:** **System Administrators** provision accounts and assign roles but cannot inspect or alter grades unless separately granted an academic role (an action that is itself audit-logged).
- **Execution vs. Auditing:** **Security Auditors** review logs and RBAC policies independently and cannot modify academic data or user accounts; conversely, **System Administrators** cannot modify or delete `audit_logs` (and by default cannot even read/tamper with audit trails through the app without an Auditor role).

#### 4. Role Conflicts
Because users may legitimately hold multiple roles (for example, a graduate student who teaches an introductory lab, or a faculty member who also serves as an IT administrator), the policy defines **Static** and **Dynamic** Separation-of-Duties conflict rules:

| Role Combination | Conflict Type | Policy Enforcement |
| :--- | :--- | :--- |
| **System Administrator + Security Auditor** | **Static SoD (Prohibited)** | Blocked at role-assignment time (`409 Conflict`). Prevents an administrator from granting themselves privileges and concealing/self-auditing the trail. |
| **Registrar + Lecturer** | **Static SoD (Restricted / Warning)** | Prohibited by default so one user cannot enroll arbitrary students and then assign them grades without dual oversight. |
| **Student + Lecturer** | **Dynamic SoD (Context-Scoped)** | Permitted (e.g., PhD student teaching an undergrad course), **but dynamically restricted**: a user cannot be assigned as lecturer for a course in which they are enrolled, and the grading PEP enforces `target_student.user_id != actor.user_id` to strictly block self-grading. |
| **System Administrator + Lecturer** | **Permitted (Audited & Scoped)** | Allowed only via explicit dual role assignment (logged in `audit_logs`). Academic access remains strictly limited to the Lecturer's assigned courses—never global academic access. |

#### 5. How Multiple Roles Are Handled
A user's active roles are loaded from the `user_roles` join table on every authenticated request (ensuring immediate effect when roles are revoked). Authorization follows a **Deny-Override Union** evaluation model:
1. **Verify Active Account:** Confirm `users.is_active = TRUE`.
2. **Collect Role Permissions:** Compute the union of permitted operations across all roles held by the user.
3. **Evaluate Dynamic Conflict Guards (Explicit Deny Override):** Before granting access, check explicit prohibitions (e.g., `grade.student_user_id == actor.user_id` immediately denies `grade:write` even if the actor holds `Lecturer`).
4. **Apply Scoped Predicates:** If a permission is granted via a scoped role (e.g., `System Administrator + Lecturer` requesting `grade:write`), the user must still satisfy the Lecturer's `assigned_course` predicate. Holding `System Administrator` never widens another role's scope.

#### 6. How Object Ownership and Course Assignment Are Checked
Record-level authorization is enforced exclusively on the server using the authenticated session's `actor.userId` (never from client-supplied `userId` or `role` parameters):
- **Object Ownership (Student Records & Grades):** For `GET /students/:studentId/grades` or `PATCH /students/:studentId/contact`, the server fetches `student_profiles.user_id` for `:studentId` and asserts `profile.user_id === req.session.userId`. For list views (`/my/grades`), the SQL query directly filters `WHERE sp.user_id = $1` with `$1 = req.session.userId`. Any mismatch triggers `403 Forbidden` and logs `ACCESS_DENIED_RECORD`.
- **Course Assignment (Lecturer Roster & Grading):** Before viewing a roster or creating/updating a grade for `enrollment_id`, the server resolves the enrollment's `course_id` and `student_user_id` from the database, then verifies:
  ```sql
  SELECT 1 FROM course_lecturers
  WHERE course_id = $1 AND lecturer_user_id = $2
  ```
  If no row exists—or if `enrollment.student_user_id === req.session.userId`—the operation is aborted with `403 Forbidden`, no database write occurs, and `GRADE_MODIFY_REJECTED` is appended to `audit_logs`.

---

## 4. Security Architecture

The URS follows a **Defense-in-Depth** layered architecture so that a failure at one boundary does not compromise the underlying data:

```mermaid
flowchart TB
    L1["Layer 1: Transport & Browser Security<br/>HTTP Security Headers (CSP, X-Frame-Options, nosniff), HttpOnly/SameSite Cookies, CSRF Token"]
    L2["Layer 2: Input Validation & Sanitization<br/>Strict Server-Side Zod Schemas (Types, Ranges, Allow-Lists)"]
    L3["Layer 3: Authentication & Session Management<br/>Argon2id Verification, Active-Account Check, Server-Side DB Sessions"]
    L4["Layer 4: Server-Side Authorization (PEP)<br/>Default-Deny RBAC + Record-Level Ownership & Course Assignment Checks"]
    L5["Layer 5: Parameterized Data Access & Audit Logging<br/>100% Bound Parameters ($1..$n), Automatic Security Event Logging w/ Redaction"]
    L6["Layer 6: Database Hardening (PostgreSQL)<br/>Least-Privilege Role (urs_app), Check Constraints, Append-Only Audit Table + Trigger"]

    L1 --> L2 --> L3 --> L4 --> L5 --> L6
```

**Core Architectural Principles:**
- **Single Policy Enforcement Point (PEP):** All authorization decisions pass through a centralized policy module (`authorize(actor, action, resourceContext)`) rather than ad-hoc `if` checks scattered in views or controllers.
- **Zero Trust in Client Input:** User IDs, role lists, course IDs, and grade values submitted by the browser are treated as untrusted claims and validated against database state.
- **Safe Failure:** Unhandled exceptions are intercepted by a global error handler that logs technical details internally (redacted) while returning a sanitized, generic HTTP error response to the client.

---

## 5. Implementation Explanation (Task 3)

The application is implemented in **Next.js 16 (App Router) + TypeScript + Ant Design (`SWT` UI Toolkit) + PostgreSQL 17**, using a unified server-side Web `Request`/`Response` API dispatcher (`source/src/server/router.ts`) and raw parameterized `pg` SQL queries for zero ORM opacity and direct auditability.

| Security Control | Implemented Mechanism |
| :--- | :--- |
| **Authentication** | `POST /api/auth/login` (`source/src/server/auth.ts`) validates credentials against `users`, performs dummy-hash verification for unknown accounts to prevent timing enumeration, enforces `is_active = TRUE`, and returns the uniform message `"Invalid username or password."` on any failure. |
| **Password Hashing** | **Argon2id** (`argon2` package: `memoryCost: 19456` KiB, `timeCost: 2`, `parallelism: 1`, 16-byte CSPRNG salt), backed by a DB `CHECK (password_hash LIKE '$argon2id$%')` constraint. |
| **Secure Session Handling** | 32-byte (256-bit) CSPRNG opaque token stored only as a SHA-256 hex digest in PostgreSQL `sessions`. Cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in prod. `POST /api/auth/logout` deletes the session row immediately (`T04`), and disabling a user purges all live sessions (`T23`). |
| **CSRF Protection** | Every session has a unique 256-bit `csrf_token`; all state-changing methods (`POST`, `PUT`, `PATCH`, `DELETE`) verify `X-CSRF-Token` via `crypto.timingSafeEqual`. |
| **Role Assignment** | Stored in normalized `roles` and `user_roles` tables; managed via `/api/admin/users/:id/roles` with static Separation-of-Duties conflict checks (`source/src/server/policy.ts`). |
| **Server-Side Authorization** | `authenticateRequest()` resolves session, active status, live roles, and course assignments from PostgreSQL on every request before evaluating default-deny RBAC rules. |
| **Record-Level Authorization** | Server verifies `student_profiles.user_id === actor.userId` for student operations, `course_lecturers` membership for lecturer operations, and `enrollment.studentUserId !== actor.userId` to prevent self-grading. |
| **Parameterized DB Access** | Every query uses `dbQuery(sql, [param1, ...])` (`source/src/server/db.ts`) with `$1..$n` bound parameters and zero string interpolation. |
| **Input Validation** | Strict server-side `zod` schemas (`source/src/server/validators.ts`) enforce types, string patterns, allow-lists, and numeric grade bounds (`0.00–10.00`). |
| **Output Encoding** | React JSX auto-escapes all portal values, `escapeHtml()` encodes HTML student cards (`/api/students/:id/card`), and `Content-Security-Policy` + `nosniff` + `X-Frame-Options: DENY` headers are set on every response. |
| **Error Handling** | Centralized try/catch in `router.ts` suppresses stack traces, SQL queries, passwords, and DB connection strings from HTTP responses (`T26`). |

### 5.1 Security Audit Logging Specification

Every required security event is atomically recorded to the append-only `audit_logs` table with the **six mandatory fields**:

| Field | Column Name | Description |
| :--- | :--- | :--- |
| **Timestamp** | `created_at` | UTC `TIMESTAMPTZ` defaulted by PostgreSQL (`NOW()`) so application clocks cannot easily forge timestamps. |
| **Acting User** | `actor_user_id`, `actor_username` | Authenticated user's ID and username (or attempted username for failed login; `NULL` ID if unknown). |
| **Event Type** | `event_type` | Standardized enum string (see 8 mandatory events below). |
| **Target Resource** | `target_resource` | Resource identifier (e.g., `grade:enrollment:12`, `student_profile:5`, `user:8`, `auth:session`). |
| **Result** | `result` | `SUCCESS` or `DENIED` / `FAILURE`. |
| **Details** | `details` | Structured non-sensitive JSONB metadata (e.g., `course_code`, `old_score`, `new_score`, `assigned_role`, `reason`, `ip_address`). |

**Mandatory Logged Events (8/8 Covered):**
1. `LOGIN_SUCCESS` — Successful authentication.
2. `LOGIN_FAILED` — Failed login (wrong password, unknown user, or disabled account; never logs submitted password).
3. `LOGOUT` — Explicit session termination.
4. `USER_CREATED` / `USER_DISABLED` / `USER_ENABLED` — Account lifecycle changes by System Administrator.
5. `ROLE_ASSIGNED` / `ROLE_REMOVED` — Role modifications by System Administrator.
6. `GRADE_UPSERT_SUCCESS` — Authorized grade creation or update by assigned Lecturer.
7. `GRADE_MODIFY_REJECTED` — Rejected grade creation/modification attempt (Student, Registrar, Auditor, Admin, or unassigned Lecturer).
8. `RECORD_ACCESS_REJECTED` — Rejected attempt to access or modify another user's record (IDOR or unauthorized role access).

**Secret Redaction Rule:** Passwords, password hashes, session tokens, cookies, CSRF tokens, and database credentials are **strictly forbidden** in `details` and verified by automated tests.

---

## 6. Database-Security Controls

### 6.1 Normalized Schema & Integrity Constraints (`database/schema.sql`)

- **`users`**: `id`, `username` (UNIQUE), `password_hash` (Argon2id string, NOT NULL), `full_name`, `is_active` (BOOLEAN DEFAULT TRUE), `created_at`, `updated_at`.
- **`roles`**: `id`, `name` (UNIQUE — `STUDENT`, `LECTURER`, `REGISTRAR`, `SECURITY_AUDITOR`, `SYSTEM_ADMIN`), `description`.
- **`user_roles`**: composite PK `(user_id, role_id)` with `FOREIGN KEY ... ON DELETE CASCADE`.
- **`sessions`**: `token_hash` (PK, SHA-256 of cookie token), `user_id` (FK), `csrf_token`, `expires_at`, `created_at`, `last_seen_at`.
- **`student_profiles`**: `id`, `user_id` (UNIQUE FK to `users`), `student_code` (UNIQUE), `major`, `email`, `phone`, `address`.
- **`courses`**: `id`, `course_code` (UNIQUE), `title`, `credits` (`CHECK (credits > 0)`), `term`.
- **`course_lecturers`**: composite PK `(course_id, lecturer_user_id)` linking Lecturers to assigned courses.
- **`enrollments`**: `id`, `student_id` (FK to `student_profiles`), `course_id` (FK to `courses`), `enrolled_at`, UNIQUE `(student_id, course_id)`.
- **`grades`**: `id`, `enrollment_id` (UNIQUE FK to `enrollments`), `midterm_score` (`CHECK (midterm_score BETWEEN 0 AND 10)`), `final_score` (`CHECK (final_score BETWEEN 0 AND 10)`), `total_score`, `letter_grade`, `updated_by` (FK to `users`), `updated_at`.
- **`audit_logs`**: `id` (`BIGSERIAL PK`), `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `actor_user_id` (`INTEGER NULL`), `actor_username` (`TEXT NOT NULL`), `event_type` (`TEXT NOT NULL`), `target_resource` (`TEXT NOT NULL`), `result` (`TEXT NOT NULL CHECK (result IN ('SUCCESS','FAILURE','DENIED'))`), `details` (`JSONB NOT NULL DEFAULT '{}'::jsonb`).

### 6.2 Least-Privilege Database Account

The database separates administrative provisioning from runtime execution:
- **`postgres` / `urs_admin` (Provisioning only):** Runs `schema.sql` and `seed-data.sql` during deployment. Credentials are never placed in the runtime app configuration.
- **`urs_app` (Application runtime account):** Granted strictly minimal privileges:
  ```sql
  REVOKE ALL ON SCHEMA public FROM PUBLIC;
  GRANT USAGE ON SCHEMA public TO urs_app;

  -- Operational tables (no TRUNCATE, no REFERENCES/DDL)
  GRANT SELECT, INSERT, UPDATE ON users, student_profiles, courses, enrollments, grades TO urs_app;
  GRANT SELECT ON roles TO urs_app;
  GRANT SELECT, INSERT, DELETE ON user_roles, course_lecturers, sessions TO urs_app;
  GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO urs_app;

  -- Append-only audit log enforcement
  GRANT SELECT, INSERT ON audit_logs TO urs_app;
  REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM urs_app;
  ```

### 6.3 Defense-in-Depth Append-Only Audit Trigger

Even if privileges were misconfigured in the future, a database-level trigger explicitly blocks any mutation or deletion of `audit_logs`:
```sql
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Security policy violation: audit_logs is append-only (% blocked)', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
```

### 6.4 Secret Management
- All runtime secrets (`DATABASE_URL`, `SESSION_SECRET`, PostgreSQL credentials) are loaded from environment variables via `.env`.
- `.env` is listed in `.gitignore` and never committed to Git; `.env.example` documents required keys with non-secret placeholder values.

---

## 7. Security Test Plan and Results (Task 4)

The automated test suite (`tests/security.test.ts`, executed via `npm test`) runs **26 repeatable security tests** against PostgreSQL 17 (`urs_app`): all **20 mandatory tests (`T01–T20`)** plus **6 original tests (`T21–T26`)** — **26 / 26 PASSED (`0` failed)**.

- **Category Coverage:** Authentication (6 tests: `T01–T05, T23`), Authorization (14 tests: `T06–T17, T21–T22`), Injection & Input Validation (4 tests: `T18–T19, T25–T26`), Audit Logging & Integrity (4 tests: `T10, T16, T20, T24`).

### 7.1 Mandatory Tests (`T01–T20`)

| ID | Category | Preconditions | User / Role | Request or Action | Expected Result | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| **T01** | Auth | Active `student1` exists with Argon2id hash | Student (`student1`) | `POST /api/auth/login` with valid credentials | Login succeeds (`200`), `HttpOnly` cookie set, `LOGIN_SUCCESS` logged | HTTP `200`; `HttpOnly SameSite=Lax` cookie issued; `LOGIN_SUCCESS` logged | **PASS** | `evidence/test-results.json#T01` |
| **T02** | Auth | `student1` exists; `nonexistent_user_99` does not | Unauth | `POST /api/auth/login` with wrong password & unknown username | Both fail (`401`) with identical generic message | Both returned HTTP `401` `"Invalid username or password."` | **PASS** | `evidence/test-results.json#T02` |
| **T03** | Auth | `disabled_student` has `is_active=FALSE` | Disabled Student | `POST /api/auth/login` with valid password of disabled account | Login fails (`401`) with generic error; no session issued | HTTP `401` generic error; no cookie set; `LOGIN_FAILED` logged | **PASS** | `evidence/test-results.json#T03` |
| **T04** | Auth | `student1` logged in, cookie captured, then logged out | Student (`student1`) | `POST /api/auth/logout`, then replay cookie on `GET /api/my/grades` | Session row deleted; replayed request rejected (`401`) | Logout `200` deleted DB session; replayed cookie rejected (`401`) | **PASS** | `evidence/test-results.json#T04` |
| **T05** | Auth / DB | 10 seeded users stored in `users` table | DB Inspector | `SELECT username, password_hash FROM users` | Zero plaintext passwords; all salted `$argon2id$` hashes | Verified 10/10 rows match `$argon2id$v=19$m=19456,t=2,p=1$...` with unique salts | **PASS** | `evidence/04-hashed-password-records.png` |
| **T06** | AuthZ | `student1` (#1) enrolled in `CS101` with grade | Student (`student1`) | `GET /api/students/1/grades` | Allowed (`200`), returns `student1`'s `CS101` grade | HTTP `200`; returned `CS101` grade (`8.00/8.50 -> B+`) | **PASS** | `evidence/test-results.json#T06` |
| **T07** | AuthZ (IDOR) | `student1` (#1) targets `student2` (#2) | Student (`student1`) | `GET /api/students/2/grades` & `PATCH /api/students/2/contact` | Rejected (`403`), `student2` untouched, `RECORD_ACCESS_REJECTED` logged | Both rejected (`403`); `student2` email unchanged in DB | **PASS** | `evidence/03-rejected-unauthorized-operations.png` |
| **T08** | AuthZ | `student1` enrolled in `CS101` (#1) | Student (`student1`) | `POST /api/courses/1/grades` modifying own grade to `10.0` | Rejected (`403`), grade unchanged, `GRADE_MODIFY_REJECTED` logged | HTTP `403`; DB score remained `8.00/8.50`; rejection logged | **PASS** | `evidence/test-results.json#T08` |
| **T09** | AuthZ | `lecturer1` assigned to `CS101` (#1) | Lecturer (`lecturer1`) | `GET /api/courses/1/roster` | Allowed (`200`), returns students enrolled in `CS101` | HTTP `200`; returned 3 enrolled students in `CS101` | **PASS** | `evidence/02-authorized-operation.png` |
| **T10** | AuthZ / Audit | `lecturer1` assigned to `CS101`; `student1` enrolled | Lecturer (`lecturer1`) | `POST /api/courses/1/grades` updating enrollment #1 to `9.0/9.5` | Allowed (`200`), grade updated, `GRADE_UPSERT_SUCCESS` logged | HTTP `200`; updated to `9.00/9.50 (A)`; `GRADE_UPSERT_SUCCESS` logged | **PASS** | `evidence/02-authorized-operation.png` |
| **T11** | AuthZ | `lecturer1` NOT assigned to `CS202` (#2) | Lecturer (`lecturer1`) | `POST /api/courses/2/grades` modifying `CS202` enrollment #3 | Rejected (`403`), `CS202` grade unchanged, `GRADE_MODIFY_REJECTED` logged | HTTP `403`; `CS202` remained `9.00/9.00`; rejection logged | **PASS** | `evidence/03-rejected-unauthorized-operations.png` |
| **T12** | AuthZ | `registrar1` logged in; `student1` not in `CS303` (#3) | Registrar (`registrar1`) | `POST /api/enrollments` (`studentId: 1, courseId: 3`) | Allowed (`201`), enrollment created in DB | HTTP `201 Created`; enrollment #5 persisted | **PASS** | `evidence/test-results.json#T12` |
| **T13** | AuthZ | `registrar1` views grades (`200`) then attempts edit | Registrar (`registrar1`) | `POST /api/grades` attempting to alter enrollment #2 | Rejected (`403`), grade unchanged, `GRADE_MODIFY_REJECTED` logged | Read `200`; write rejected `403`; DB score remained `7.50` | **PASS** | `evidence/test-results.json#T13` |
| **T14** | AuthZ / Audit | `auditor1` logged in; audit entries exist | Security Auditor | `GET /api/audit/logs` and `GET /api/audit/rbac-config` | Allowed (`200`), returns audit entries and RBAC matrix | HTTP `200`; returned 23 audit rows & 5 role definitions | **PASS** | `evidence/05-audit-log-entries.png` |
| **T15** | AuthZ | `auditor1` holds read-only `SECURITY_AUDITOR` | Security Auditor | `PUT /api/students/1` attempting to modify student record | Rejected (`403`), record unchanged, `RECORD_ACCESS_REJECTED` logged | HTTP `403`; `student1` name remained `'Nguyen Minh An'` | **PASS** | `evidence/test-results.json#T15` |
| **T16** | AuthZ / Audit | `admin1` logged in; user #2 exists | System Admin (`admin1`) | `POST /api/admin/users/2/roles` (`{ role: 'LECTURER' }`) | Allowed (`200`), role added, `ROLE_ASSIGNED` logged | HTTP `200`; role added & `ROLE_ASSIGNED` logged in `audit_logs` | **PASS** | `evidence/01-created-users-and-roles.png` |
| **T17** | AuthZ | `admin1` holds only `SYSTEM_ADMIN` | System Admin (`admin1`) | `GET /api/grades`, `/api/courses/1/grades`, `/api/students/1/grades` | Rejected (`403`), zero grades disclosed, logged | All 3 endpoints rejected `SYSTEM_ADMIN` with HTTP `403` | **PASS** | `evidence/03-rejected-unauthorized-operations.png` |
| **T18** | Injection | Parameterized SQL (`$1..$n`) on login & search | Unauth & Registrar | `' OR '1'='1' --` in login; `' UNION SELECT ... FROM users --` in search | No auth bypass/leakage, no SQL error exposed | Login `401`; UNION search `200` empty `[]`, zero DB errors | **PASS** | `evidence/test-results.json#T18` |
| **T19** | XSS | `student1` stores script payload in contact address | Student → Registrar | Store `<script>alert('XSS')</script>`, then `GET /api/students/1/card` | Stored literally; HTML output encoded (`&lt;script&gt;`); CSP present | Raw `<script>` absent; output encoded as `&lt;script&gt;...` + CSP | **PASS** | `evidence/test-results.json#T19` |
| **T20** | Audit Log | `student1` attempts `POST /api/admin/users/1/roles` | Student → Auditor | Inspect `GET /api/audit/logs?result=DENIED` after `403` rejection | Rejection entry present with all 6 mandatory fields | Verified entry #38 (`actor=student1`, `RECORD_ACCESS_REJECTED`, `DENIED`) | **PASS** | `evidence/05-audit-log-entries.png` |

### 7.2 Original Security Tests (`T21–T26`)

| ID | Category | Preconditions | User / Role | Request or Action | Expected Result | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| **T21** | AuthZ (Multi-Role) | `dual_admin_lec` holds `SYSTEM_ADMIN` + `LECTURER` (`CS101` only) | Admin + Lecturer | Modify grade in assigned `CS101` (#2) vs. unassigned `CS202` (#3) | `CS101` succeeds (`200`); `CS202` rejected (`403`) | `CS101` returned `200`; `CS202` rejected `403` | **PASS** | `evidence/test-results.json#T21` |
| **T22** | AuthZ (SoD Conflict) | `ta_student` (`STUDENT+LECTURER`) in `CS101`; `admin1` (`SYSTEM_ADMIN`) | TA & Admin | `ta_student` self-grades (#4); `admin1` assigns `SECURITY_AUDITOR` to `admin1` | Self-grade rejected (`403`); Admin+Auditor rejected (`409`) | Dynamic self-grade `403`; Static SoD conflict `409` | **PASS** | `evidence/test-results.json#T22` |
| **T23** | Auth / CSRF | `student2` has live session; `admin1` disables `student2` | Admin → Student | Omit CSRF on `PATCH`; then disable `student2` & reuse session cookie | Missing CSRF `403`; disabled user's live cookie immediately `401` | Missing CSRF `403`; live session revoked immediately (`401`) | **PASS** | `evidence/test-results.json#T23` |
| **T24** | DB / Audit Integrity | App DB pool connected as `urs_app`; 49 audit rows exist | Runtime DB Role (`urs_app`) | Execute `UPDATE audit_logs`, `DELETE FROM audit_logs`, `DROP TABLE audit_logs` | All 3 blocked by PostgreSQL privileges/triggers; rows intact | All 3 blocked by PostgreSQL; 49/49 audit rows preserved | **PASS** | `evidence/test-results.json#T24` |
| **T25** | Input Validation | `lecturer1` assigned to `CS101` | Lecturer (`lecturer1`) | Submit `midtermScore=15.5`, `finalScore=-1`, and `"ten"` | All rejected (`400 Bad Request`) by server Zod schema | All 3 rejected with HTTP `400`; DB grade unchanged | **PASS** | `evidence/test-results.json#T25` |
| **T26** | Info Disclosure / Logs | Malformed JSON + failed login with canary `CanarySecret#2026!` | Unauth / Auditor | Inspect error body & scan entire `audit_logs` table | Zero stack traces/SQL leaks; zero passwords/tokens in logs | Verified 0 stack/SQL leaks and 0 secrets/hashes/tokens in `audit_logs` | **PASS** | `evidence/06-security-test-results.png` |

---

## 8. Security Analysis and Remaining Risks (Task 5)

A final security review identifies **five residual limitations** remaining outside the baseline scope of this prototype:

| # | Limitation & Description | Likelihood | Impact | Risk Level | Recommended Improvement | Implemented? |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| **R1** | **Lack of Multi-Factor Authentication (MFA):** Authentication relies solely on username and password. If a Lecturer's or System Administrator's password is phished or reused from another breach, an attacker gains full access to that account's privileges. | Medium | High | **High** | Enforce TOTP-based MFA (RFC 6238) or WebAuthn/FIDO2 passkeys, mandatory for `SYSTEM_ADMIN`, `REGISTRAR`, `SECURITY_AUDITOR`, and `LECTURER` roles. | **No** (Planned for Phase 2) |
| **R2** | **No Distributed Account Lockout / Brute-Force Protection:** While Argon2id slows offline cracking, online password-spraying or credential-stuffing attacks against `/login` could continue indefinitely if no IP/account rate limiter and progressive backoff are enforced across instances. | Medium | Medium-High | **Medium-High** | Add Redis-backed rate limiting per IP and username (e.g., exponential backoff after 5 failed logins, temporary lockout with admin/email unlock, and audit alerts on brute-force spikes). | **Partial** (Basic per-IP rate limit planned; distributed lockout not implemented) |
| **R3** | **No Cryptographic Tamper-Evidence or Off-Host Audit Forwarding:** Database privileges and triggers block `urs_app` from altering `audit_logs`, but a compromised PostgreSQL superuser/DBA with host shell access could still drop the trigger and rewrite history. | Low | High | **Medium** | Add SHA-256 hash chaining (`prev_hash`, `entry_hash`) across sequential audit entries and stream logs in real time to an external Write-Once-Read-Many (WORM) SIEM server. | **No** (Recommended for production) |
| **R4** | **No Encryption at Rest & Automated Encrypted Backups:** Sensitive student PII and database backups are stored on disk without Transparent Data Encryption (TDE), column-level encryption, or KMS-managed key rotation. Physical disk theft or exposed backup dumps would disclose student PII. | Low | High | **Medium** | Enable filesystem/volume encryption (LUKS/BitLocker/AWS KMS), encrypt database dumps with asymmetric keys before off-site storage, and test backup restoration quarterly. | **No** (Infrastructure-level control) |
| **R5** | **No Self-Service Password Reset or Break-Glass Emergency Access:** Users cannot securely recover forgotten passwords without contacting a System Administrator, and there is no audited break-glass procedure if all System Admin accounts are locked out. | Medium | Medium | **Medium** | Implement time-limited, single-use cryptographically random reset tokens delivered out-of-band (email) and establish a dual-custody break-glass admin procedure with mandatory post-incident audit review. | **No** (Planned for production) |

> *Note on CSRF Protection:* Synchronizer-token CSRF protection (`X-CSRF-Token` verified via `crypto.timingSafeEqual`) combined with `SameSite=Lax` cookies **was implemented and verified** in `T23` to mitigate TH-10.

---

## 9. Conclusion

This report established the security foundation for the **University Records System** by combining structured threat modeling (10 threats across 5 trust boundaries), a formal default-deny RBAC and record-level access-control matrix with Separation of Duties, defense-in-depth application controls, least-privilege PostgreSQL hardening with immutable append-only audit logging, and a 26-case security verification plan (`T01–T26`). Implementing and executing this design ensures that unauthorized access, privilege escalation, IDOR, injection, XSS, and audit tampering are systematically prevented and verifiably detected, while remaining enterprise risks (MFA, distributed lockout, external WORM logging, encryption at rest, and recovery workflows) are clearly prioritized for production hardening.

---

## 10. References

1. **NIST SP 800-63B**, *Digital Identity Guidelines: Authentication and Lifecycle Management*, National Institute of Standards and Technology.
2. **NIST INCITS 359-2012**, *Information Technology — Role Based Access Control (RBAC)*.
3. **OWASP Foundation**, *OWASP Top 10:2021 — Web Application Security Risks* (A01 Broken Access Control, A03 Injection, A07 Identification and Authentication Failures, A09 Security Logging and Monitoring Failures).
4. **OWASP Foundation**, *OWASP Application Security Verification Standard (ASVS) 4.0.3* and *Password Storage Cheat Sheet* (Argon2id parameters).
5. **PostgreSQL Global Development Group**, *PostgreSQL 16 Documentation — Database Roles, Privileges (`GRANT`/`REVOKE`), and Triggers*.
6. Dowd, M., McDonald, J., & Schuh, J., *The Art of Software Security Assessment: Identifying and Preventing Software Vulnerabilities*, Addison-Wesley.
7. Ton Duc Thang University, Faculty of Information Technology, *Introduction to Information Security — Lecture 6: Software Security* (2026).

---

## 11. Individual Contribution Summary

| Member | Student ID | Planned & Assigned Contributions |
| :--- | :--- | :--- |
| **Student A** | `523K0013` | Asset identification, trust boundaries, Data-Flow Diagram (DFD), 10-threat STRIDE threat model, Access-Control Matrix (ACM), SoD & multi-role conflict policy, Task 5 risk analysis, final report assembly. |
| **Student B** | `523K0049` | Web application implementation (Next.js 16 + TypeScript + SWT Ant Design UI), Argon2id authentication, DB-backed sessions & logout invalidation, CSRF protection, server-side RBAC + record-level PEP, Zod validation, XSS output encoding, portal views. |
| **Student C** | `523C0004` | PostgreSQL schema (`schema.sql`), realistic seed data (`seed-data.sql`), least-privilege DB role (`urs_app`) & append-only audit trigger, audit logging service, automated 26-test suite (`T01–T26`), evidence capture & verification. |
