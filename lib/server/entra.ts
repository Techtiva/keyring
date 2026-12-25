import crypto from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { getAppUrl, getSettings } from "./settings";
import { decrypt, encrypt, randomToken } from "./crypto";
import type { ExternalIdentity } from "./users";
import type { Role } from "@/lib/shared/types";

export const OIDC_COOKIE = "keyring_oidc";

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
function jwks(tenant: string) {
  let set = jwksCache.get(tenant);
  if (!set) {
    set = createRemoteJWKSet(new URL(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/discovery/v2.0/keys`));
    jwksCache.set(tenant, set);
  }
  return set;
}

export async function entraRedirectUri(): Promise<string> {
  return `${await getAppUrl()}/api/auth/entra/callback`;
}

/** Builds the authorize URL and the encrypted state cookie value. */
export async function startEntraLogin(returnTo: string): Promise<{ url: string; cookie: string }> {
  const s = await getSettings("auth.entra");
  if (!s.enabled || !s.tenantId || !s.clientId) throw new Error("Entra ID sign-in is not configured");
  const state = randomToken(16);
  const nonce = randomToken(16);
  const verifier = randomToken(32);
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  const url = new URL(`https://login.microsoftonline.com/${encodeURIComponent(s.tenantId)}/oauth2/v2.0/authorize`);
  url.search = new URLSearchParams({
    client_id: s.clientId,
    response_type: "code",
    redirect_uri: await entraRedirectUri(),
    response_mode: "query",
    scope: "openid profile email",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  const cookie = encrypt(JSON.stringify({ state, nonce, verifier, returnTo, exp: Date.now() + 10 * 60_000 }));
  return { url: url.toString(), cookie };
}

export async function finishEntraLogin(
  params: URLSearchParams,
  cookieValue: string | undefined,
): Promise<{ identity: ExternalIdentity; returnTo: string; autoCreate: boolean; defaultRole: Role }> {
  const s = await getSettings("auth.entra");
  if (!s.enabled) throw new Error("Entra ID sign-in is disabled");
  const err = params.get("error");
  if (err) throw new Error(params.get("error_description") || err);
  if (!cookieValue) throw new Error("Sign-in session expired, please try again");
  const saved = JSON.parse(decrypt(cookieValue)) as { state: string; nonce: string; verifier: string; returnTo: string; exp: number };
  if (saved.exp < Date.now() || params.get("state") !== saved.state) throw new Error("Invalid or expired sign-in state");
  const code = params.get("code");
  if (!code) throw new Error("Missing authorization code");

  const tokenRes = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(s.tenantId)}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: s.clientId,
      client_secret: s.clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: await entraRedirectUri(),
      code_verifier: saved.verifier,
      scope: "openid profile email",
    }),
  });
  const tokens = (await tokenRes.json()) as { id_token?: string; error_description?: string };
  if (!tokenRes.ok || !tokens.id_token) throw new Error(tokens.error_description || "Token exchange failed");

  const { payload } = await jwtVerify(tokens.id_token, jwks(s.tenantId), { audience: s.clientId });
  const claims = payload as JWTPayload & {
    tid?: string;
    oid?: string;
    nonce?: string;
    name?: string;
    email?: string;
    preferred_username?: string;
    groups?: string[];
  };
  if (claims.iss !== `https://login.microsoftonline.com/${claims.tid}/v2.0`) throw new Error("Unexpected token issuer");
  if (claims.nonce !== saved.nonce) throw new Error("Nonce mismatch");
  if (!claims.oid) throw new Error("Token has no object id");

  const groups = (claims.groups ?? []).map((g) => g.toLowerCase());
  // With an admin group configured, membership decides admin vs user on every sign-in.
  const mappedRole: Role | null = s.adminGroupId ? (groups.includes(s.adminGroupId.toLowerCase()) ? "admin" : "user") : null;

  const email = claims.email ?? (claims.preferred_username?.includes("@") ? claims.preferred_username : null) ?? null;
  return {
    identity: {
      source: "entra",
      externalId: claims.oid,
      username: claims.preferred_username ?? email ?? claims.oid,
      email,
      displayName: claims.name ?? null,
      mappedRole,
    },
    returnTo: saved.returnTo,
    autoCreate: s.autoCreateUsers,
    defaultRole: s.defaultRole,
  };
}
