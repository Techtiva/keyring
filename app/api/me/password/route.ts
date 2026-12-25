import { z } from "zod";
import { ApiError, withAuth, json, readJson } from "@/lib/server/api";
import { hashPassword, verifyPassword } from "@/lib/server/crypto";
import { query, queryOne } from "@/lib/server/db";
import { audit } from "@/lib/server/audit";

const body = z.object({
  current: z.string().min(1),
  password: z.string().min(8, "New password must be at least 8 characters").max(200),
});

export const POST = withAuth("user", async (req, user) => {
  if (user.source !== "local") throw new ApiError(400, "Your password is managed by your directory / identity provider");
  const b = body.parse(await readJson(req));
  const row = await queryOne<{ password_hash: string | null }>("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (!(await verifyPassword(b.current, row?.password_hash ?? null))) throw new ApiError(400, "Current password is incorrect");
  if (b.password === b.current) throw new ApiError(400, "Choose a different password");
  await query("UPDATE users SET password_hash = $2, password_is_default = false, updated_at = now() WHERE id = $1", [
    user.id,
    await hashPassword(b.password),
  ]);
  await audit(user, "user.password_change", "user", user.id);
  return json({ ok: true });
});
