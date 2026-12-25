import { query, queryOne } from "./db";
import { hashPassword, verifyPassword } from "./crypto";
import type { Role, UserRow, UserSource } from "@/lib/shared/types";

export const USER_COLUMNS =
  "id, username, email, display_name, source, role, disabled, password_is_default, last_login_at, created_at";

/** Creates the default admin (admin / admin) when there are no users at all. */
export async function seedDefaultAdmin(): Promise<void> {
  const row = await queryOne<{ n: string }>("SELECT count(*)::text AS n FROM users");
  if (row && Number(row.n) > 0) return;
  const password = process.env.KEYRING_ADMIN_PASSWORD || "admin";
  await query(
    `INSERT INTO users (username, display_name, password_hash, password_is_default, source, role)
     VALUES ('admin', 'Administrator', $1, $2, 'local', 'admin')`,
    [await hashPassword(password), password === "admin"],
  );
  console.log("[keyring] created default admin user 'admin'");
}

export async function findLocalUserForLogin(username: string) {
  return queryOne<{ id: string; password_hash: string | null; disabled: boolean; source: UserSource }>(
    "SELECT id, password_hash, disabled, source FROM users WHERE lower(username) = lower($1)",
    [username],
  );
}

export async function checkLocalPassword(username: string, password: string): Promise<string | null> {
  const u = await findLocalUserForLogin(username);
  if (!u || u.disabled || u.source !== "local") {
    // Spend comparable time to avoid user enumeration by timing.
    await verifyPassword(password, "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAA");
    return null;
  }
  return (await verifyPassword(password, u.password_hash)) ? u.id : null;
}

export interface ExternalIdentity {
  source: Exclude<UserSource, "local">;
  externalId: string;
  username: string;
  email: string | null;
  displayName: string | null;
  /** Role derived from group mapping; null = no mapping matched. */
  mappedRole: Role | null;
}

/**
 * Finds (or creates) the user behind an SSO/LDAP identity.
 * Matching order: same source+externalId, then same email or username (links e.g. LDAP-synced users).
 * Returns null when the user doesn't exist and autoCreate is off, or the account is disabled.
 */
export async function resolveExternalUser(
  ident: ExternalIdentity,
  opts: { autoCreate: boolean; defaultRole: Role },
): Promise<{ id: string } | { error: string }> {
  let user = await queryOne<{ id: string; disabled: boolean; source: UserSource; role: Role }>(
    "SELECT id, disabled, source, role FROM users WHERE source = $1 AND external_id = $2",
    [ident.source, ident.externalId],
  );
  if (!user && ident.email) {
    user = await queryOne("SELECT id, disabled, source, role FROM users WHERE lower(email) = lower($1) ORDER BY created_at LIMIT 1", [
      ident.email,
    ]);
  }
  if (!user) {
    user = await queryOne("SELECT id, disabled, source, role FROM users WHERE lower(username) = lower($1) AND source <> 'local'", [
      ident.username,
    ]);
  }

  if (user) {
    if (user.disabled) return { error: "Your account is disabled" };
    // Group mapping wins when present; otherwise keep whatever role an admin assigned.
    await query(
      `UPDATE users SET email = COALESCE($2, email), display_name = COALESCE($3, display_name),
              role = COALESCE($4, role), updated_at = now(),
              external_id = CASE WHEN source = $5 THEN $6 ELSE external_id END
        WHERE id = $1`,
      [user.id, ident.email, ident.displayName, ident.mappedRole, ident.source, ident.externalId],
    );
    return { id: user.id };
  }

  if (!opts.autoCreate) return { error: "No Keyring account exists for you. Ask an administrator for access." };

  let username = ident.username || ident.email || ident.externalId;
  const clash = await queryOne("SELECT 1 FROM users WHERE lower(username) = lower($1)", [username]);
  if (clash) username = `${username}@${ident.source}`;
  const created = await queryOne<{ id: string }>(
    `INSERT INTO users (username, email, display_name, source, external_id, role)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [username, ident.email, ident.displayName, ident.source, ident.externalId, ident.mappedRole ?? opts.defaultRole],
  );
  return { id: created!.id };
}

export async function listUsers(): Promise<UserRow[]> {
  return query<UserRow>(`SELECT ${USER_COLUMNS} FROM users ORDER BY lower(coalesce(display_name, username))`);
}

export async function countActiveAdmins(excludeId?: string): Promise<number> {
  const r = await queryOne<{ n: string }>(
    "SELECT count(*)::text AS n FROM users WHERE role = 'admin' AND NOT disabled AND id <> COALESCE($1::uuid, '00000000-0000-0000-0000-000000000000')",
    [excludeId ?? null],
  );
  return Number(r?.n ?? 0);
}

// ---- simple in-memory login throttling (per process) ----
const failures = new Map<string, { count: number; until: number }>();

export function loginThrottled(key: string): boolean {
  const f = failures.get(key);
  return !!f && f.count >= 5 && f.until > Date.now();
}

export function recordLoginFailure(key: string) {
  const f = failures.get(key);
  const count = f && f.until > Date.now() ? f.count + 1 : 1;
  // Lock for 15 minutes after 5 failures; the window resets after 15 minutes of no failures.
  failures.set(key, { count, until: Date.now() + 15 * 60_000 });
}

export function clearLoginFailures(key: string) {
  failures.delete(key);
}
