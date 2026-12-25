import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { query, queryOne } from "./db";
import { randomToken, sha256 } from "./crypto";
import { getAppUrl } from "./settings";
import { ROLE_RANK, type Role, type SessionUser, type UserSource } from "@/lib/shared/types";

export const SESSION_COOKIE = "keyring_session";
const SESSION_DAYS = 7;

interface DbSessionUser {
  id: string;
  username: string;
  email: string | null;
  display_name: string | null;
  role: Role;
  source: UserSource;
  password_is_default: boolean;
}

function toSessionUser(r: DbSessionUser): SessionUser {
  return {
    id: r.id,
    username: r.username,
    email: r.email,
    displayName: r.display_name,
    role: r.role,
    source: r.source,
    passwordIsDefault: r.password_is_default,
  };
}

export async function cookieIsSecure(): Promise<boolean> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return (await getAppUrl()).startsWith("https://");
}

/** Creates a session row and sets the cookie. Call from a route handler. */
export async function createSession(userId: string): Promise<void> {
  const token = randomToken();
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await query("INSERT INTO sessions (id, user_id, expires_at, ip, user_agent) VALUES ($1,$2,$3,$4,$5)", [
    sha256(token),
    userId,
    expires,
    ip,
    h.get("user-agent")?.slice(0, 300) ?? null,
  ]);
  await query("UPDATE users SET last_login_at = now() WHERE id = $1", [userId]);
  // Housekeeping: drop expired sessions.
  await query("DELETE FROM sessions WHERE expires_at < now()");
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await cookieIsSecure(),
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await query("DELETE FROM sessions WHERE id = $1", [sha256(token)]);
  jar.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await queryOne<DbSessionUser>(
    `SELECT u.id, u.username, u.email, u.display_name, u.role, u.source, u.password_is_default
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = $1 AND s.expires_at > now() AND NOT u.disabled`,
    [sha256(token)],
  );
  return row ? toSessionUser(row) : null;
}

export function hasRole(user: SessionUser, min: Role): boolean {
  return ROLE_RANK[user.role] >= ROLE_RANK[min];
}

/** For server components/pages: redirect to login when not signed in. */
export async function requireUser(min: Role = "user"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!hasRole(user, min)) redirect("/");
  return user;
}
