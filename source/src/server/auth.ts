import crypto from "node:crypto";
import argon2 from "argon2";
import { dbQuery } from "./db";
import { env } from "./env";
import { writeAuditLog } from "./audit";
import type { RoleName } from "./policy";

export const SESSION_COOKIE_NAME = "urs_session";
export const GENERIC_LOGIN_ERROR = "Invalid username or password.";

const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

let cachedDummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  if (!cachedDummyHashPromise) {
    cachedDummyHashPromise = argon2.hash("dummy-timing-equalizer-password", ARGON2_OPTIONS);
  }
  return cachedDummyHashPromise;
}

export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export interface AuthenticatedActor {
  userId: number;
  username: string;
  fullName: string;
  roles: RoleName[];
  csrfToken: string;
  tokenHash: string;
  studentProfileId: number | null;
  assignedCourseIds: number[];
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function buildSessionCookie(rawToken: string, maxAgeSeconds: number): string {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (env.isProduction) attrs.push("Secure");
  return attrs.join("; ");
}

export function buildClearSessionCookie(): string {
  return buildSessionCookie("", 0);
}

export async function loginWithPassword(
  username: string,
  password: string,
  meta: { ip?: string; userAgent?: string } = {}
): Promise<
  | { ok: true; rawSessionToken: string; csrfToken: string; maxAgeSeconds: number; user: { id: number; username: string; fullName: string; roles: RoleName[] } }
  | { ok: false; error: string }
> {
  const normalizedUsername = username.trim();
  const userRes = await dbQuery<{
    id: number;
    username: string;
    password_hash: string;
    full_name: string;
    is_active: boolean;
  }>(
    `SELECT id, username, password_hash, full_name, is_active
     FROM users
     WHERE username = $1`,
    [normalizedUsername]
  );

  const user = userRes.rows[0];
  if (!user) {
    const dummy = await getDummyHash();
    await verifyPassword(dummy, password);
    await writeAuditLog({
      actorUserId: null,
      actorUsername: normalizedUsername || "unknown",
      eventType: "LOGIN_FAILED",
      targetResource: "auth:login",
      result: "FAILURE",
      details: { reason: "unknown_username", ip: meta.ip ?? null },
    });
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  const passwordValid = await verifyPassword(user.password_hash, password);

  if (!user.is_active) {
    await writeAuditLog({
      actorUserId: user.id,
      actorUsername: user.username,
      eventType: "LOGIN_FAILED",
      targetResource: `user:${user.id}`,
      result: "DENIED",
      details: { reason: "account_disabled", ip: meta.ip ?? null },
    });
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  if (!passwordValid) {
    await writeAuditLog({
      actorUserId: user.id,
      actorUsername: user.username,
      eventType: "LOGIN_FAILED",
      targetResource: `user:${user.id}`,
      result: "FAILURE",
      details: { reason: "invalid_password", ip: meta.ip ?? null },
    });
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  const rolesRes = await dbQuery<{ name: RoleName }>(
    `SELECT r.name
     FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = $1
     ORDER BY r.name`,
    [user.id]
  );
  const roles = rolesRes.rows.map((r) => r.name);

  const rawSessionToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = sha256Hex(rawSessionToken);
  const csrfToken = crypto.randomBytes(32).toString("hex");
  const maxAgeSeconds = env.sessionTtlHours * 3600;

  await dbQuery(
    `INSERT INTO sessions (token_hash, user_id, csrf_token, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5, NOW() + ($6 || ' seconds')::interval)`,
    [
      tokenHash,
      user.id,
      csrfToken,
      (meta.ip ?? "").slice(0, 64) || null,
      (meta.userAgent ?? "").slice(0, 255) || null,
      String(maxAgeSeconds),
    ]
  );

  await writeAuditLog({
    actorUserId: user.id,
    actorUsername: user.username,
    eventType: "LOGIN_SUCCESS",
    targetResource: `user:${user.id}`,
    result: "SUCCESS",
    details: { roles, ip: meta.ip ?? null },
  });

  return {
    ok: true,
    rawSessionToken,
    csrfToken,
    maxAgeSeconds,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      roles,
    },
  };
}

export async function authenticateRequest(req: Request): Promise<AuthenticatedActor | null> {
  const cookies = parseCookies(req.headers.get("cookie"));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 32) return null;

  const tokenHash = sha256Hex(rawToken);
  const sessionRes = await dbQuery<{
    user_id: number;
    username: string;
    full_name: string;
    is_active: boolean;
    csrf_token: string;
  }>(
    `SELECT s.user_id, u.username, u.full_name, u.is_active, s.csrf_token
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [tokenHash]
  );

  const row = sessionRes.rows[0];
  if (!row) return null;

  if (!row.is_active) {
    // Immediately purge sessions of disabled accounts
    await dbQuery(`DELETE FROM sessions WHERE user_id = $1`, [row.user_id]);
    return null;
  }

  const [rolesRes, coursesRes, studentRes] = await Promise.all([
    dbQuery<{ name: RoleName }>(
      `SELECT r.name
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = $1
       ORDER BY r.name`,
      [row.user_id]
    ),
    dbQuery<{ course_id: number }>(
      `SELECT course_id FROM course_lecturers WHERE lecturer_user_id = $1`,
      [row.user_id]
    ),
    dbQuery<{ id: number }>(
      `SELECT id FROM student_profiles WHERE user_id = $1`,
      [row.user_id]
    ),
  ]);

  return {
    userId: row.user_id,
    username: row.username,
    fullName: row.full_name,
    roles: rolesRes.rows.map((r) => r.name),
    csrfToken: row.csrf_token,
    tokenHash,
    studentProfileId: studentRes.rows[0]?.id ?? null,
    assignedCourseIds: coursesRes.rows.map((c) => c.course_id),
  };
}

export function verifyCsrfToken(req: Request, actor: AuthenticatedActor): boolean {
  const supplied = req.headers.get("x-csrf-token") || "";
  if (supplied.length !== actor.csrfToken.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(supplied, "utf8"),
    Buffer.from(actor.csrfToken, "utf8")
  );
}

export async function logoutActor(actor: AuthenticatedActor): Promise<void> {
  await dbQuery(`DELETE FROM sessions WHERE token_hash = $1`, [actor.tokenHash]);
  await writeAuditLog({
    actorUserId: actor.userId,
    actorUsername: actor.username,
    eventType: "LOGOUT",
    targetResource: `user:${actor.userId}`,
    result: "SUCCESS",
    details: {},
  });
}
