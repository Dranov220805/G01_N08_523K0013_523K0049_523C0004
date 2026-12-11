import { ZodError } from "zod";
import { dbQuery } from "./db";
import { writeAuditLog } from "./audit";
import {
  authenticateRequest,
  buildClearSessionCookie,
  buildSessionCookie,
  hashPassword,
  loginWithPassword,
  logoutActor,
  verifyCsrfToken,
  type AuthenticatedActor,
} from "./auth";
import {
  ACCESS_CONTROL_MATRIX_SUMMARY,
  ALL_ROLES,
  canUpdateStudentContact,
  canViewCourseRosterOrGrades,
  canViewStudentRecord,
  checkStaticRoleConflict,
  computeLetterGrade,
  evaluateGradeModificationPolicy,
  hasRole,
  STATIC_SOD_CONFLICTS,
  type RoleName,
} from "./policy";
import {
  contactUpdateSchema,
  enrollmentCreateSchema,
  gradeUpsertSchema,
  lecturerAssignSchema,
  loginSchema,
  roleAssignSchema,
  roleEnumSchema,
  studentRecordSchema,
  userCreateSchema,
  userStatusSchema,
} from "./validators";

const BASE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cache-Control": "no-store",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
};

export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonResponse(
  status: number,
  payload: Record<string, unknown>,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...BASE_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function htmlResponse(status: number, html: string): Response {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...BASE_SECURITY_HEADERS,
    },
  });
}

async function parseJsonBody(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Malformed JSON request body.");
  }
}

function parsePositiveId(raw: string | undefined, label = "identifier"): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new HttpError(400, `Invalid ${label}.`);
  }
  return num;
}

class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function handleGradeUpsert(
  actor: AuthenticatedActor,
  body: unknown,
  routeCourseId?: number
): Promise<Response> {
  // Check basic role eligibility BEFORE or AFTER input parsing?
  // Always reject unauthorized roles immediately so unauthorized attempts are logged even if body has valid structure.
  const parsed = gradeUpsertSchema.parse(body);

  const enrollRes = await dbQuery<{
    id: number;
    course_id: number;
    course_code: string;
    student_id: number;
    student_code: string;
    student_user_id: number | null;
  }>(
    `SELECT e.id, e.course_id, c.course_code, sp.id AS student_id, sp.student_code, sp.user_id AS student_user_id
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     JOIN student_profiles sp ON sp.id = e.student_id
     WHERE e.id = $1`,
    [parsed.enrollmentId]
  );

  const enrollment = enrollRes.rows[0];
  if (!enrollment) {
    if (!hasRole(actor, "LECTURER")) {
      await writeAuditLog({
        actorUserId: actor.userId,
        actorUsername: actor.username,
        eventType: "GRADE_MODIFY_REJECTED",
        targetResource: `grade:enrollment:${parsed.enrollmentId}`,
        result: "DENIED",
        details: { reason: "unauthorized_role", roles: actor.roles },
      });
      return jsonResponse(403, { status: "error", message: "Forbidden: Not authorized to modify grades." });
    }
    return jsonResponse(404, { status: "error", message: "Enrollment record not found." });
  }

  if (routeCourseId !== undefined && enrollment.course_id !== routeCourseId) {
    return jsonResponse(400, {
      status: "error",
      message: "Enrollment does not belong to the specified course.",
    });
  }

  const decision = evaluateGradeModificationPolicy(actor, {
    courseId: enrollment.course_id,
    studentUserId: enrollment.student_user_id,
  });

  if (!decision.allowed) {
    await writeAuditLog({
      actorUserId: actor.userId,
      actorUsername: actor.username,
      eventType: "GRADE_MODIFY_REJECTED",
      targetResource: `grade:enrollment:${enrollment.id}`,
      result: "DENIED",
      details: {
        courseCode: enrollment.course_code,
        studentCode: enrollment.student_code,
        reason: decision.reason,
        actorRoles: actor.roles,
      },
    });
    return jsonResponse(403, { status: "error", message: `Forbidden: ${decision.reason}` });
  }

  const existingGrade = await dbQuery<{ midterm_score: string; final_score: string }>(
    `SELECT midterm_score, final_score FROM grades WHERE enrollment_id = $1`,
    [enrollment.id]
  );

  const letter = computeLetterGrade(parsed.midtermScore, parsed.finalScore);
  const upsertRes = await dbQuery(
    `INSERT INTO grades (enrollment_id, midterm_score, final_score, letter_grade, updated_by, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (enrollment_id)
     DO UPDATE SET
       midterm_score = EXCLUDED.midterm_score,
       final_score = EXCLUDED.final_score,
       letter_grade = EXCLUDED.letter_grade,
       updated_by = EXCLUDED.updated_by,
       updated_at = NOW()
     RETURNING id, enrollment_id, midterm_score, final_score, total_score, letter_grade, updated_at`,
    [enrollment.id, parsed.midtermScore, parsed.finalScore, letter, actor.userId]
  );

  await writeAuditLog({
    actorUserId: actor.userId,
    actorUsername: actor.username,
    eventType: "GRADE_UPSERT_SUCCESS",
    targetResource: `grade:enrollment:${enrollment.id}`,
    result: "SUCCESS",
    details: {
      courseCode: enrollment.course_code,
      studentCode: enrollment.student_code,
      previousMidterm: existingGrade.rows[0] ? Number(existingGrade.rows[0].midterm_score) : null,
      previousFinal: existingGrade.rows[0] ? Number(existingGrade.rows[0].final_score) : null,
      newMidterm: parsed.midtermScore,
      newFinal: parsed.finalScore,
      letterGrade: letter,
    },
  });

  return jsonResponse(200, { status: "ok", data: upsertRes.rows[0] });
}

