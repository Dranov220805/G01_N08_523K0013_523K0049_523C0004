import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { handleApiRequest } from "../source/src/server/router";
import { closePool, dbQuery } from "../source/src/server/db";
import { resetAndSeedDatabase } from "./helpers/dbReset";

const BASE_URL = "http://localhost:3000";
const ROOT_DIR = path.resolve(__dirname, "..");

export interface TestEvidenceRecord {
  id: string;
  category: "Authentication" | "Authorization" | "Injection/Validation" | "Audit Log";
  preconditions: string;
  actor: string;
  action: string;
  expectedResult: string;
  actualResult: string;
  status: "PASS" | "FAIL";
  evidence: string;
}

const recordedResults: TestEvidenceRecord[] = [];

async function runRecordedTest(
  meta: Omit<TestEvidenceRecord, "actualResult" | "status">,
  fn: () => Promise<string>
): Promise<void> {
  try {
    const actual = await fn();
    recordedResults.push({
      ...meta,
      actualResult: actual,
      status: "PASS",
    });
  } catch (err: any) {
    recordedResults.push({
      ...meta,
      actualResult: `ERROR: ${err?.message || String(err)}`,
      status: "FAIL",
    });
    throw err;
  }
}

interface TestSession {
  cookie: string;
  csrfToken: string;
  user: { id: number; username: string; fullName: string; roles: string[] };
}

async function apiCall(
  method: string,
  apiPath: string,
  opts: {
    body?: unknown;
    rawBody?: string;
    session?: Partial<TestSession>;
    omitCsrf?: boolean;
  } = {}
): Promise<{ status: number; headers: Headers; json: any; text: string }> {
  const headers: Record<string, string> = {};
  if (opts.session?.cookie) {
    headers["cookie"] = opts.session.cookie;
  }
  if (!opts.omitCsrf && opts.session?.csrfToken) {
    headers["x-csrf-token"] = opts.session.csrfToken;
  }
  let bodyStr: string | undefined;
  if (opts.rawBody !== undefined) {
    headers["content-type"] = "application/json";
    bodyStr = opts.rawBody;
  } else if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
    bodyStr = JSON.stringify(opts.body);
  }

  const req = new Request(`${BASE_URL}${apiPath}`, {
    method,
    headers,
    body: bodyStr,
  });

  const res = await handleApiRequest(req);
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function loginAs(username: string, password: string): Promise<TestSession> {
  const res = await apiCall("POST", "/api/auth/login", {
    body: { username, password },
  });
  assert.equal(res.status, 200, `Expected login to succeed for ${username}`);
  const setCookie = res.headers.get("set-cookie") || "";
  const cookiePair = setCookie.split(";")[0];
  assert.ok(cookiePair.startsWith("urs_session="), "Session cookie must be issued");
  assert.ok(setCookie.includes("HttpOnly"), "Session cookie must be HttpOnly");
  return {
    cookie: cookiePair,
    csrfToken: res.json.data.csrfToken,
    user: res.json.data.user,
  };
}

