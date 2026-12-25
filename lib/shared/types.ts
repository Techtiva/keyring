// Types and constants shared by server and client code. Nothing secret lives here.

export const ROLES = ["admin", "user"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  user: "User",
};
export const ROLE_RANK: Record<Role, number> = { user: 1, admin: 2 };

export type UserSource = "local" | "ldap" | "entra" | "saml";
export const SOURCE_LABELS: Record<UserSource, string> = {
  local: "Local",
  ldap: "LDAP",
  entra: "Entra ID",
  saml: "SAML",
};

export interface SessionUser {
  id: string;
  username: string;
  email: string | null;
  displayName: string | null;
  role: Role;
  source: UserSource;
  passwordIsDefault: boolean;
}

export interface UserRow {
  id: string;
  username: string;
  email: string | null;
  display_name: string | null;
  source: UserSource;
  role: Role;
  disabled: boolean;
  password_is_default: boolean;
  last_login_at: string | null;
  created_at: string;
}

export const ITEM_TYPES = ["api_key", "certificate", "token", "secret", "license", "domain", "other"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];
export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  api_key: "API key",
  certificate: "Certificate",
  token: "Access token",
  secret: "Client secret / password",
  license: "License / subscription",
  domain: "Domain",
  other: "Other",
};

export const ENVIRONMENTS = ["Production", "Staging", "Test", "Development"];

export interface Item {
  id: string;
  type: ItemType;
  name: string;
  system: string | null;
  environment: string | null;
  description: string | null;
  owner_id: string | null;
  owner_name: string | null;
  owner_email: string | null;
  responsible_team: string | null;
  notify_owner: boolean;
  notify_emails: string[];
  reminder_days: number[] | null;
  expires_at: string | null;
  issued_at: string | null;
  vendor: string | null;
  key_identifier: string | null;
  storage_location: string | null;
  service_url: string | null;
  docs_url: string | null;
  renewal_instructions: string | null;
  cert_common_name: string | null;
  cert_sans: string[];
  cert_issuer: string | null;
  cert_serial: string | null;
  cert_fingerprint: string | null;
  auto_check_url: boolean;
  last_checked_at: string | null;
  last_check_error: string | null;
  tags: string[];
  status: "active" | "retired";
  created_at: string;
  updated_at: string;
  created_by_name: string | null;
  updated_by_name: string | null;
}

export interface CertInfo {
  subject: string | null;
  commonName: string | null;
  sans: string[];
  issuer: string | null;
  serial: string | null;
  fingerprint: string | null;
  validFrom: string;
  validTo: string;
}

// ---------- Settings ----------

/** Value placed in a secret field when sending settings to the browser. */
export const SECRET_MASK = "__keyring_secret_set__";

export interface BrandingSettings {
  appName: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  defaultMode: "light" | "dark" | "system";
  loginMessage: string;
  logoVersion: number; // 0 = default logo
  faviconVersion: number; // 0 = default favicon
}

export interface LocalAuthSettings {
  enabled: boolean;
}

export interface EntraSettings {
  enabled: boolean;
  buttonLabel: string;
  tenantId: string;
  clientId: string;
  clientSecret: string;
  autoCreateUsers: boolean;
  defaultRole: Role;
  adminGroupId: string;
}

export interface SamlSettings {
  enabled: boolean;
  buttonLabel: string;
  entryPoint: string;
  spEntityId: string;
  idpCert: string;
  wantAssertionsSigned: boolean;
  autoCreateUsers: boolean;
  defaultRole: Role;
  usernameAttribute: string;
  emailAttribute: string;
  nameAttribute: string;
  groupAttribute: string;
  adminGroup: string;
}

export interface LdapSettings {
  url: string;
  startTls: boolean;
  rejectUnauthorized: boolean;
  bindDn: string;
  bindPassword: string;
  baseDn: string;
  userFilter: string;
  usernameAttribute: string;
  emailAttribute: string;
  nameAttribute: string;
  loginEnabled: boolean;
  syncEnabled: boolean;
  syncIntervalMinutes: number;
  defaultRole: Role;
  adminGroupDn: string;
  disableMissingUsers: boolean;
  lastSyncAt: string | null;
  lastSyncResult: string | null;
}

