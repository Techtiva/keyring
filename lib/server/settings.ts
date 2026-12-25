import { query, queryOne } from "./db";
import { decrypt, encrypt } from "./crypto";
import {
  DEFAULT_SETTINGS,
  SECRET_FIELDS,
  SECRET_MASK,
  type LoginMethods,
  type PublicBranding,
  type SettingsKey,
  type SettingsMap,
} from "@/lib/shared/types";

type Json = Record<string, unknown>;
const ENC_PREFIX = "enc:";

function decodeSecrets(key: SettingsKey, value: Json): Json {
  const out = { ...value };
  for (const f of SECRET_FIELDS[key] ?? []) {
    const v = out[f];
    if (typeof v === "string" && v.startsWith(ENC_PREFIX)) {
      try {
        out[f] = decrypt(v.slice(ENC_PREFIX.length));
      } catch {
        console.error(`[settings] could not decrypt ${key}.${f} (was KEYRING_SECRET changed?)`);
        out[f] = "";
      }
    }
  }
  return out;
}

/** Full settings for server use, secrets decrypted, merged over defaults. */
export async function getSettings<K extends SettingsKey>(key: K): Promise<SettingsMap[K]> {
  const row = await queryOne<{ value: Json }>("SELECT value FROM settings WHERE key = $1", [key]);
  const stored = row ? decodeSecrets(key, row.value) : {};
  return { ...DEFAULT_SETTINGS[key], ...stored } as SettingsMap[K];
}

/** Merge a partial update into stored settings. Secret fields equal to SECRET_MASK keep their old value. */
export async function saveSettings<K extends SettingsKey>(
  key: K,
  patch: Partial<SettingsMap[K]>,
): Promise<SettingsMap[K]> {
  const current = await getSettings(key);
  const next = { ...current, ...patch } as Json;
  const secrets = SECRET_FIELDS[key] ?? [];
  for (const f of secrets) {
    if (next[f] === SECRET_MASK) next[f] = (current as unknown as Json)[f];
  }
  // Keep only known keys.
  const clean: Json = {};
  for (const k of Object.keys(DEFAULT_SETTINGS[key])) clean[k] = next[k];
  const stored: Json = { ...clean };
  for (const f of secrets) {
    const v = stored[f];
    stored[f] = typeof v === "string" && v ? ENC_PREFIX + encrypt(v) : "";
  }
  await query(
    `INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(stored)],
  );
  return clean as unknown as SettingsMap[K];
}

/** Settings safe to send to an admin's browser: secrets replaced with a mask. */
export async function getSettingsForClient<K extends SettingsKey>(key: K): Promise<SettingsMap[K]> {
  const s = (await getSettings(key)) as unknown as Json;
  const out = { ...s };
  for (const f of SECRET_FIELDS[key] ?? []) out[f] = out[f] ? SECRET_MASK : "";
  return out as unknown as SettingsMap[K];
}

export async function getAppUrl(): Promise<string> {
  const n = await getSettings("notifications");
  const url = n.appUrl || process.env.APP_URL || "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

export function forceLocalLogin(): boolean {
  return process.env.KEYRING_FORCE_LOCAL_LOGIN === "true";
}

export async function getLoginMethods(): Promise<LoginMethods> {
  const [local, entra, saml, ldap] = await Promise.all([
    getSettings("auth.local"),
    getSettings("auth.entra"),
    getSettings("auth.saml"),
    getSettings("ldap"),
  ]);
  return {
    local: local.enabled || forceLocalLogin(),
    ldap: ldap.loginEnabled && !!ldap.url && !!ldap.baseDn,
    entra: {
      enabled: entra.enabled && !!entra.tenantId && !!entra.clientId,
      label: entra.buttonLabel || "Sign in with Microsoft",
    },
    saml: {
      enabled: saml.enabled && !!saml.entryPoint && !!saml.idpCert,
      label: saml.buttonLabel || "Sign in with SSO",
    },
  };
}

export async function getPublicBranding(): Promise<PublicBranding> {
  let b = DEFAULT_SETTINGS.branding;
  try {
    b = await getSettings("branding");
  } catch (err) {
    console.error("[settings] could not load branding, using defaults", err);
  }
  return {
    appName: b.appName || "Keyring",
    tagline: b.tagline,
    primaryColor: b.primaryColor,
    secondaryColor: b.secondaryColor,
    defaultMode: b.defaultMode,
    loginMessage: b.loginMessage,
    logoUrl: b.logoVersion ? `/api/branding/logo?v=${b.logoVersion}` : null,
    faviconUrl: `/api/branding/favicon?v=${b.faviconVersion}`,
  };
}
