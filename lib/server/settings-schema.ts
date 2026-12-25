import { z } from "zod";
import { ROLES, type SettingsKey } from "@/lib/shared/types";

const str = (max = 2000) => z.string().trim().max(max);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a #RRGGBB colour");
const role = z.enum(ROLES);

/** Validation for what an admin may change. Server-managed fields (versions, timestamps) are not listed. */
export const SETTINGS_SCHEMAS: Record<SettingsKey, z.ZodType<Record<string, unknown>>> = {
  branding: z.object({
    appName: str(60).min(1, "App name is required"),
    tagline: str(200),
    primaryColor: hex,
    secondaryColor: hex,
    defaultMode: z.enum(["light", "dark", "system"]),
    loginMessage: str(1000),
  }),
  "auth.local": z.object({ enabled: z.boolean() }),
  "auth.entra": z.object({
    enabled: z.boolean(),
    buttonLabel: str(60),
    tenantId: str(100),
    clientId: str(100),
    clientSecret: str(500),
    autoCreateUsers: z.boolean(),
    defaultRole: role,
    adminGroupId: str(100),
  }),
  "auth.saml": z.object({
    enabled: z.boolean(),
    buttonLabel: str(60),
    entryPoint: z.union([z.literal(""), z.url()]),
    spEntityId: str(300),
    idpCert: str(20000),
    wantAssertionsSigned: z.boolean(),
    autoCreateUsers: z.boolean(),
    defaultRole: role,
    usernameAttribute: str(300),
    emailAttribute: str(300),
    nameAttribute: str(300),
    groupAttribute: str(300),
    adminGroup: str(500),
  }),
  ldap: z.object({
    url: z.union([z.literal(""), z.string().regex(/^ldaps?:\/\//i, "Must start with ldap:// or ldaps://")]),
    startTls: z.boolean(),
    rejectUnauthorized: z.boolean(),
    bindDn: str(500),
    bindPassword: str(500),
    baseDn: str(500),
    userFilter: str(1000),
    usernameAttribute: str(100).min(1),
    emailAttribute: str(100),
    nameAttribute: str(100),
    loginEnabled: z.boolean(),
    syncEnabled: z.boolean(),
    syncIntervalMinutes: z.number().int().min(5).max(10080),
    defaultRole: role,
    adminGroupDn: str(500),
    disableMissingUsers: z.boolean(),
  }),
  smtp: z.object({
    enabled: z.boolean(),
    host: str(300),
    port: z.number().int().min(1).max(65535),
    secure: z.boolean(),
    rejectUnauthorized: z.boolean(),
    user: str(300),
    password: str(500),
    from: str(300).min(1, "From address is required"),
  }),
  notifications: z.object({
    enabled: z.boolean(),
    appUrl: z.union([z.literal(""), z.string().regex(/^https?:\/\/[^\s]+$/i, "Must be an http(s) URL")]),
    reminderDays: z.array(z.number().int().min(0).max(3650)).min(1).max(20),
    warningDays: z.number().int().min(1).max(365),
    sendHour: z.number().int().min(0).max(23),
    overdueRepeatDays: z.number().int().min(0).max(365),
    alwaysNotify: z.array(z.email()).max(50),
  }),
};