export interface SmtpSettings {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  rejectUnauthorized: boolean;
  user: string;
  password: string;
  from: string;
}

export interface NotificationSettings {
  enabled: boolean;
  appUrl: string;
  reminderDays: number[];
  warningDays: number;
  sendHour: number;
  overdueRepeatDays: number;
  alwaysNotify: string[];
  lastRunAt: string | null;
}

export interface SettingsMap {
  branding: BrandingSettings;
  "auth.local": LocalAuthSettings;
  "auth.entra": EntraSettings;
  "auth.saml": SamlSettings;
  ldap: LdapSettings;
  smtp: SmtpSettings;
  notifications: NotificationSettings;
}
export type SettingsKey = keyof SettingsMap;

export const SETTINGS_KEYS: SettingsKey[] = [
  "branding",
  "auth.local",
  "auth.entra",
  "auth.saml",
  "ldap",
  "smtp",
  "notifications",
];

/** Fields that are encrypted at rest and never sent to the browser. */
export const SECRET_FIELDS: Partial<Record<SettingsKey, string[]>> = {
  "auth.entra": ["clientSecret"],
  ldap: ["bindPassword"],
  smtp: ["password"],
};

export const DEFAULT_SETTINGS: SettingsMap = {
  branding: {
    appName: "Keyring",
    tagline: "Expiry tracking for keys & certificates",
    primaryColor: "#0E7C86",
    secondaryColor: "#E3A524",
    defaultMode: "system",
    loginMessage: "",
    logoVersion: 0,
    faviconVersion: 0,
  },
  "auth.local": { enabled: true },
  "auth.entra": {
    enabled: false,
    buttonLabel: "Sign in with Microsoft",
    tenantId: "",
    clientId: "",
    clientSecret: "",
    autoCreateUsers: true,
    defaultRole: "user",
    adminGroupId: "",
  },
  "auth.saml": {
    enabled: false,
    buttonLabel: "Sign in with SSO",
    entryPoint: "",
    spEntityId: "keyring",
    idpCert: "",
    wantAssertionsSigned: true,
    autoCreateUsers: true,
    defaultRole: "user",
    usernameAttribute: "",
    emailAttribute: "email",
    nameAttribute: "displayName",
    groupAttribute: "groups",
    adminGroup: "",
  },
  ldap: {
    url: "ldaps://dc.example.local:636",
    startTls: false,
    rejectUnauthorized: true,
    bindDn: "",
    bindPassword: "",
    baseDn: "",
    userFilter: "(&(objectClass=user)(objectCategory=person))",
    usernameAttribute: "sAMAccountName",
    emailAttribute: "mail",
    nameAttribute: "displayName",
    loginEnabled: false,
    syncEnabled: false,
    syncIntervalMinutes: 60,
    defaultRole: "user",
    adminGroupDn: "",
    disableMissingUsers: true,
    lastSyncAt: null,
    lastSyncResult: null,
  },
  smtp: {
    enabled: false,
    host: "",
    port: 587,
    secure: false,
    rejectUnauthorized: true,
    user: "",
    password: "",
    from: "Keyring <keyring@example.com>",
  },
  notifications: {
    enabled: true,
    appUrl: "",
    reminderDays: [60, 30, 14, 7, 1, 0],
    warningDays: 30,
    sendHour: 8,
    overdueRepeatDays: 7,
    alwaysNotify: [],
    lastRunAt: null,
  },
};

/** What the login page needs to know. */
export interface LoginMethods {
  local: boolean;
  ldap: boolean;
  entra: { enabled: boolean; label: string };
  saml: { enabled: boolean; label: string };
}

export interface PublicBranding {
  appName: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  defaultMode: "light" | "dark" | "system";
  loginMessage: string;
  logoUrl: string | null; // null = built-in logo
  faviconUrl: string;
}
