import { z } from "zod";
import { ApiError, withAuth, json, readJson } from "@/lib/server/api";
import { countActiveAdmins, USER_COLUMNS } from "@/lib/server/users";
import { hashPassword } from "@/lib/server/crypto";
import { query, queryOne } from "@/lib/server/db";
import { audit } from "@/lib/server/audit";
import { ROLES, type UserRow } from "@/lib/shared/types";

type Ctx = RouteContext<"/api/users/[id]">;

const updateBody = z.object({
  email: z.union([z.email(), z.literal("")]).nullish().transform((v) => v || null),
  display_name: z.string().trim().max(200).nullish().transform((v) => v || null),
  role: z.enum(ROLES),
  disabled: z.boolean(),
  password: z.string().min(8, "Password must be at least 8 characters").max(200).optional().or(z.literal("")),
});

async function load(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, "User not found");
  const u = await queryOne<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  if (!u) throw new ApiError(404, "User not found");
  return u;
}

export const PUT = withAuth<Ctx>("admin", async (req, user, ctx) => {
  const { id } = await ctx.params;
  const before = await load(id);
  const b = updateBody.parse(await readJson(req));
  const losesAdmin = before.role === "admin" && !before.disabled && (b.role !== "admin" || b.disabled);
  if (losesAdmin && (await countActiveAdmins(id)) === 0) throw new ApiError(400, "There must be at least one active admin");
  if (id === user.id && b.disabled) throw new ApiError(400, "You can't disable your own account");
  if (b.password && before.source !== "local") throw new ApiError(400, "Passwords can only be set for local users");

  await query("UPDATE users SET email = $2, display_name = $3, role = $4, disabled = $5, updated_at = now() WHERE id = $1", [
    id,
    b.email,
    b.display_name,
    b.role,
    b.disabled,
  ]);
  if (b.password) {
    await query("UPDATE users SET password_hash = $2, password_is_default = false WHERE id = $1", [id, await hashPassword(b.password)]);
  }
  if (b.disabled) await query("DELETE FROM sessions WHERE user_id = $1", [id]);
  await audit(user, "user.update", "user", id, {
    username: before.username,
    role: b.role !== before.role ? { from: before.role, to: b.role } : undefined,
    disabled: b.disabled !== before.disabled ? b.disabled : undefined,
    passwordReset: b.password ? true : undefined,
  });
  return json(await load(id));
});

export const DELETE = withAuth<Ctx>("admin", async (_req, user, ctx) => {
  const { id } = await ctx.params;
  const u = await load(id);
  if (id === user.id) throw new ApiError(400, "You can't delete your own account");
  if (u.role === "admin" && !u.disabled && (await countActiveAdmins(id)) === 0) throw new ApiError(400, "There must be at least one active admin");
  await query("DELETE FROM users WHERE id = $1", [id]);
  await audit(user, "user.delete", "user", id, { username: u.username });
  return json({ ok: true });
});