export async function handleApiRequest(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url);
    const method = req.method.toUpperCase();
    const segments = url.pathname
      .replace(/^\/+|\/+$/g, "")
      .split("/")
      .filter(Boolean);

    // Strip leading "api" prefix
    if (segments[0] !== "api") {
      return jsonResponse(404, { status: "error", message: "Endpoint not found." });
    }
    const path = "/" + segments.slice(1).join("/");

    // 1. Public Health Endpoint
    if (method === "GET" && path === "/health") {
      return jsonResponse(200, { status: "ok", service: "urs-secure-api" });
    }

    // 2. Public Authentication Endpoint: POST /api/auth/login
    if (method === "POST" && path === "/auth/login") {
      const body = loginSchema.parse(await parseJsonBody(req));
      const ip = req.headers.get("x-forwarded-for") ?? "127.0.0.1";
      const userAgent = req.headers.get("user-agent") ?? "";
      const outcome = await loginWithPassword(body.username, body.password, { ip, userAgent });
      if (!outcome.ok) {
        return jsonResponse(401, { status: "error", message: outcome.error });
      }
      return jsonResponse(
        200,
        {
          status: "ok",
          data: {
            user: outcome.user,
            csrfToken: outcome.csrfToken,
          },
        },
        {
          "Set-Cookie": buildSessionCookie(outcome.rawSessionToken, outcome.maxAgeSeconds),
        }
      );
    }

    // 3. Require Authenticated Session for ALL Remaining Endpoints (Default-Deny)
    const actor = await authenticateRequest(req);
    if (!actor) {
      return jsonResponse(401, {
        status: "error",
        message: "Authentication required or session expired.",
      });
    }

    // 4. Enforce CSRF Protection on State-Changing Methods
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      if (!verifyCsrfToken(req, actor)) {
        return jsonResponse(403, {
          status: "error",
          message: "Invalid or missing CSRF token.",
        });
      }
    }

    // 5. Session Introspection & Logout
    if (method === "GET" && path === "/auth/me") {
      return jsonResponse(200, {
        status: "ok",
        data: {
          user: {
            id: actor.userId,
            username: actor.username,
            fullName: actor.fullName,
            roles: actor.roles,
            studentProfileId: actor.studentProfileId,
            assignedCourseIds: actor.assignedCourseIds,
          },
          csrfToken: actor.csrfToken,
        },
      });
    }

    if (method === "POST" && path === "/auth/logout") {
      await logoutActor(actor);
      return jsonResponse(
        200,
        { status: "ok", message: "Logged out successfully." },
        { "Set-Cookie": buildClearSessionCookie() }
      );
    }

    // 6. Student Self-Service Routes (/my/profile, /my/contact, /my/grades)
    if (method === "GET" && path === "/my/profile") {
      if (!hasRole(actor, "STUDENT") || !actor.studentProfileId) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "student_profile:self",
          result: "DENIED",
          details: { reason: "not_a_student", roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden: Student profile required." });
      }
      const res = await dbQuery(
        `SELECT id, user_id, student_code, full_name, major, cohort, email, phone, address, updated_at
         FROM student_profiles WHERE user_id = $1`,
        [actor.userId]
      );
      return jsonResponse(200, { status: "ok", data: res.rows[0] ?? null });
    }

    if (method === "PATCH" && path === "/my/contact") {
      if (!hasRole(actor, "STUDENT") || !actor.studentProfileId) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "student_profile:self:contact",
          result: "DENIED",
          details: { reason: "not_a_student", roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden." });
      }
      const body = contactUpdateSchema.parse(await parseJsonBody(req));
      const res = await dbQuery(
        `UPDATE student_profiles
         SET email = $1, phone = $2, address = $3, updated_at = NOW()
         WHERE user_id = $4
         RETURNING id, student_code, full_name, major, cohort, email, phone, address, updated_at`,
        [body.email, body.phone, body.address, actor.userId]
      );
      return jsonResponse(200, { status: "ok", data: res.rows[0] });
    }

    if (method === "GET" && path === "/my/grades") {
      if (!hasRole(actor, "STUDENT") || !actor.studentProfileId) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "grades:self",
          result: "DENIED",
          details: { reason: "not_a_student", roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden: Student role required." });
      }
      const res = await dbQuery(
        `SELECT e.id AS enrollment_id, c.id AS course_id, c.course_code, c.title AS course_title,
                c.credits, c.semester, g.midterm_score, g.final_score, g.total_score, g.letter_grade, g.updated_at
         FROM enrollments e
         JOIN student_profiles sp ON sp.id = e.student_id
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN grades g ON g.enrollment_id = e.id
         WHERE sp.user_id = $1
         ORDER BY c.course_code`,
        [actor.userId]
      );
      return jsonResponse(200, { status: "ok", data: res.rows });
    }

    // 7. Student Records Collection & Scoped Item Routes (/students...)
    if (method === "GET" && path === "/students") {
      const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
      const pattern = `%${q}%`;

      if (hasRole(actor, "REGISTRAR")) {
        const res = await dbQuery(
          `SELECT sp.id, sp.user_id, sp.student_code, sp.full_name, sp.major, sp.cohort,
                  sp.email, sp.phone, sp.address, sp.updated_at
           FROM student_profiles sp
           WHERE ($1 = '%%' OR sp.student_code ILIKE $1 OR sp.full_name ILIKE $1 OR sp.major ILIKE $1)
           ORDER BY sp.student_code`,
          [pattern]
        );
        return jsonResponse(200, { status: "ok", data: res.rows });
      }

      if (hasRole(actor, "LECTURER")) {
        if (actor.assignedCourseIds.length === 0) {
          return jsonResponse(200, { status: "ok", data: [] });
        }
        const res = await dbQuery(
          `SELECT DISTINCT sp.id, sp.student_code, sp.full_name, sp.major, sp.cohort, sp.email, sp.phone, sp.address
           FROM student_profiles sp
           JOIN enrollments e ON e.student_id = sp.id
           WHERE e.course_id = ANY($1::int[])
             AND ($2 = '%%' OR sp.student_code ILIKE $2 OR sp.full_name ILIKE $2)
           ORDER BY sp.student_code`,
          [actor.assignedCourseIds, pattern]
        );
        return jsonResponse(200, { status: "ok", data: res.rows });
      }

      await writeAuditLog({
        actorUserId: actor.userId,
        actorUsername: actor.username,
        eventType: "RECORD_ACCESS_REJECTED",
        targetResource: "student_profiles:list",
        result: "DENIED",
        details: { roles: actor.roles },
      });
      return jsonResponse(403, { status: "error", message: "Forbidden: Not authorized to list student records." });
    }

    if (method === "POST" && path === "/students") {
      if (!hasRole(actor, "REGISTRAR")) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "student_profiles:create",
          result: "DENIED",
          details: { roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden: Only Registrars can create student records." });
      }
      const body = studentRecordSchema.parse(await parseJsonBody(req));
      const res = await dbQuery(
        `INSERT INTO student_profiles (user_id, student_code, full_name, major, cohort, email, phone, address)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, user_id, student_code, full_name, major, cohort, email, phone, address, created_at`,
        [
          body.userId ?? null,
          body.studentCode,
          body.fullName,
          body.major,
          body.cohort,
          body.email,
          body.phone,
          body.address,
        ]
      );
      await writeAuditLog({
        actorUserId: actor.userId,
        actorUsername: actor.username,
        eventType: "STUDENT_RECORD_UPSERTED",
        targetResource: `student_profile:${res.rows[0].id}`,
        result: "SUCCESS",
        details: { action: "created", studentCode: body.studentCode },
      });
      return jsonResponse(201, { status: "ok", data: res.rows[0] });
    }

    // Match /students/:id, /students/:id/grades, /students/:id/contact, /students/:id/card
    if (segments[1] === "students" && segments[2]) {
      const studentId = parsePositiveId(segments[2], "student ID");
      const sub = segments[3] ?? "";

      const profileRes = await dbQuery<{
        id: number;
        user_id: number | null;
        student_code: string;
        full_name: string;
        major: string;
        cohort: string;
        email: string;
        phone: string;
        address: string;
        updated_at: string;
      }>(
        `SELECT id, user_id, student_code, full_name, major, cohort, email, phone, address, updated_at
         FROM student_profiles WHERE id = $1`,
        [studentId]
      );
      const profile = profileRes.rows[0];

      // Fetch enrolled courses for record-level Lecturer check
      const enrolledRes = profile
        ? await dbQuery<{ course_id: number }>(
            `SELECT course_id FROM enrollments WHERE student_id = $1`,
            [studentId]
          )
        : { rows: [] };
      const enrolledCourseIds = enrolledRes.rows.map((r) => r.course_id);

      // GET /api/students/:id
      if (method === "GET" && sub === "") {
        if (
          !profile ||
          !canViewStudentRecord(actor, {
            studentUserId: profile.user_id,
            enrolledCourseIds,
          })
        ) {
          await writeAuditLog({
            actorUserId: actor.userId,
            actorUsername: actor.username,
            eventType: "RECORD_ACCESS_REJECTED",
            targetResource: `student_profile:${studentId}`,
            result: "DENIED",
            details: { attemptedAction: "view_profile", roles: actor.roles },
          });
          return jsonResponse(403, { status: "error", message: "Forbidden: Access to this student record is denied." });
        }
        return jsonResponse(200, { status: "ok", data: profile });
      }

      // GET /api/students/:id/card — Server-rendered HTML with strict output encoding (XSS verification)
      if (method === "GET" && sub === "card") {
        if (
          !profile ||
          !canViewStudentRecord(actor, {
            studentUserId: profile.user_id,
            enrolledCourseIds,
          })
        ) {
          await writeAuditLog({
            actorUserId: actor.userId,
            actorUsername: actor.username,
            eventType: "RECORD_ACCESS_REJECTED",
            targetResource: `student_profile:${studentId}:card`,
            result: "DENIED",
            details: { attemptedAction: "view_profile_card", roles: actor.roles },
          });
          return htmlResponse(403, "<!doctype html><html><body><h1>403 Forbidden</h1></body></html>");
        }
        const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Student Record — ${escapeHtml(profile.student_code)}</title></head>
<body>
  <article data-student-id="${profile.id}">
    <h1>${escapeHtml(profile.full_name)} (${escapeHtml(profile.student_code)})</h1>
    <p class="major">Major: ${escapeHtml(profile.major)} — Cohort ${escapeHtml(profile.cohort)}</p>
    <p class="email">Email: ${escapeHtml(profile.email)}</p>
    <p class="phone">Phone: ${escapeHtml(profile.phone)}</p>
    <p class="address">Address: ${escapeHtml(profile.address)}</p>
  </article>
</body>
</html>`;
        return htmlResponse(200, html);
      }

      // GET /api/students/:id/grades
      if (method === "GET" && sub === "grades") {
        const canReadStudentGrades =
          profile &&
          (hasRole(actor, "REGISTRAR") ||
            (hasRole(actor, "STUDENT") && profile.user_id !== null && profile.user_id === actor.userId));

        if (!canReadStudentGrades) {
          await writeAuditLog({
            actorUserId: actor.userId,
            actorUsername: actor.username,
            eventType: "RECORD_ACCESS_REJECTED",
            targetResource: `student_profile:${studentId}:grades`,
            result: "DENIED",
            details: { attemptedAction: "view_student_grades", roles: actor.roles },
          });
          return jsonResponse(403, { status: "error", message: "Forbidden: Not authorized to view these grades." });
        }

        const gradesRes = await dbQuery(
          `SELECT e.id AS enrollment_id, c.id AS course_id, c.course_code, c.title AS course_title,
                  c.credits, c.semester, g.midterm_score, g.final_score, g.total_score, g.letter_grade, g.updated_at
           FROM enrollments e
           JOIN courses c ON c.id = e.course_id
           LEFT JOIN grades g ON g.enrollment_id = e.id
           WHERE e.student_id = $1
           ORDER BY c.course_code`,
          [studentId]
        );
        return jsonResponse(200, { status: "ok", data: gradesRes.rows });
      }

      // PATCH /api/students/:id/contact
      if (method === "PATCH" && sub === "contact") {
        if (!profile || !canUpdateStudentContact(actor, profile.user_id)) {
          await writeAuditLog({
            actorUserId: actor.userId,
            actorUsername: actor.username,
            eventType: "RECORD_ACCESS_REJECTED",
            targetResource: `student_profile:${studentId}:contact`,
            result: "DENIED",
            details: { attemptedAction: "update_contact", roles: actor.roles },
          });
          return jsonResponse(403, { status: "error", message: "Forbidden: Cannot modify another student's contact information." });
        }
        const body = contactUpdateSchema.parse(await parseJsonBody(req));
        const updated = await dbQuery(
          `UPDATE student_profiles
           SET email = $1, phone = $2, address = $3, updated_at = NOW()
           WHERE id = $4
           RETURNING id, user_id, student_code, full_name, major, cohort, email, phone, address, updated_at`,
          [body.email, body.phone, body.address, studentId]
        );
        return jsonResponse(200, { status: "ok", data: updated.rows[0] });
      }

      // PUT /api/students/:id — Registrar updates student academic record
      if (method === "PUT" && sub === "") {
        if (!hasRole(actor, "REGISTRAR")) {
          await writeAuditLog({
            actorUserId: actor.userId,
            actorUsername: actor.username,
            eventType: "RECORD_ACCESS_REJECTED",
            targetResource: `student_profile:${studentId}`,
            result: "DENIED",
            details: { attemptedAction: "update_student_record", roles: actor.roles },
          });
          return jsonResponse(403, { status: "error", message: "Forbidden: Only Registrars can update student academic records." });
        }
        if (!profile) {
          return jsonResponse(404, { status: "error", message: "Student profile not found." });
        }
        const body = studentRecordSchema.parse(await parseJsonBody(req));
        const updated = await dbQuery(
          `UPDATE student_profiles
           SET student_code = $1, full_name = $2, major = $3, cohort = $4,
               email = $5, phone = $6, address = $7, updated_at = NOW()
           WHERE id = $8
           RETURNING id, user_id, student_code, full_name, major, cohort, email, phone, address, updated_at`,
          [
            body.studentCode,
            body.fullName,
            body.major,
            body.cohort,
            body.email,
            body.phone,
            body.address,
            studentId,
          ]
        );
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "STUDENT_RECORD_UPSERTED",
          targetResource: `student_profile:${studentId}`,
          result: "SUCCESS",
          details: { action: "updated", studentCode: body.studentCode },
        });
        return jsonResponse(200, { status: "ok", data: updated.rows[0] });
      }
    }

    // 8. Courses & Lecturer Grading Routes (/courses...)
    if (method === "GET" && path === "/courses") {
      if (hasRole(actor, "REGISTRAR") || hasRole(actor, "SECURITY_AUDITOR") || hasRole(actor, "STUDENT")) {
        const res = await dbQuery(
          `SELECT c.id, c.course_code, c.title, c.credits, c.semester,
                  COALESCE(
                    json_agg(
                      json_build_object('userId', u.id, 'username', u.username, 'fullName', u.full_name)
                    ) FILTER (WHERE u.id IS NOT NULL),
                    '[]'::json
                  ) AS lecturers
           FROM courses c
           LEFT JOIN course_lecturers cl ON cl.course_id = c.id
           LEFT JOIN users u ON u.id = cl.lecturer_user_id
           GROUP BY c.id
           ORDER BY c.course_code`
        );
        return jsonResponse(200, { status: "ok", data: res.rows });
      }

      if (hasRole(actor, "LECTURER")) {
        const res = await dbQuery(
          `SELECT c.id, c.course_code, c.title, c.credits, c.semester,
                  (cl.lecturer_user_id IS NOT NULL) AS is_assigned
           FROM courses c
           LEFT JOIN course_lecturers cl ON cl.course_id = c.id AND cl.lecturer_user_id = $1
           ORDER BY c.course_code`,
          [actor.userId]
        );
        return jsonResponse(200, { status: "ok", data: res.rows });
      }

      await writeAuditLog({
        actorUserId: actor.userId,
        actorUsername: actor.username,
        eventType: "RECORD_ACCESS_REJECTED",
        targetResource: "courses:list",
        result: "DENIED",
        details: { roles: actor.roles },
      });
      return jsonResponse(403, { status: "error", message: "Forbidden: System Administrators do not automatically receive access to academic records." });
    }

    if (method === "POST" && path === "/courses/assign-lecturer") {
      if (!hasRole(actor, "REGISTRAR")) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "course_lecturers:assign",
          result: "DENIED",
          details: { roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden: Only Registrars can assign lecturers to courses." });
      }
      const body = lecturerAssignSchema.parse(await parseJsonBody(req));
      await dbQuery(
        `INSERT INTO course_lecturers (course_id, lecturer_user_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [body.courseId, body.lecturerUserId]
      );
      return jsonResponse(200, { status: "ok" });
    }

    if (segments[1] === "courses" && segments[2]) {
      const courseId = parsePositiveId(segments[2], "course ID");
      const sub = segments[3] ?? "";

      // GET /api/courses/:courseId/roster (or /grades)
      if (method === "GET" && (sub === "roster" || sub === "grades")) {
        if (!canViewCourseRosterOrGrades(actor, courseId)) {
          await writeAuditLog({
            actorUserId: actor.userId,
            actorUsername: actor.username,
            eventType: "RECORD_ACCESS_REJECTED",
            targetResource: `course:${courseId}:${sub}`,
            result: "DENIED",
            details: { roles: actor.roles, assignedCourseIds: actor.assignedCourseIds },
          });
          return jsonResponse(403, {
            status: "error",
            message: "Forbidden: Not authorized to view roster or grades for this course.",
          });
        }
        const rosterRes = await dbQuery(
          `SELECT e.id AS enrollment_id, sp.id AS student_id, sp.user_id AS student_user_id,
                  sp.student_code, sp.full_name, sp.major, sp.email,
                  g.id AS grade_id, g.midterm_score, g.final_score, g.total_score, g.letter_grade, g.updated_at
           FROM enrollments e
           JOIN student_profiles sp ON sp.id = e.student_id
           LEFT JOIN grades g ON g.enrollment_id = e.id
           WHERE e.course_id = $1
           ORDER BY sp.student_code`,
          [courseId]
        );
        return jsonResponse(200, { status: "ok", data: rosterRes.rows });
      }

      // POST /api/courses/:courseId/grades
      if (method === "POST" && sub === "grades") {
        const body = await parseJsonBody(req);
        return await handleGradeUpsert(actor, body, courseId);
      }
    }

    // 9. Enrollments Routes (/enrollments) — Registrar Only
    if (method === "GET" && path === "/enrollments") {
      if (!hasRole(actor, "REGISTRAR")) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "enrollments:list",
          result: "DENIED",
          details: { roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden: Registrar role required." });
      }
      const res = await dbQuery(
        `SELECT e.id, e.student_id, sp.student_code, sp.full_name AS student_name,
                e.course_id, c.course_code, c.title AS course_title, c.semester, e.enrolled_at,
                g.midterm_score, g.final_score, g.total_score, g.letter_grade
         FROM enrollments e
         JOIN student_profiles sp ON sp.id = e.student_id
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN grades g ON g.enrollment_id = e.id
         ORDER BY c.course_code, sp.student_code`
      );
      return jsonResponse(200, { status: "ok", data: res.rows });
    }

    if (method === "POST" && path === "/enrollments") {
      if (!hasRole(actor, "REGISTRAR")) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "enrollments:create",
          result: "DENIED",
          details: { roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden: Only Registrars can manage enrollments." });
      }
      const body = enrollmentCreateSchema.parse(await parseJsonBody(req));
      const exists = await dbQuery(
        `SELECT id FROM enrollments WHERE student_id = $1 AND course_id = $2`,
        [body.studentId, body.courseId]
      );
      if (exists.rows[0]) {
        return jsonResponse(409, { status: "error", message: "Student is already enrolled in this course." });
      }
      const inserted = await dbQuery(
        `INSERT INTO enrollments (student_id, course_id, enrolled_by)
         VALUES ($1, $2, $3)
         RETURNING id, student_id, course_id, enrolled_at`,
        [body.studentId, body.courseId, actor.userId]
      );
      await writeAuditLog({
        actorUserId: actor.userId,
        actorUsername: actor.username,
        eventType: "ENROLLMENT_CREATED",
        targetResource: `enrollment:${inserted.rows[0].id}`,
        result: "SUCCESS",
        details: { studentId: body.studentId, courseId: body.courseId },
      });
      return jsonResponse(201, { status: "ok", data: inserted.rows[0] });
    }

    if (method === "DELETE" && segments[1] === "enrollments" && segments[2]) {
      if (!hasRole(actor, "REGISTRAR")) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: `enrollment:${segments[2]}`,
          result: "DENIED",
          details: { roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden: Only Registrars can delete enrollments." });
      }
      const enrollmentId = parsePositiveId(segments[2], "enrollment ID");
      const gradeExists = await dbQuery(`SELECT id FROM grades WHERE enrollment_id = $1`, [enrollmentId]);
      if (gradeExists.rows[0]) {
        return jsonResponse(409, {
          status: "error",
          message: "Cannot remove enrollment that already has a recorded grade.",
        });
      }
      await dbQuery(`DELETE FROM enrollments WHERE id = $1`, [enrollmentId]);
      await writeAuditLog({
        actorUserId: actor.userId,
        actorUsername: actor.username,
        eventType: "ENROLLMENT_REMOVED",
        targetResource: `enrollment:${enrollmentId}`,
        result: "SUCCESS",
        details: {},
      });
      return jsonResponse(200, { status: "ok" });
    }

    // 10. Direct Grades Routes (/grades)
    if (method === "GET" && path === "/grades") {
      if (!hasRole(actor, "REGISTRAR")) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "grades:all",
          result: "DENIED",
          details: { roles: actor.roles },
        });
        return jsonResponse(403, {
          status: "error",
          message: "Forbidden: Not authorized to view system-wide grades.",
        });
      }
      const res = await dbQuery(
        `SELECT g.id, e.id AS enrollment_id, sp.student_code, sp.full_name AS student_name,
                c.course_code, c.title AS course_title, g.midterm_score, g.final_score,
                g.total_score, g.letter_grade, u.username AS updated_by_username, g.updated_at
         FROM enrollments e
         JOIN student_profiles sp ON sp.id = e.student_id
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN grades g ON g.enrollment_id = e.id
         LEFT JOIN users u ON u.id = g.updated_by
         ORDER BY c.course_code, sp.student_code`
      );
      return jsonResponse(200, { status: "ok", data: res.rows });
    }

    if (method === "POST" && path === "/grades") {
      const body = await parseJsonBody(req);
      return await handleGradeUpsert(actor, body);
    }

    // 11. Security Auditor Routes (/audit/logs, /audit/rbac-config)
    if (method === "GET" && path === "/audit/logs") {
      if (!hasRole(actor, "SECURITY_AUDITOR")) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "audit_logs",
          result: "DENIED",
          details: { roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden: Security Auditor role required." });
      }
      const eventFilter = (url.searchParams.get("eventType") ?? "").trim().slice(0, 64);
      const resultFilter = (url.searchParams.get("result") ?? "").trim().slice(0, 16);
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || "150"), 1), 500);

      const res = await dbQuery(
        `SELECT id, created_at, actor_user_id, actor_username, event_type, target_resource, result, details
         FROM audit_logs
         WHERE ($1 = '' OR event_type = $1)
           AND ($2 = '' OR result = $2)
         ORDER BY id DESC
         LIMIT $3`,
        [eventFilter, resultFilter, limit]
      );
      return jsonResponse(200, { status: "ok", data: res.rows });
    }

    if (method === "GET" && path === "/audit/rbac-config") {
      if (!hasRole(actor, "SECURITY_AUDITOR") && !hasRole(actor, "SYSTEM_ADMIN")) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: "rbac_config",
          result: "DENIED",
          details: { roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden." });
      }

      const [rolesRes, assignmentsRes] = await Promise.all([
        dbQuery(`SELECT id, name, description FROM roles ORDER BY id`),
        dbQuery(
          `SELECT u.id AS user_id, u.username, u.full_name, u.is_active,
                  COALESCE(array_agg(r.name ORDER BY r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
           FROM users u
           LEFT JOIN user_roles ur ON ur.user_id = u.id
           LEFT JOIN roles r ON r.id = ur.role_id
           GROUP BY u.id
           ORDER BY u.id`
        ),
      ]);

      return jsonResponse(200, {
        status: "ok",
        data: {
          roles: rolesRes.rows,
          assignments: assignmentsRes.rows,
          accessControlMatrix: ACCESS_CONTROL_MATRIX_SUMMARY,
          staticSodConflicts: STATIC_SOD_CONFLICTS,
        },
      });
    }

    // 12. System Administrator Routes (/admin/users...)
    if (segments[1] === "admin") {
      if (!hasRole(actor, "SYSTEM_ADMIN")) {
        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "RECORD_ACCESS_REJECTED",
          targetResource: `admin:${segments.slice(2).join("/") || "root"}`,
          result: "DENIED",
          details: { roles: actor.roles },
        });
        return jsonResponse(403, { status: "error", message: "Forbidden: System Administrator role required." });
      }

      // GET /api/admin/users — never selects password_hash!
      if (method === "GET" && path === "/admin/users") {
        const res = await dbQuery(
          `SELECT u.id, u.username, u.full_name, u.is_active, u.created_at,
                  COALESCE(array_agg(r.name ORDER BY r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
           FROM users u
           LEFT JOIN user_roles ur ON ur.user_id = u.id
           LEFT JOIN roles r ON r.id = ur.role_id
           GROUP BY u.id
           ORDER BY u.id`
        );
        return jsonResponse(200, { status: "ok", data: res.rows, availableRoles: ALL_ROLES });
      }

      // POST /api/admin/users — Create user account + initial roles
      if (method === "POST" && path === "/admin/users") {
        const body = userCreateSchema.parse(await parseJsonBody(req));
        const uniqueRoles = Array.from(new Set(body.roles));

        // Check static SoD conflicts within initial role set
        for (let i = 0; i < uniqueRoles.length; i++) {
          const conflict = checkStaticRoleConflict(
            uniqueRoles.filter((_, idx) => idx !== i),
            uniqueRoles[i]
          );
          if (conflict) {
            return jsonResponse(409, { status: "error", message: conflict });
          }
        }

        const existing = await dbQuery(`SELECT id FROM users WHERE username = $1`, [body.username]);
        if (existing.rows[0]) {
          return jsonResponse(409, { status: "error", message: "Username already exists." });
        }

        const passwordHash = await hashPassword(body.password);
        const created = await dbQuery<{ id: number; username: string; full_name: string; is_active: boolean }>(
          `INSERT INTO users (username, password_hash, full_name, is_active)
           VALUES ($1, $2, $3, TRUE)
           RETURNING id, username, full_name, is_active`,
          [body.username, passwordHash, body.fullName]
        );
        const newUser = created.rows[0];

        for (const roleName of uniqueRoles) {
          await dbQuery(
            `INSERT INTO user_roles (user_id, role_id, assigned_by)
             SELECT $1, r.id, $2 FROM roles r WHERE r.name = $3`,
            [newUser.id, actor.userId, roleName]
          );
        }

        await writeAuditLog({
          actorUserId: actor.userId,
          actorUsername: actor.username,
          eventType: "USER_CREATED",
          targetResource: `user:${newUser.id}`,
          result: "SUCCESS",
          details: { createdUsername: newUser.username, assignedRoles: uniqueRoles },
        });

        return jsonResponse(201, {
          status: "ok",
          data: { ...newUser, roles: uniqueRoles },
        });
      }

      // Admin actions on specific user: /api/admin/users/:id/...
      if (segments[2] === "users" && segments[3]) {
        const targetUserId = parsePositiveId(segments[3], "user ID");
        const action = segments[4] ?? "";

        const targetRes = await dbQuery<{ id: number; username: string; is_active: boolean }>(
          `SELECT id, username, is_active FROM users WHERE id = $1`,
          [targetUserId]
        );
        const targetUser = targetRes.rows[0];
        if (!targetUser) {
          return jsonResponse(404, { status: "error", message: "User not found." });
        }

        // PATCH /api/admin/users/:id/status
        if (method === "PATCH" && action === "status") {
          const body = userStatusSchema.parse(await parseJsonBody(req));
          if (!body.isActive && targetUserId === actor.userId) {
            return jsonResponse(400, { status: "error", message: "Administrators cannot disable their own account." });
          }

          await dbQuery(
            `UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2`,
            [body.isActive, targetUserId]
          );

          if (!body.isActive) {
            // Immediately revoke all active sessions of disabled account
            await dbQuery(`DELETE FROM sessions WHERE user_id = $1`, [targetUserId]);
          }

          await writeAuditLog({
            actorUserId: actor.userId,
            actorUsername: actor.username,
            eventType: body.isActive ? "USER_ENABLED" : "USER_DISABLED",
            targetResource: `user:${targetUserId}`,
            result: "SUCCESS",
            details: { targetUsername: targetUser.username, isActive: body.isActive },
          });

          return jsonResponse(200, { status: "ok", data: { id: targetUserId, isActive: body.isActive } });
        }

        // POST /api/admin/users/:id/roles — Assign role
        if (method === "POST" && action === "roles") {
          const body = roleAssignSchema.parse(await parseJsonBody(req));
          const currentRolesRes = await dbQuery<{ name: RoleName }>(
            `SELECT r.name FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1`,
            [targetUserId]
          );
          const currentRoles = currentRolesRes.rows.map((r) => r.name);

          if (currentRoles.includes(body.role)) {
            return jsonResponse(200, { status: "ok", data: { roles: currentRoles } });
          }

          const conflict = checkStaticRoleConflict(currentRoles, body.role);
          if (conflict) {
            return jsonResponse(409, { status: "error", message: conflict });
          }

          await dbQuery(
            `INSERT INTO user_roles (user_id, role_id, assigned_by)
             SELECT $1, r.id, $2 FROM roles r WHERE r.name = $3
             ON CONFLICT DO NOTHING`,
            [targetUserId, actor.userId, body.role]
          );

          await writeAuditLog({
            actorUserId: actor.userId,
            actorUsername: actor.username,
            eventType: "ROLE_ASSIGNED",
            targetResource: `user:${targetUserId}`,
            result: "SUCCESS",
            details: { targetUsername: targetUser.username, role: body.role },
          });

          return jsonResponse(200, {
            status: "ok",
            data: { roles: [...currentRoles, body.role] },
          });
        }

        // DELETE /api/admin/users/:id/roles/:role — Remove role
        if (method === "DELETE" && action === "roles" && segments[5]) {
          const roleToRemove = roleEnumSchema.parse(segments[5]);
          if (targetUserId === actor.userId && roleToRemove === "SYSTEM_ADMIN") {
            return jsonResponse(400, {
              status: "error",
              message: "Administrators cannot remove their own SYSTEM_ADMIN role.",
            });
          }

          await dbQuery(
            `DELETE FROM user_roles
             WHERE user_id = $1 AND role_id = (SELECT id FROM roles WHERE name = $2)`,
            [targetUserId, roleToRemove]
          );

          await writeAuditLog({
            actorUserId: actor.userId,
            actorUsername: actor.username,
            eventType: "ROLE_REMOVED",
            targetResource: `user:${targetUserId}`,
            result: "SUCCESS",
            details: { targetUsername: targetUser.username, role: roleToRemove },
          });

          return jsonResponse(200, { status: "ok" });
        }
      }
    }

    // Default-Deny Fallback for Unknown Routes / Methods
    return jsonResponse(404, { status: "error", message: "Requested resource or operation not found." });
  } catch (err) {
    if (err instanceof ZodError) {
      const firstIssue = err.issues[0];
      return jsonResponse(400, {
        status: "error",
        message: `Validation error: ${firstIssue?.path.join(".") || "input"} — ${firstIssue?.message || "Invalid value"}`,
      });
    }
    if (err instanceof HttpError) {
      return jsonResponse(err.status, { status: "error", message: err.message });
    }

    // Safe generic error handler: NEVER expose stack traces, SQL statements, or DB config
    console.error("[URS Internal Error]", err instanceof Error ? err.message : "Unknown error");
    return jsonResponse(500, {
      status: "error",
      message: "An unexpected internal error occurred.",
    });
  }
}
