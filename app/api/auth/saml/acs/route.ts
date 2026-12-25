import type { NextRequest } from "next/server";
import { finishSamlLogin } from "@/lib/server/saml";
import { getAppUrl } from "@/lib/server/settings";
import { completeSsoLogin, loginError } from "@/lib/server/sso";

// The IdP POSTs the SAML response here (cross-site form post).
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const body: Record<string, string> = {};
    for (const [k, v] of form.entries()) if (typeof v === "string") body[k] = v;
    return await completeSsoLogin(await finishSamlLogin(body));
  } catch (err) {
    console.error("[saml]", err);
    return loginError(await getAppUrl(), `SSO sign-in failed: ${(err as Error).message}`);
  }
}
