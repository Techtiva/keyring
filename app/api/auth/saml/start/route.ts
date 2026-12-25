import { NextResponse, type NextRequest } from "next/server";
import { samlLoginUrl } from "@/lib/server/saml";
import { getAppUrl } from "@/lib/server/settings";
import { loginError } from "@/lib/server/sso";

export async function GET(req: NextRequest) {
  try {
    const next = req.nextUrl.searchParams.get("next") ?? "/";
    return NextResponse.redirect(await samlLoginUrl(next));
  } catch (err) {
    return loginError(await getAppUrl(), (err as Error).message);
  }
}
