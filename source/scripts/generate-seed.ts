import fs from "node:fs";
import path from "node:path";
import argon2 from "argon2";

const ARGON2_OPTS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

async function main() {
  const accounts = [
    { id: 1, username: "student1", pass: "Student1@2026!", fullName: "Nguyen Minh An", active: true },
    { id: 2, username: "student2", pass: "Student2@2026!", fullName: "Tran Thao Vy", active: true },
    { id: 3, username: "disabled_student", pass: "Disabled@2026!", fullName: "Le Quoc Bao", active: false },
    { id: 4, username: "lecturer1", pass: "Lecturer1@2026!", fullName: "Dr. Pham Hoang Nam", active: true },
    { id: 5, username: "lecturer2", pass: "Lecturer2@2026!", fullName: "Dr. Vo Thi Mai", active: true },
    { id: 6, username: "registrar1", pass: "Registrar1@2026!", fullName: "Dang Thanh Tung", active: true },
    { id: 7, username: "auditor1", pass: "Auditor1@2026!", fullName: "Bui Khanh Linh", active: true },
    { id: 8, username: "admin1", pass: "Admin1@2026!", fullName: "Hoang Gia Huy", active: true },
    { id: 9, username: "dual_admin_lec", pass: "DualRole@2026!", fullName: "Dr. Ngo Minh Quan", active: true },
    { id: 10, username: "ta_student", pass: "TaStudent@2026!", fullName: "Doan Gia Han", active: true },
  ];

  const userRows: string[] = [];
  for (const acc of accounts) {
    const hash = await argon2.hash(acc.pass, ARGON2_OPTS);
    userRows.push(
      `  (${acc.id}, '${acc.username}', '${hash}', '${acc.fullName}', ${acc.active ? "TRUE" : "FALSE"})`
    );
  }

  const sql = `-- ============================================================================
-- University Records System (URS) — Seed Data
-- All passwords hashed using Argon2id (m=19456 KiB, t=2, p=1, random 16B salt).
-- Zero plaintext passwords appear in the database.
-- ============================================================================

-- Clear operational tables only (audit_logs is strictly append-only)
TRUNCATE TABLE grades, enrollments, course_lecturers, courses, student_profiles, sessions, user_roles, roles, users RESTART IDENTITY CASCADE;

-- 1. Roles
INSERT INTO roles (id, name, description) VALUES
  (1, 'STUDENT', 'View own profile, enrollment, and grades; update own contact information'),
  (2, 'LECTURER', 'View students enrolled in assigned courses; create and update grades for assigned courses'),
  (3, 'REGISTRAR', 'Create and update student records; manage enrollment; view grades; cannot modify grades'),
  (4, 'SECURITY_AUDITOR', 'Read audit logs and access-control configuration; cannot modify academic data'),
  (5, 'SYSTEM_ADMIN', 'Manage user accounts and role assignments; cannot view or modify grades unless separately authorized');

SELECT setval('roles_id_seq', 5, true);

-- 2. Users (Argon2id Password Hashes Only)
INSERT INTO users (id, username, password_hash, full_name, is_active) VALUES
${userRows.join(",\n")};

SELECT setval('users_id_seq', 10, true);

-- 3. Role Assignments (Including Multi-Role Accounts #9 and #10)
INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES
  (1, 1, 8),   -- student1 -> STUDENT
  (2, 1, 8),   -- student2 -> STUDENT
  (3, 1, 8),   -- disabled_student -> STUDENT
  (4, 2, 8),   -- lecturer1 -> LECTURER
  (5, 2, 8),   -- lecturer2 -> LECTURER
  (6, 3, 8),   -- registrar1 -> REGISTRAR
  (7, 4, 8),   -- auditor1 -> SECURITY_AUDITOR
  (8, 5, 8),   -- admin1 -> SYSTEM_ADMIN
  (9, 5, 8),   -- dual_admin_lec -> SYSTEM_ADMIN
  (9, 2, 8),   -- dual_admin_lec -> LECTURER (scoped strictly to CS101)
  (10, 1, 8),  -- ta_student -> STUDENT
  (10, 2, 8);  -- ta_student -> LECTURER (dynamic SoD blocks self-grading)

-- 4. Student Profiles
INSERT INTO student_profiles (id, user_id, student_code, full_name, major, cohort, email, phone, address) VALUES
  (1, 1, 'SV2026001', 'Nguyen Minh An', 'Information Security', '2026', 'an.nguyen@student.tdtu.edu.vn', '0901234567', '19 Nguyen Huu Tho, District 7, HCMC'),
  (2, 2, 'SV2026002', 'Tran Thao Vy', 'Software Engineering', '2026', 'vy.tran@student.tdtu.edu.vn', '0902345678', '45 Le Loi, District 1, HCMC'),
  (3, 10, 'SV2026003', 'Doan Gia Han', 'Computer Science', '2026', 'han.doan@student.tdtu.edu.vn', '0903456789', 'Tan Phong Ward, District 7, HCMC');

SELECT setval('student_profiles_id_seq', 3, true);

-- 5. Courses
INSERT INTO courses (id, course_code, title, credits, semester) VALUES
  (1, 'CS101', 'Introduction to Information Security', 3, 'HK1 2026-2027'),
  (2, 'CS202', 'Database Systems and Security', 4, 'HK1 2026-2027'),
  (3, 'CS303', 'Secure Software Development', 3, 'HK1 2026-2027');

SELECT setval('courses_id_seq', 3, true);

-- 6. Course Lecturer Assignments
INSERT INTO course_lecturers (course_id, lecturer_user_id) VALUES
  (1, 4),   -- CS101 -> lecturer1
  (1, 9),   -- CS101 -> dual_admin_lec
  (1, 10),  -- CS101 -> ta_student
  (2, 5),   -- CS202 -> lecturer2 (NOT lecturer1 or dual_admin_lec)
  (3, 5);   -- CS303 -> lecturer2

-- 7. Course Enrollments
INSERT INTO enrollments (id, student_id, course_id, enrolled_by) VALUES
  (1, 1, 1, 6),  -- student1 in CS101
  (2, 2, 1, 6),  -- student2 in CS101
  (3, 2, 2, 6),  -- student2 in CS202
  (4, 3, 1, 6);  -- ta_student in CS101

SELECT setval('enrollments_id_seq', 4, true);

-- 8. Initial Grades
INSERT INTO grades (id, enrollment_id, midterm_score, final_score, letter_grade, updated_by) VALUES
  (1, 1, 8.00, 8.50, 'B+', 4),
  (2, 2, 7.50, 8.00, 'B+', 4),
  (3, 3, 9.00, 9.00, 'A', 5),
  (4, 4, 8.50, 8.50, 'A', 4);

SELECT setval('grades_id_seq', 4, true);

-- 9. Initial Audit Entry
INSERT INTO audit_logs (actor_user_id, actor_username, event_type, target_resource, result, details) VALUES
  (8, 'admin1', 'ROLE_ASSIGNED', 'system:bootstrap', 'SUCCESS', '{"note":"Initial RBAC roles and Argon2id accounts provisioned"}'::jsonb);
`;

  const outPath = path.resolve(__dirname, "..", "..", "database", "seed-data.sql");
  fs.writeFileSync(outPath, sql.replace(/\r\n/g, "\n"), "utf8");
  console.log("Generated seed-data.sql successfully at", outPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
