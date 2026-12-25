import { z } from "zod";
import { ApiError, withAuth, json, readJson } from "@/lib/server/api";
import { listUsers, USER_COLUMNS } from "@/lib/server/users";
import { hashPassword } from "@/lib/server/crypto";
import { queryOne } from "@/lib/server/db";
import { audit } from "@/lib/server/audit";
import { ROLES, type UserRow } from "@/lib/shared/types";

export const GET = withAuth("admin", async () => json(await listUsers()));

const createBody = z.object({
  username: z.string().trim().min(1).max(100).regex(/^[^\s]+$/, "No spaces allowed"),
  email: z.union([z.email(), z.literal("")]).nullish().transform((v) => v || null),
  display_name: z.string().trim().max(200).nullish().transform((v) => v || null),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  role: z.enum(ROLES),
});

export const POST = withAuth("admin", async (req, user) => {
  const b = createBody.parse(await readJson(req));
  const exists = await queryOne("SELECT 1 FROM users WHERE lower(username) = lower($1)", [b.username]);
  if (exists) throw new ApiError(409, "That username is already taken");
  const row = await queryOne<UserRow>(
    `INSERT INTO users (username, email, display_name, password_hash, source, role)
     VALUES ($1,$2,$3,$4,'local',$5) RETURNING ${USER_COLUMNS}`,
    [b.username, b.email, b.display_name, await hashPassword(b.password), b.role],
  );
  await audit(user, "user.create", "user", row!.id, { username: b.username, role: b.role });
  return json(row, 201);
});
