import type { AuthenticatedActor } from "./auth";

export const ALL_ROLES = [
  "STUDENT",
  "LECTURER",
  "REGISTRAR",
  "SECURITY_AUDITOR",
  "SYSTEM_ADMIN",
] as const;

export type RoleName = (typeof ALL_ROLES)[number];

/**
 * Static Separation-of-Duties (SoD) conflict rules enforced when assigning roles.
 */
export const STATIC_SOD_CONFLICTS: ReadonlyArray<{
  roleA: RoleName;
  roleB: RoleName;
  reason: string;
}> = [
  {
    roleA: "SYSTEM_ADMIN",
    roleB: "SECURITY_AUDITOR",
    reason:
      "Separation of Duties conflict: System Administrators cannot hold Security Auditor privileges to audit their own administrative actions.",
  },
  {
    roleA: "REGISTRAR",
    roleB: "LECTURER",
    reason:
      "Separation of Duties conflict: Registrars who manage enrollments cannot simultaneously hold Lecturer grading privileges.",
  },
];

export function checkStaticRoleConflict(
  existingRoles: readonly RoleName[],
  candidateRole: RoleName
): string | null {
  for (const conflict of STATIC_SOD_CONFLICTS) {
    if (
      (candidateRole === conflict.roleA && existingRoles.includes(conflict.roleB)) ||
      (candidateRole === conflict.roleB && existingRoles.includes(conflict.roleA))
    ) {
      return conflict.reason;
    }
  }
  return null;
}

export function hasRole(actor: AuthenticatedActor, role: RoleName): boolean {
  return actor.roles.includes(role);
}

export function hasAnyRole(actor: AuthenticatedActor, roles: readonly RoleName[]): boolean {
  return roles.some((r) => actor.roles.includes(r));
}

export function computeLetterGrade(midterm: number, finalScore: number): string {
  const total = Math.round((midterm * 0.4 + finalScore * 0.6) * 100) / 100;
  if (total >= 8.5) return "A";
  if (total >= 7.8) return "B+";
  if (total >= 7.0) return "B";
  if (total >= 6.3) return "C+";
  if (total >= 5.5) return "C";
  if (total >= 4.8) return "D+";
  if (total >= 4.0) return "D";
  return "F";
}

/**
 * Policy: Can actor view a specific student's profile or grades?
 * - REGISTRAR: Allowed for all students.
 * - STUDENT: Allowed ONLY when studentProfile.user_id === actor.userId.
 * - LECTURER: Allowed ONLY when student is enrolled in at least one course assigned to actor.
 * - SYSTEM_ADMIN / SECURITY_AUDITOR (without one of the above): Denied (default-deny).
 */
export function canViewStudentRecord(
  actor: AuthenticatedActor,
  target: { studentUserId: number | null; enrolledCourseIds: readonly number[] }
): boolean {
  if (hasRole(actor, "REGISTRAR")) return true;
  if (hasRole(actor, "STUDENT") && target.studentUserId !== null && target.studentUserId === actor.userId) {
    return true;
  }
  if (
    hasRole(actor, "LECTURER") &&
    target.enrolledCourseIds.some((cid) => actor.assignedCourseIds.includes(cid))
  ) {
    return true;
  }
  return false;
}

/**
 * Policy: Can actor update contact info (email, phone, address) on a student profile?
 * - STUDENT: Allowed ONLY on own profile (targetUserId === actor.userId).
 * - REGISTRAR: Allowed.
 * - All others: Denied.
 */
export function canUpdateStudentContact(
  actor: AuthenticatedActor,
  targetUserId: number | null
): boolean {
  if (hasRole(actor, "REGISTRAR")) return true;
  if (hasRole(actor, "STUDENT") && targetUserId !== null && targetUserId === actor.userId) {
    return true;
  }
  return false;
}

/**
 * Policy: Can actor create or modify grades for a given enrollment?
 * - Must hold LECTURER role.
 * - Dynamic SoD: Cannot grade oneself (enrollment.studentUserId !== actor.userId).
 * - Record scope: Course must be assigned to actor (actor.assignedCourseIds.includes(courseId)).
 * - Registrar, Student, Security Auditor, and System Administrator are explicitly denied.
 */
export function evaluateGradeModificationPolicy(
  actor: AuthenticatedActor,
  enrollment: { courseId: number; studentUserId: number | null }
): { allowed: true } | { allowed: false; reason: string } {
  if (!hasRole(actor, "LECTURER")) {
    return { allowed: false, reason: "Role is not authorized to create or modify grades." };
  }
  if (enrollment.studentUserId !== null && enrollment.studentUserId === actor.userId) {
    return {
      allowed: false,
      reason: "Separation of Duties violation: Lecturers cannot modify their own student grades.",
    };
  }
  if (!actor.assignedCourseIds.includes(enrollment.courseId)) {
    return {
      allowed: false,
      reason: "Lecturer is not assigned to the target course.",
    };
  }
  return { allowed: true };
}

/**
 * Policy: Can actor view roster / grades for a course?
 * - REGISTRAR: Allowed for all courses.
 * - LECTURER: Allowed ONLY for assigned courses.
 * - All others (including SYSTEM_ADMIN without Lecturer/Registrar): Denied.
 */
export function canViewCourseRosterOrGrades(
  actor: AuthenticatedActor,
  courseId: number
): boolean {
  if (hasRole(actor, "REGISTRAR")) return true;
  if (hasRole(actor, "LECTURER") && actor.assignedCourseIds.includes(courseId)) return true;
  return false;
}

export const ACCESS_CONTROL_MATRIX_SUMMARY = [
  { resource: "Own Profile & Grades", operation: "READ", student: "Allow (Own)", lecturer: "N/A", registrar: "N/A", auditor: "N/A", admin: "N/A" },
  { resource: "Own Contact Info", operation: "UPDATE", student: "Allow (Own)", lecturer: "N/A", registrar: "Allow", auditor: "Deny", admin: "Deny" },
  { resource: "Student Academic Records", operation: "CREATE / UPDATE", student: "Deny", lecturer: "Deny", registrar: "Allow", auditor: "Deny", admin: "Deny" },
  { resource: "Course Roster & Grades", operation: "READ", student: "Deny (Other)", lecturer: "Allow (Assigned Course)", registrar: "Allow", auditor: "Deny", admin: "Deny" },
  { resource: "Course Enrollments", operation: "CREATE / DELETE", student: "Deny", lecturer: "Deny", registrar: "Allow", auditor: "Deny", admin: "Deny" },
  { resource: "Grades", operation: "CREATE / UPDATE", student: "Deny", lecturer: "Allow (Assigned Course, Not Self)", registrar: "Deny", auditor: "Deny", admin: "Deny" },
  { resource: "Security Audit Logs", operation: "READ", student: "Deny", lecturer: "Deny", registrar: "Deny", auditor: "Allow", admin: "Deny" },
  { resource: "Security Audit Logs", operation: "UPDATE / DELETE", student: "Deny", lecturer: "Deny", registrar: "Deny", auditor: "Deny", admin: "Deny" },
  { resource: "User Accounts & Roles", operation: "CREATE / ASSIGN / DISABLE", student: "Deny", lecturer: "Deny", registrar: "Deny", auditor: "Deny", admin: "Allow" },
];
