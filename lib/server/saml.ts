import { InMemoryCacheProvider, SAML, ValidateInResponseTo, type Profile } from "@node-saml/node-saml";
import { getAppUrl, getSettings } from "./settings";
import type { ExternalIdentity } from "./users";
import type { Role, SamlSettings } from "@/lib/shared/types";

// Shared across requests so the AuthnRequest IDs issued at login can be checked at the ACS.
const g = globalThis as unknown as { __keyringSamlCache?: InMemoryCacheProvider };
const requestCache = (g.__keyringSamlCache ??= new InMemoryCacheProvider({ keyExpirationPeriodMs: 15 * 60_000 }));

export async function samlUrls() {
  const base = await getAppUrl();
  return { acs: `${base}/api/auth/saml/acs`, metadata: `${base}/api/auth/saml/metadata` };
}

async function client(s: SamlSettings): Promise<SAML> {
  const { acs } = await samlUrls();
  return new SAML({
    callbackUrl: acs,
    entryPoint: s.entryPoint || undefined,
    issuer: s.spEntityId || "keyring",
    audience: s.spEntityId || "keyring",
    // Accept a PEM with or without header lines.
    idpCert: s.idpCert
      .replace(/-----(BEGIN|END) CERTIFICATE-----/g, "")
      .replace(/\s+/g, "") || "MISSING",
    wantAssertionsSigned: s.wantAssertionsSigned,
    wantAuthnResponseSigned: false,
    acceptedClockSkewMs: 5 * 60_000,
    identifierFormat: null,
    disableRequestedAuthnContext: true,
    validateInResponseTo: ValidateInResponseTo.ifPresent,
    requestIdExpirationPeriodMs: 15 * 60_000,
    cacheProvider: requestCache,
  });
}

export async function samlLoginUrl(returnTo: string): Promise<string> {
  const s = await getSettings("auth.saml");
  if (!s.enabled || !s.entryPoint) throw new Error("SAML sign-in is not configured");
  return (await client(s)).getAuthorizeUrlAsync(returnTo, {});
}

export async function samlMetadata(): Promise<string> {
  const s = await getSettings("auth.saml");
  return (await client(s)).generateServiceProviderMetadata(null, null);
}

function attr(profile: Profile, name: string): string[] {
  if (!name) return [];
  const v = (profile as unknown as Record<string, unknown>)[name];
  if (v === undefined || v === null) return [];
  return (Array.isArray(v) ? v : [v]).map(String);
}

export async function finishSamlLogin(
  body: Record<string, string>,
): Promise<{ identity: ExternalIdentity; returnTo: string; autoCreate: boolean; defaultRole: Role }> {
  const s = await getSettings("auth.saml");
  if (!s.enabled) throw new Error("SAML sign-in is disabled");
  const { profile } = await (await client(s)).validatePostResponseAsync(body);
  if (!profile) throw new Error("No SAML profile in response");

  const email =
    attr(profile, s.emailAttribute)[0] ??
    profile.email ??
    profile.mail ??
    attr(profile, "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress")[0] ??
    null;
  const name =
    attr(profile, s.nameAttribute)[0] ??
    attr(profile, "http://schemas.microsoft.com/identity/claims/displayname")[0] ??
    null;
  const username = attr(profile, s.usernameAttribute)[0] ?? profile.nameID;
  const groups = [
    ...attr(profile, s.groupAttribute),
    ...attr(profile, "http://schemas.microsoft.com/ws/2008/06/identity/claims/groups"),
  ].map((g) => g.toLowerCase());
  const mappedRole: Role | null = s.adminGroup ? (groups.includes(s.adminGroup.toLowerCase()) ? "admin" : "user") : null;

  const relay = body.RelayState;
  return {
    identity: {
      source: "saml",
      externalId: profile.nameID,
      username,
      email,
      displayName: name,
      mappedRole,
    },
    returnTo: relay && relay.startsWith("/") && !relay.startsWith("//") ? relay : "/",
    autoCreate: s.autoCreateUsers,
    defaultRole: s.defaultRole,
  };
}
