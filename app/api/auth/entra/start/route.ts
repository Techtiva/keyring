import { NextResponse, type NextRequest } from "next/server";
import { OIDC_COOKIE, startEntraLogin } from "@/lib/server/entra";
import { cookieIsSecure } from "@/lib/server/auth";
import { getAppUrl } from "@/lib/server/settings";
import { loginError } from "@/lib/server/sso";

export async function GET(req: NextRequest) {
  try {
    const next = req.nextUrl.searchParams.get("next") ?? "/";
    const { url, cookie } = await startEntraLogin(next);
    const res = NextResponse.redirect(url);
    res.cookies.set(OIDC_COOKIE, cookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: await cookieIsSecure(),
      path: "/api/auth/entra",
      maxAge: 600,
    });
    return res;
  } catch (err) {
    return loginError(await getAppUrl(), (err as Error).message);
  }
}
