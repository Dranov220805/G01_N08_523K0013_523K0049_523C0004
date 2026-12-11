-- ============================================================================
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
  (1, 'student1', '$argon2id$v=19$m=19456,t=2,p=1$rj+y0C+T/ngtq8Etspkrow$rcpztCm+7DgTfGaozcCBtfcWFCIEQK8Cd/3Y4eh+9n4', 'Nguyen Minh An', TRUE),
  (2, 'student2', '$argon2id$v=19$m=19456,t=2,p=1$s7HPBB+tYcn/pAFitVPDjw$bNWC1KGwpRy+jLv/KnWOmY6cChsM6ntLFCQ9sgNtdeA', 'Tran Thao Vy', TRUE),
  (3, 'disabled_student', '$argon2id$v=19$m=19456,t=2,p=1$Zbc6OgcGM2kJAabNgWoiRg$BiYUsW994spMb/UFqaUEMqzkrQZ46cubVzhguuymgPQ', 'Le Quoc Bao', FALSE),
  (4, 'lecturer1', '$argon2id$v=19$m=19456,t=2,p=1$yXEs5ny6Ql1hVwoIJOYbfw$+/LZ9AaJpbOvgNsAoqwkhdskbEOELsVmPbEM236M9hw', 'Dr. Pham Hoang Nam', TRUE),
  (5, 'lecturer2', '$argon2id$v=19$m=19456,t=2,p=1$Vm7kbwjxeYecxTlBSGy94g$VhRoONjh6Bozdh93QZC9PlgDtP43vALAc+d86Qo4SAg', 'Dr. Vo Thi Mai', TRUE),
  (6, 'registrar1', '$argon2id$v=19$m=19456,t=2,p=1$d3Ocecm6bnviJ02mTQQPsw$61dZ3Od5zi9xb0lSrpbH63lGDKyELRlKrDhdhYq54YY', 'Dang Thanh Tung', TRUE),
  (7, 'auditor1', '$argon2id$v=19$m=19456,t=2,p=1$RyUf6I8R+acWdO7L6RZyJw$2jdnRsGVD42kKpAQP7LyZ5Lcnll28S1yH1vkYhs/kZY', 'Bui Khanh Linh', TRUE),
  (8, 'admin1', '$argon2id$v=19$m=19456,t=2,p=1$uQemtsNhHFle98aEkpdagQ$jKh5EeyF0WuM3KolJCV3vASeNXiwJ4BM9xDdinADYD4', 'Hoang Gia Huy', TRUE),
  (9, 'dual_admin_lec', '$argon2id$v=19$m=19456,t=2,p=1$iUMzcEpccWOXYxNUfLpXOg$s7uhgufJmZ/HL2UCV+StcTMdkJHOhj3h4DAz72qIAj4', 'Dr. Ngo Minh Quan', TRUE),
  (10, 'ta_student', '$argon2id$v=19$m=19456,t=2,p=1$AF3btVcp8mBNOdDHoL8h3A$wOm/2d1BK7SOpg5x5dYu2vuB92LFmGriamHypG3aZGs', 'Doan Gia Han', TRUE);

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
