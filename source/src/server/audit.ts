import { dbQuery } from "./db";

export type AuditEventType =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "USER_CREATED"
  | "USER_DISABLED"
  | "USER_ENABLED"
  | "ROLE_ASSIGNED"
  | "ROLE_REMOVED"
  | "GRADE_UPSERT_SUCCESS"
  | "GRADE_MODIFY_REJECTED"
  | "RECORD_ACCESS_REJECTED"
  | "ENROLLMENT_CREATED"
  | "ENROLLMENT_REMOVED"
  | "STUDENT_RECORD_UPSERTED";

export type AuditResult = "SUCCESS" | "FAILURE" | "DENIED";

export interface AuditLogInput {
  actorUserId: number | null;
  actorUsername: string;
  eventType: AuditEventType;
  targetResource: string;
  result: AuditResult;
  details?: Record<string, unknown>;
}

const SENSITIVE_KEY_PATTERN =
  /password|passwd|secret|token|cookie|authorization|credential|hash/i;

/**
 * Recursively strips sensitive keys so passwords, session tokens, CSRF tokens,
 * and database credentials never appear in audit_logs.
 */
export function sanitizeAuditDetails(
  input: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!input || typeof input !== "object") return {};
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      clean[key] = sanitizeAuditDetails(value as Record<string, unknown>);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export async function writeAuditLog(entry: AuditLogInput): Promise<void> {
  const safeDetails = sanitizeAuditDetails(entry.details);
  await dbQuery(
    `INSERT INTO audit_logs (actor_user_id, actor_username, event_type, target_resource, result, details)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      entry.actorUserId,
      entry.actorUsername.slice(0, 64) || "anonymous",
      entry.eventType,
      entry.targetResource.slice(0, 160),
      entry.result,
      JSON.stringify(safeDetails),
    ]
  );
}
