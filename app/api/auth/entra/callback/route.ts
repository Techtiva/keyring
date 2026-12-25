import type { NextRequest } from "next/server";
import { OIDC_COOKIE, finishEntraLogin } from "@/lib/server/entra";
import { getAppUrl } from "@/lib/server/settings";
import { completeSsoLogin, loginError } from "@/lib/server/sso";

export async function GET(req: NextRequest) {
  try {
    const result = await finishEntraLogin(req.nextUrl.searchParams, req.cookies.get(OIDC_COOKIE)?.value);
    const res = await completeSsoLogin(result);
    res.cookies.delete({ name: OIDC_COOKIE, path: "/api/auth/entra" });
    return res;
  } catch (err) {
    console.error("[entra]", err);
    return loginError(await getAppUrl(), `Microsoft sign-in failed: ${(err as Error).message}`);
  }
}
