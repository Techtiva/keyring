import { NextResponse } from "next/server";
import { createSession } from "./auth";
import { audit } from "./audit";
import { getAppUrl } from "./settings";
import { resolveExternalUser, type ExternalIdentity } from "./users";
import type { Role } from "@/lib/shared/types";

/** Shared tail of the SSO flows: map identity to a user, start a session, redirect. */
export async function completeSsoLogin(r: {
  identity: ExternalIdentity;
  returnTo: string;
  autoCreate: boolean;
  defaultRole: Role;
}): Promise<NextResponse> {
  const base = await getAppUrl();
  const res = await resolveExternalUser(r.identity, { autoCreate: r.autoCreate, defaultRole: r.defaultRole });
  if ("error" in res) return loginError(base, res.error);
  await createSession(res.id);
  await audit({ id: res.id, username: r.identity.username }, "login", "user", res.id, { method: r.identity.source });
  const to = r.returnTo.startsWith("/") && !r.returnTo.startsWith("//") ? r.returnTo : "/";
  return NextResponse.redirect(`${base}${to}`, 303);
}

export function loginError(base: string, message: string): NextResponse {
  return NextResponse.redirect(`${base}/login?error=${encodeURIComponent(message)}`, 303);
}