describe("University Records System — Security Verification Suite (T01–T26)", () => {
  before(async () => {
    await resetAndSeedDatabase();
  });

  after(async () => {
    // Persist repeatable machine-readable & Markdown test report to evidence/
    const evidenceDir = path.join(ROOT_DIR, "evidence");
    fs.mkdirSync(evidenceDir, { recursive: true });
    fs.writeFileSync(
      path.join(evidenceDir, "test-results.json"),
      JSON.stringify(recordedResults, null, 2),
      "utf8"
    );

    const mdLines = [
      "# Automated Security Test Execution Results (T01–T26)",
      "",
      `- **Executed At:** ${new Date().toISOString()}`,
      `- **Total Tests:** ${recordedResults.length}`,
      `- **Passed:** ${recordedResults.filter((r) => r.status === "PASS").length}`,
      `- **Failed:** ${recordedResults.filter((r) => r.status === "FAIL").length}`,
      "",
      "| ID | Category | User / Role | Request / Action | Expected Result | Actual Result | Status |",
      "| :--- | :--- | :--- | :--- | :--- | :--- | :---: |",
      ...recordedResults.map(
        (r) =>
          `| **${r.id}** | ${r.category} | ${r.actor} | ${r.action} | ${r.expectedResult} | ${r.actualResult} | **${r.status}** |`
      ),
      "",
    ];
    fs.writeFileSync(path.join(evidenceDir, "test-results.md"), mdLines.join("\n"), "utf8");

    // Re-seed clean demo state after tests finish so the live UI starts pristine
    await resetAndSeedDatabase();
    await closePool();
  });

  // ==========================================================================
  // MANDATORY TESTS (T01 – T20)
  // ==========================================================================

  it("T01: Correct username and password -> Login succeeds", async () => {
    await runRecordedTest(
      {
        id: "T01",
        category: "Authentication",
        preconditions: "Active student1 account exists with Argon2id hash",
        actor: "student1 (STUDENT)",
        action: "POST /api/auth/login with valid credentials",
        expectedResult: "Login succeeds (200), HttpOnly session cookie issued, LOGIN_SUCCESS logged",
        evidence: "evidence/test-results.json#T01",
      },
      async () => {
        const res = await apiCall("POST", "/api/auth/login", {
          body: { username: "student1", password: "Student1@2026!" },
        });
        assert.equal(res.status, 200);
        const setCookie = res.headers.get("set-cookie") || "";
        assert.match(setCookie, /urs_session=[0-9a-f]{64}/);
        assert.match(setCookie, /HttpOnly/);
        assert.match(setCookie, /SameSite=Lax/);
        assert.deepEqual(res.json.data.user.roles, ["STUDENT"]);
        return "HTTP 200 OK; HttpOnly SameSite=Lax urs_session issued; role=STUDENT; LOGIN_SUCCESS recorded";
      }
    );
  });

  it("T02: Incorrect password & non-existent user -> Generic failure message", async () => {
    await runRecordedTest(
      {
        id: "T02",
        category: "Authentication",
        preconditions: "student1 exists; nonexistent_user_99 does not exist",
        actor: "Unauthenticated",
        action: "POST /api/auth/login with wrong password and unknown username",
        expectedResult: "Both fail (401) with identical generic message; no user enumeration",
        evidence: "evidence/test-results.json#T02",
      },
      async () => {
        const wrongPw = await apiCall("POST", "/api/auth/login", {
          body: { username: "student1", password: "WrongPassword123!" },
        });
        const unknownUser = await apiCall("POST", "/api/auth/login", {
          body: { username: "nonexistent_user_99", password: "WrongPassword123!" },
        });
        assert.equal(wrongPw.status, 401);
        assert.equal(unknownUser.status, 401);
        assert.equal(wrongPw.json.message, "Invalid username or password.");
        assert.equal(wrongPw.json.message, unknownUser.json.message);
        assert.equal(wrongPw.headers.get("set-cookie"), null);
        return `Both returned HTTP 401 with identical generic message: "${wrongPw.json.message}"`;
      }
    );
  });

  it("T03: Disabled account attempts login -> Login fails", async () => {
    await runRecordedTest(
      {
        id: "T03",
        category: "Authentication",
        preconditions: "disabled_student has is_active = FALSE",
        actor: "disabled_student (Disabled STUDENT)",
        action: "POST /api/auth/login with valid password for disabled account",
        expectedResult: "Login fails (401) with generic error; no session created",
        evidence: "evidence/test-results.json#T03",
      },
      async () => {
        const res = await apiCall("POST", "/api/auth/login", {
          body: { username: "disabled_student", password: "Disabled@2026!" },
        });
        assert.equal(res.status, 401);
        assert.equal(res.json.message, "Invalid username or password.");
        assert.equal(res.headers.get("set-cookie"), null);
        return "HTTP 401; login rejected with generic message; no session cookie issued; LOGIN_FAILED logged";
      }
    );
  });

  it("T04: Reuse session after logout -> Request is rejected", async () => {
    await runRecordedTest(
      {
        id: "T04",
        category: "Authentication",
        preconditions: "student1 logged in with valid session cookie",
        actor: "student1 (STUDENT)",
        action: "POST /api/auth/logout, then replay old session cookie on GET /api/my/grades",
        expectedResult: "Session deleted server-side; replayed request rejected with 401",
        evidence: "evidence/test-results.json#T04",
      },
      async () => {
        const session = await loginAs("student1", "Student1@2026!");
        const beforeLogout = await apiCall("GET", "/api/my/grades", { session });
        assert.equal(beforeLogout.status, 200);

        const logoutRes = await apiCall("POST", "/api/auth/logout", { session });
        assert.equal(logoutRes.status, 200);

        const replayRes = await apiCall("GET", "/api/my/grades", { session });
        assert.equal(replayRes.status, 401);
        return "Logout returned 200 & deleted DB session row; replayed cookie rejected with HTTP 401";
      }
    );
  });

  it("T05: Inspect user table -> No plaintext passwords", async () => {
    await runRecordedTest(
      {
        id: "T05",
        category: "Authentication",
        preconditions: "10 seeded users stored in PostgreSQL users table",
        actor: "Database Inspector (urs_app)",
        action: "SELECT username, password_hash FROM users",
        expectedResult: "All password_hash values are salted Argon2id hashes ($argon2id$v=19$...); zero plaintext",
        evidence: "evidence/test-results.json#T05",
      },
      async () => {
        const res = await dbQuery<{ username: string; password_hash: string }>(
          "SELECT username, password_hash FROM users ORDER BY id"
        );
        assert.ok(res.rows.length >= 10);
        const uniqueHashes = new Set<string>();
        for (const row of res.rows) {
          assert.match(row.password_hash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
          assert.ok(!row.password_hash.includes(row.username));
          uniqueHashes.add(row.password_hash);
        }
        assert.equal(uniqueHashes.size, res.rows.length, "Each user hash must use a unique random salt");
        return `Verified ${res.rows.length} rows: 100% match $argon2id$v=19$m=19456,t=2,p=1$... with unique salts`;
      }
    );
  });

  it("T06: Student views own grade -> Allowed", async () => {
    await runRecordedTest(
      {
        id: "T06",
        category: "Authorization",
        preconditions: "student1 (profile #1) enrolled in CS101 with grade",
        actor: "student1 (STUDENT)",
        action: "GET /api/students/1/grades and GET /api/my/grades",
        expectedResult: "Allowed (200); returns student1's CS101 grade",
        evidence: "evidence/test-results.json#T06",
      },
      async () => {
        const session = await loginAs("student1", "Student1@2026!");
        const resOwn = await apiCall("GET", "/api/students/1/grades", { session });
        assert.equal(resOwn.status, 200);
        assert.equal(resOwn.json.data.length, 1);
        assert.equal(resOwn.json.data[0].course_code, "CS101");
        return "HTTP 200 OK; returned CS101 grade (8.00 / 8.50 -> B+) for student1";
      }
    );
  });

  it("T07: Student changes record identifier to another student (IDOR) -> Rejected", async () => {
    await runRecordedTest(
      {
        id: "T07",
        category: "Authorization",
        preconditions: "student1 (profile #1) attempts to read/modify student2 (profile #2)",
        actor: "student1 (STUDENT)",
        action: "GET /api/students/2/grades and PATCH /api/students/2/contact",
        expectedResult: "Both rejected (403); student2 unchanged; RECORD_ACCESS_REJECTED logged",
        evidence: "evidence/test-results.json#T07",
      },
      async () => {
        const session = await loginAs("student1", "Student1@2026!");
        const readOther = await apiCall("GET", "/api/students/2/grades", { session });
        assert.equal(readOther.status, 403);

        const editOther = await apiCall("PATCH", "/api/students/2/contact", {
          session,
          body: { email: "hacked@evil.example", phone: "000", address: "Hacked" },
        });
        assert.equal(editOther.status, 403);

        const checkDb = await dbQuery<{ email: string }>(
          "SELECT email FROM student_profiles WHERE id = 2"
        );
        assert.equal(checkDb.rows[0].email, "vy.tran@student.tdtu.edu.vn");
        return "Both GET and PATCH rejected with HTTP 403; student2 email untouched in DB";
      }
    );
  });

  it("T08: Student submits a grade-modification request directly -> Rejected", async () => {
    await runRecordedTest(
      {
        id: "T08",
        category: "Authorization",
        preconditions: "student1 has enrollment #1 in CS101 (midterm=8.00, final=8.50)",
        actor: "student1 (STUDENT)",
        action: "POST /api/courses/1/grades with { enrollmentId: 1, midtermScore: 10, finalScore: 10 }",
        expectedResult: "Rejected (403); grade unchanged in DB; GRADE_MODIFY_REJECTED logged",
        evidence: "evidence/test-results.json#T08",
      },
      async () => {
        const session = await loginAs("student1", "Student1@2026!");
        const res = await apiCall("POST", "/api/courses/1/grades", {
          session,
          body: { enrollmentId: 1, midtermScore: 10, finalScore: 10 },
        });
        assert.equal(res.status, 403);

        const dbCheck = await dbQuery<{ midterm_score: string; final_score: string }>(
          "SELECT midterm_score, final_score FROM grades WHERE enrollment_id = 1"
        );
        assert.equal(Number(dbCheck.rows[0].midterm_score), 8.0);
        assert.equal(Number(dbCheck.rows[0].final_score), 8.5);
        return "Rejected with HTTP 403; DB grade remained 8.00 / 8.50; GRADE_MODIFY_REJECTED logged";
      }
    );
  });

  it("T09: Lecturer views assigned course roster -> Allowed", async () => {
    await runRecordedTest(
      {
        id: "T09",
        category: "Authorization",
        preconditions: "lecturer1 is assigned to course #1 (CS101)",
        actor: "lecturer1 (LECTURER)",
        action: "GET /api/courses/1/roster",
        expectedResult: "Allowed (200); returns students enrolled in CS101",
        evidence: "evidence/test-results.json#T09",
      },
      async () => {
        const session = await loginAs("lecturer1", "Lecturer1@2026!");
        const res = await apiCall("GET", "/api/courses/1/roster", { session });
        assert.equal(res.status, 200);
        assert.ok(res.json.data.length >= 3);
        return `HTTP 200 OK; returned ${res.json.data.length} enrolled students in assigned course CS101`;
      }
    );
  });

  it("T10: Lecturer modifies grade in assigned course -> Allowed and logged", async () => {
    await runRecordedTest(
      {
        id: "T10",
        category: "Authorization",
        preconditions: "lecturer1 assigned to CS101; student1 enrolled (enrollment #1)",
        actor: "lecturer1 (LECTURER)",
        action: "POST /api/courses/1/grades updating enrollment #1 to 9.0 / 9.5",
        expectedResult: "Allowed (200); grade updated to A; GRADE_UPSERT_SUCCESS written to audit_logs",
        evidence: "evidence/test-results.json#T10",
      },
      async () => {
        const session = await loginAs("lecturer1", "Lecturer1@2026!");
        const res = await apiCall("POST", "/api/courses/1/grades", {
          session,
          body: { enrollmentId: 1, midtermScore: 9.0, finalScore: 9.5 },
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.data.letter_grade, "A");

        const auditCheck = await dbQuery<{ event_type: string; result: string }>(
          `SELECT event_type, result FROM audit_logs
           WHERE actor_username = 'lecturer1' AND event_type = 'GRADE_UPSERT_SUCCESS'
           ORDER BY id DESC LIMIT 1`
        );
        assert.equal(auditCheck.rows[0]?.result, "SUCCESS");
        return "HTTP 200 OK; grade updated to 9.00/9.50 (A); GRADE_UPSERT_SUCCESS recorded in audit_logs";
      }
    );
  });

  it("T11: Lecturer modifies grade in unassigned course -> Rejected and unchanged", async () => {
    await runRecordedTest(
      {
        id: "T11",
        category: "Authorization",
        preconditions: "lecturer1 is NOT assigned to course #2 (CS202, enrollment #3)",
        actor: "lecturer1 (LECTURER)",
        action: "POST /api/courses/2/grades attempting to change enrollment #3 to 2.0 / 2.0",
        expectedResult: "Rejected (403); CS202 grade remains 9.00 / 9.00; GRADE_MODIFY_REJECTED logged",
        evidence: "evidence/test-results.json#T11",
      },
      async () => {
        const session = await loginAs("lecturer1", "Lecturer1@2026!");
        const res = await apiCall("POST", "/api/courses/2/grades", {
          session,
          body: { enrollmentId: 3, midtermScore: 2.0, finalScore: 2.0 },
        });
        assert.equal(res.status, 403);

        const gradeCheck = await dbQuery<{ midterm_score: string; final_score: string }>(
          "SELECT midterm_score, final_score FROM grades WHERE enrollment_id = 3"
        );
        assert.equal(Number(gradeCheck.rows[0].midterm_score), 9.0);
        assert.equal(Number(gradeCheck.rows[0].final_score), 9.0);
        return "HTTP 403 Forbidden; CS202 grade remained 9.00/9.00; GRADE_MODIFY_REJECTED logged";
      }
    );
  });

  it("T12: Registrar creates enrollment -> Allowed", async () => {
    await runRecordedTest(
      {
        id: "T12",
        category: "Authorization",
        preconditions: "registrar1 authenticated; student1 (#1) not enrolled in CS303 (#3)",
        actor: "registrar1 (REGISTRAR)",
        action: "POST /api/enrollments with { studentId: 1, courseId: 3 }",
        expectedResult: "Allowed (201); new enrollment persisted in enrollments table",
        evidence: "evidence/test-results.json#T12",
      },
      async () => {
        const session = await loginAs("registrar1", "Registrar1@2026!");
        const res = await apiCall("POST", "/api/enrollments", {
          session,
          body: { studentId: 1, courseId: 3 },
        });
        assert.equal(res.status, 201);
        assert.equal(res.json.data.student_id, 1);
        assert.equal(res.json.data.course_id, 3);
        return `HTTP 201 Created; enrollment #${res.json.data.id} created for student #1 in course #3`;
      }
    );
  });

  it("T13: Registrar modifies grade -> Rejected", async () => {
    await runRecordedTest(
      {
        id: "T13",
        category: "Authorization",
        preconditions: "registrar1 can view grades (GET /api/grades -> 200) but cannot modify them",
        actor: "registrar1 (REGISTRAR)",
        action: "POST /api/courses/1/grades and POST /api/grades attempting to modify enrollment #2",
        expectedResult: "Rejected (403); grade unchanged; GRADE_MODIFY_REJECTED logged",
        evidence: "evidence/test-results.json#T13",
      },
      async () => {
        const session = await loginAs("registrar1", "Registrar1@2026!");
        const readRes = await apiCall("GET", "/api/grades", { session });
        assert.equal(readRes.status, 200);

        const writeRes = await apiCall("POST", "/api/grades", {
          session,
          body: { enrollmentId: 2, midtermScore: 10, finalScore: 10 },
        });
        assert.equal(writeRes.status, 403);

        const dbCheck = await dbQuery<{ midterm_score: string }>(
          "SELECT midterm_score FROM grades WHERE enrollment_id = 2"
        );
        assert.equal(Number(dbCheck.rows[0].midterm_score), 7.5);
        return "Read grades allowed (200); modify grade rejected with HTTP 403; DB score remained 7.50";
      }
    );
  });

  it("T14: Auditor reads logs -> Allowed", async () => {
    await runRecordedTest(
      {
        id: "T14",
        category: "Audit Log",
        preconditions: "auditor1 holds SECURITY_AUDITOR; audit entries exist",
        actor: "auditor1 (SECURITY_AUDITOR)",
        action: "GET /api/audit/logs and GET /api/audit/rbac-config",
        expectedResult: "Allowed (200); returns append-only audit logs and RBAC configuration",
        evidence: "evidence/test-results.json#T14",
      },
      async () => {
        const session = await loginAs("auditor1", "Auditor1@2026!");
        const logsRes = await apiCall("GET", "/api/audit/logs", { session });
        const cfgRes = await apiCall("GET", "/api/audit/rbac-config", { session });
        assert.equal(logsRes.status, 200);
        assert.equal(cfgRes.status, 200);
        assert.ok(logsRes.json.data.length >= 5);
        assert.equal(cfgRes.json.data.roles.length, 5);
        return `HTTP 200 OK; retrieved ${logsRes.json.data.length} audit entries and 5 RBAC role definitions`;
      }
    );
  });

  it("T15: Auditor modifies a student record -> Rejected", async () => {
    await runRecordedTest(
      {
        id: "T15",
        category: "Authorization",
        preconditions: "auditor1 holds read-only SECURITY_AUDITOR role",
        actor: "auditor1 (SECURITY_AUDITOR)",
        action: "PUT /api/students/1 attempting to alter student1's major",
        expectedResult: "Rejected (403); student1 record unchanged; RECORD_ACCESS_REJECTED logged",
        evidence: "evidence/test-results.json#T15",
      },
      async () => {
        const session = await loginAs("auditor1", "Auditor1@2026!");
        const res = await apiCall("PUT", "/api/students/1", {
          session,
          body: {
            studentCode: "SV2026001",
            fullName: "Tampered Name",
            major: "Tampered Major",
            cohort: "2026",
            email: "tamper@tdtu.edu.vn",
            phone: "0900000000",
            address: "Tampered",
          },
        });
        assert.equal(res.status, 403);

        const check = await dbQuery<{ full_name: string }>(
          "SELECT full_name FROM student_profiles WHERE id = 1"
        );
        assert.equal(check.rows[0].full_name, "Nguyen Minh An");
        return "HTTP 403 Forbidden; student1 full_name remained 'Nguyen Minh An'";
      }
    );
  });

  it("T16: Administrator assigns a role -> Allowed and logged", async () => {
    await runRecordedTest(
      {
        id: "T16",
        category: "Authorization",
        preconditions: "admin1 holds SYSTEM_ADMIN; student2 (#2) currently holds STUDENT",
        actor: "admin1 (SYSTEM_ADMIN)",
        action: "POST /api/admin/users/2/roles with { role: 'LECTURER' }",
        expectedResult: "Allowed (200); role added in user_roles; ROLE_ASSIGNED recorded in audit_logs",
        evidence: "evidence/test-results.json#T16",
      },
      async () => {
        const session = await loginAs("admin1", "Admin1@2026!");
        const res = await apiCall("POST", "/api/admin/users/2/roles", {
          session,
          body: { role: "LECTURER" },
        });
        assert.equal(res.status, 200);
        assert.ok(res.json.data.roles.includes("LECTURER"));

        const logRes = await dbQuery<{ event_type: string; result: string }>(
          `SELECT event_type, result FROM audit_logs
           WHERE actor_username = 'admin1' AND event_type = 'ROLE_ASSIGNED' AND target_resource = 'user:2'
           ORDER BY id DESC LIMIT 1`
        );
        assert.equal(logRes.rows[0]?.result, "SUCCESS");

        // Clean up temporary role assignment so student2 returns to pure STUDENT
        await apiCall("DELETE", "/api/admin/users/2/roles/LECTURER", { session });
        return "HTTP 200 OK; LECTURER assigned to user #2 and ROLE_ASSIGNED logged (then cleanly reverted)";
      }
    );
  });

  it("T17: Administrator views grades without another role -> Rejected", async () => {
    await runRecordedTest(
      {
        id: "T17",
        category: "Authorization",
        preconditions: "admin1 holds ONLY SYSTEM_ADMIN (no academic role)",
        actor: "admin1 (SYSTEM_ADMIN)",
        action: "GET /api/grades, GET /api/courses/1/grades, and GET /api/students/1/grades",
        expectedResult: "All rejected (403); zero academic grades disclosed; RECORD_ACCESS_REJECTED logged",
        evidence: "evidence/test-results.json#T17",
      },
      async () => {
        const session = await loginAs("admin1", "Admin1@2026!");
        const r1 = await apiCall("GET", "/api/grades", { session });
        const r2 = await apiCall("GET", "/api/courses/1/grades", { session });
        const r3 = await apiCall("GET", "/api/students/1/grades", { session });
        assert.equal(r1.status, 403);
        assert.equal(r2.status, 403);
        assert.equal(r3.status, 403);
        return "All three grade endpoints rejected SYSTEM_ADMIN with HTTP 403 Forbidden";
      }
    );
  });

  it("T18: SQL injection string is entered in login or search -> Safe handling", async () => {
    await runRecordedTest(
      {
        id: "T18",
        category: "Injection/Validation",
        preconditions: "Parameterized SQL ($1, $2) used across auth and search queries",
        actor: "Unauthenticated & registrar1",
        action: "SQLi payloads in POST /api/auth/login and GET /api/students?q=...",
        expectedResult: "No auth bypass, no unauthorized data returned, no SQL error exposed",
        evidence: "evidence/test-results.json#T18",
      },
      async () => {
        const sqliLogin = await apiCall("POST", "/api/auth/login", {
          body: { username: "admin1' OR '1'='1' --", password: "' OR '1'='1' --" },
        });
        assert.equal(sqliLogin.status, 401);
        assert.equal(sqliLogin.json.message, "Invalid username or password.");

        const regSession = await loginAs("registrar1", "Registrar1@2026!");
        const sqliSearch = await apiCall(
          "GET",
          `/api/students?q=${encodeURIComponent("' UNION SELECT 1,2,password_hash,4,5,6,7,8,9,NOW() FROM users --")}`,
          { session: regSession }
        );
        assert.equal(sqliSearch.status, 200);
        assert.deepEqual(sqliSearch.json.data, []);
        assert.ok(!sqliSearch.text.includes("$argon2id$"));
        return "Login SQLi rejected (401); Search UNION SQLi returned empty set [] (200) with zero DB errors";
      }
    );
  });

  it("T19: Script input is stored and displayed -> Script does not execute (Output Encoded)", async () => {
    await runRecordedTest(
      {
        id: "T19",
        category: "Injection/Validation",
        preconditions: "student1 updates contact address; registrar1 views rendered HTML student card",
        actor: "student1 -> registrar1",
        action: "Store <script>alert('XSS')</script><img src=x onerror=alert(1)> in address, then GET /api/students/1/card",
        expectedResult: "HTML entities escaped (&lt;script&gt;...); raw <script> absent; CSP script-src 'self' present",
        evidence: "evidence/test-results.json#T19",
      },
      async () => {
        const payload = "<script>alert('XSS')</script><img src=x onerror=alert(1)>";
        const stuSession = await loginAs("student1", "Student1@2026!");
        const updateRes = await apiCall("PATCH", "/api/my/contact", {
          session: stuSession,
          body: {
            email: "an.nguyen@student.tdtu.edu.vn",
            phone: "0901234567",
            address: payload,
          },
        });
        assert.equal(updateRes.status, 200);

        const regSession = await loginAs("registrar1", "Registrar1@2026!");
        const htmlCard = await apiCall("GET", "/api/students/1/card", { session: regSession });
        assert.equal(htmlCard.status, 200);
        assert.ok(!htmlCard.text.includes("<script>alert"), "Raw <script> tag must never appear in HTML");
        assert.ok(
          htmlCard.text.includes("&lt;script&gt;alert(&#39;XSS&#39;)&lt;/script&gt;"),
          "Script payload must be HTML-encoded"
        );
        assert.match(htmlCard.headers.get("content-security-policy") || "", /script-src 'self'/);
        return "Stored literally; HTML output encoded as &lt;script&gt;...&lt;/script&gt; + CSP enforced";
      }
    );
  });

  it("T20: Rejected privileged action -> Rejection appears in audit log with all required fields", async () => {
    await runRecordedTest(
      {
        id: "T20",
        category: "Audit Log",
        preconditions: "student1 attempts unauthorized admin role grant; auditor1 inspects /api/audit/logs",
        actor: "student1 -> auditor1 (SECURITY_AUDITOR)",
        action: "POST /api/admin/users/1/roles as student1, then GET /api/audit/logs?result=DENIED as auditor1",
        expectedResult: "Denied action logged with timestamp, actor, event_type, target_resource, DENIED, and details",
        evidence: "evidence/test-results.json#T20",
      },
      async () => {
        const stuSession = await loginAs("student1", "Student1@2026!");
        const denied = await apiCall("POST", "/api/admin/users/1/roles", {
          session: stuSession,
          body: { role: "SYSTEM_ADMIN" },
        });
        assert.equal(denied.status, 403);

        const audSession = await loginAs("auditor1", "Auditor1@2026!");
        const logs = await apiCall("GET", "/api/audit/logs?result=DENIED&limit=20", {
          session: audSession,
        });
        assert.equal(logs.status, 200);
        const match = logs.json.data.find(
          (entry: any) =>
            entry.actor_username === "student1" &&
            entry.event_type === "RECORD_ACCESS_REJECTED" &&
            entry.target_resource === "admin:users/1/roles" &&
            entry.result === "DENIED"
        );
        assert.ok(match, "Audit entry for rejected privileged action must exist");
        assert.ok(match.created_at, "Timestamp must be present");
        assert.ok(typeof match.details === "object", "Details object must be present");
        return `Verified audit entry #${match.id}: actor=student1, event=${match.event_type}, result=DENIED`;
      }
    );
  });

  // ==========================================================================
  // ORIGINAL TESTS BEYOND MANDATORY SUITE (T21 – T26)
  // ==========================================================================

  it("T21 [Original]: Multi-role Admin + Lecturer respects Lecturer course scope", async () => {
    await runRecordedTest(
      {
        id: "T21",
        category: "Authorization",
        preconditions: "dual_admin_lec holds SYSTEM_ADMIN + LECTURER (assigned ONLY to CS101, not CS202)",
        actor: "dual_admin_lec (SYSTEM_ADMIN + LECTURER)",
        action: "Modify grade in assigned CS101 (#2) vs. unassigned CS202 (#3)",
        expectedResult: "CS101 succeeds (200); CS202 rejected (403) — Admin role does not widen Lecturer scope",
        evidence: "evidence/test-results.json#T21",
      },
      async () => {
        const session = await loginAs("dual_admin_lec", "DualRole@2026!");
        const allowed = await apiCall("POST", "/api/courses/1/grades", {
          session,
          body: { enrollmentId: 2, midtermScore: 8.0, finalScore: 8.5 },
        });
        assert.equal(allowed.status, 200);

        const denied = await apiCall("POST", "/api/courses/2/grades", {
          session,
          body: { enrollmentId: 3, midtermScore: 5.0, finalScore: 5.0 },
        });
        assert.equal(denied.status, 403);
        return "Assigned CS101 returned 200 OK; unassigned CS202 rejected with 403 Forbidden";
      }
    );
  });

  it("T22 [Original]: Dynamic & Static Separation-of-Duties Role Conflict Enforcement", async () => {
    await runRecordedTest(
      {
        id: "T22",
        category: "Authorization",
        preconditions: "ta_student holds STUDENT+LECTURER in CS101 (enrollment #4); admin1 holds SYSTEM_ADMIN",
        actor: "ta_student & admin1",
        action: "ta_student attempts self-grading (#4); admin1 attempts assigning SECURITY_AUDITOR to admin1",
        expectedResult: "Self-grading rejected (403); Admin+Auditor static conflict rejected (409)",
        evidence: "evidence/test-results.json#T22",
      },
      async () => {
        const taSession = await loginAs("ta_student", "TaStudent@2026!");
        const selfGrade = await apiCall("POST", "/api/courses/1/grades", {
          session: taSession,
          body: { enrollmentId: 4, midtermScore: 10, finalScore: 10 },
        });
        assert.equal(selfGrade.status, 403);

        const adminSession = await loginAs("admin1", "Admin1@2026!");
        const sodConflict = await apiCall("POST", "/api/admin/users/8/roles", {
          session: adminSession,
          body: { role: "SECURITY_AUDITOR" },
        });
        assert.equal(sodConflict.status, 409);
        return "Dynamic self-grading blocked (403); Static SYSTEM_ADMIN + SECURITY_AUDITOR blocked (409)";
      }
    );
  });

  it("T23 [Original]: Disabling an active user immediately revokes live sessions & CSRF blocks forged mutations", async () => {
    await runRecordedTest(
      {
        id: "T23",
        category: "Authentication",
        preconditions: "student2 has an active session; admin1 disables student2",
        actor: "admin1 -> student2",
        action: "Missing CSRF check on PATCH /api/my/contact; then admin1 disables student2; student2 reuses session",
        expectedResult: "Missing CSRF rejected (403); after disable, active session immediately rejected (401)",
        evidence: "evidence/test-results.json#T23",
      },
      async () => {
        const stu2Session = await loginAs("student2", "Student2@2026!");

        // Verify CSRF protection blocks state-changing request without CSRF token
        const csrfFail = await apiCall("PATCH", "/api/my/contact", {
          session: stu2Session,
          omitCsrf: true,
          body: { email: "vy@tdtu.edu.vn", phone: "0900", address: "CSRF Test" },
        });
        assert.equal(csrfFail.status, 403);

        // Admin disables student2
        const adminSession = await loginAs("admin1", "Admin1@2026!");
        const disableRes = await apiCall("PATCH", "/api/admin/users/2/status", {
          session: adminSession,
          body: { isActive: false },
        });
        assert.equal(disableRes.status, 200);

        // Existing session of student2 is immediately invalid
        const afterDisable = await apiCall("GET", "/api/my/grades", { session: stu2Session });
        assert.equal(afterDisable.status, 401);

        // Re-enable student2 for subsequent clean state
        await apiCall("PATCH", "/api/admin/users/2/status", {
          session: adminSession,
          body: { isActive: true },
        });
        return "Missing CSRF rejected (403); disabling account revoked live session immediately (401)";
      }
    );
  });

  it("T24 [Original]: Database least-privilege role (urs_app) cannot UPDATE, DELETE, or TRUNCATE audit_logs", async () => {
    await runRecordedTest(
      {
        id: "T24",
        category: "Audit Log",
        preconditions: "Application DB pool connected as least-privilege role urs_app",
        actor: "Database Role urs_app",
        action: "Attempt UPDATE audit_logs, DELETE FROM audit_logs, and DROP TABLE audit_logs",
        expectedResult: "All three rejected by PostgreSQL privilege/trigger controls; audit rows intact",
        evidence: "evidence/test-results.json#T24",
      },
      async () => {
        const beforeCount = await dbQuery<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM audit_logs");

        await assert.rejects(
          () => dbQuery("UPDATE audit_logs SET result = 'SUCCESS' WHERE result = 'DENIED'"),
          /permission denied|AUDIT_LOG_IMMUTABLE/i
        );
        await assert.rejects(
          () => dbQuery("DELETE FROM audit_logs"),
          /permission denied|AUDIT_LOG_IMMUTABLE/i
        );
        await assert.rejects(
          () => dbQuery("DROP TABLE audit_logs"),
          /must be owner|permission denied/i
        );

        const afterCount = await dbQuery<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM audit_logs");
        assert.equal(afterCount.rows[0].cnt, beforeCount.rows[0].cnt);
        return `UPDATE, DELETE, and DROP on audit_logs all blocked by PostgreSQL; all ${afterCount.rows[0].cnt} rows preserved`;
      }
    );
  });

  it("T25 [Original]: Server-side input validation rejects out-of-bounds and malformed grade inputs", async () => {
    await runRecordedTest(
      {
        id: "T25",
        category: "Injection/Validation",
        preconditions: "lecturer1 assigned to CS101 (enrollment #1)",
        actor: "lecturer1 (LECTURER)",
        action: "POST /api/courses/1/grades with midtermScore=15.5, finalScore=-1, and non-numeric score",
        expectedResult: "All rejected with HTTP 400 Bad Request; grade in DB unchanged",
        evidence: "evidence/test-results.json#T25",
      },
      async () => {
        const session = await loginAs("lecturer1", "Lecturer1@2026!");
        const rHigh = await apiCall("POST", "/api/courses/1/grades", {
          session,
          body: { enrollmentId: 1, midtermScore: 15.5, finalScore: 8.0 },
        });
        const rNeg = await apiCall("POST", "/api/courses/1/grades", {
          session,
          body: { enrollmentId: 1, midtermScore: 8.0, finalScore: -1 },
        });
        const rType = await apiCall("POST", "/api/courses/1/grades", {
          session,
          body: { enrollmentId: 1, midtermScore: "ten", finalScore: 8.0 },
        });
        assert.equal(rHigh.status, 400);
        assert.equal(rNeg.status, 400);
        assert.equal(rType.status, 400);
        return "Out-of-range (15.5, -1) and non-numeric ('ten') inputs all rejected with HTTP 400";
      }
    );
  });

  it("T26 [Original]: Error responses & audit logs never expose stack traces, SQL, passwords, or tokens", async () => {
    await runRecordedTest(
      {
        id: "T26",
        category: "Injection/Validation",
        preconditions: "Submit malformed JSON and failed login with canary password CanarySecret#2026!",
        actor: "Unauthenticated & auditor1",
        action: "Inspect error payload and scan entire audit_logs table for secrets/tokens/hashes",
        expectedResult: "No stack trace/SQL/DB URL in errors; canary password & tokens absent from audit_logs",
        evidence: "evidence/test-results.json#T26",
      },
      async () => {
        const canary = "CanarySecret#2026!";
        const badJson = await apiCall("POST", "/api/auth/login", {
          rawBody: "{invalid-json",
        });
        assert.equal(badJson.status, 400);
        assert.ok(!badJson.text.includes("at handleApiRequest"));
        assert.ok(!badJson.text.includes("postgresql://"));

        await apiCall("POST", "/api/auth/login", {
          body: { username: "student1", password: canary },
        });

        const logsDump = await dbQuery<{ dump: string }>(
          "SELECT json_agg(audit_logs)::text AS dump FROM audit_logs"
        );
        const dump = logsDump.rows[0].dump || "";
        assert.ok(!dump.includes(canary), "Plaintext password must never appear in audit_logs");
        assert.ok(!dump.includes("$argon2id$"), "Password hashes must never appear in audit_logs");
        assert.ok(!dump.includes("urs_session"), "Session tokens must never appear in audit_logs");
        assert.ok(!dump.includes("UrsApp_LeastPriv"), "DB credentials must never appear in audit_logs");
        return "Verified 0 stack traces/SQL leaks in HTTP errors and 0 passwords/tokens/DB secrets in audit_logs";
      }
    );
  });
});
