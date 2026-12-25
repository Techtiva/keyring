import type { NextRequest } from "next/server";
import { z } from "zod";
import { createSession } from "@/lib/server/auth";
import { errorResponse, json, readJson } from "@/lib/server/api";
import { getLoginMethods } from "@/lib/server/settings";
import { checkLocalPassword, clearLoginFailures, loginThrottled, recordLoginFailure } from "@/lib/server/users";
import { ldapLogin } from "@/lib/server/ldap";
import { audit } from "@/lib/server/audit";

const body = z.object({ username: z.string().trim().min(1).max(200), password: z.string().min(1).max(500) });

export async function POST(req: NextRequest) {
  try {
    const { username, password } = body.parse(await readJson(req));
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
    const key = `${ip}|${username.toLowerCase()}`;
    if (loginThrottled(key)) return json({ error: "Too many failed attempts. Try again in 15 minutes." }, 429);

    const methods = await getLoginMethods();
    let userId: string | null = null;
    let error = "Invalid username or password";

    if (methods.local) userId = await checkLocalPassword(username, password);
    if (!userId && methods.ldap) {
      try {
        const r = await ldapLogin(username, password);
        if (r && "id" in r) userId = r.id;
        else if (r && "error" in r) error = r.error;
      } catch (err) {
        console.error("[login] LDAP error:", (err as Error).message);
        if (!methods.local) error = "Directory (LDAP) is unavailable";
      }
    }
    if (!methods.local && !methods.ldap) error = "Password sign-in is disabled";

    if (!userId) {
      recordLoginFailure(key);
      await audit(null, "login.failed", "user", null, { username, ip });
      return json({ error }, 401);
    }
    clearLoginFailures(key);
    await createSession(userId);
    await audit({ id: userId, username }, "login", "user", userId, { method: "password" });
    return json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
