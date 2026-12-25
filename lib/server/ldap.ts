import { Client, EqualityFilter, type Entry } from "ldapts";
import { query } from "./db";
import { getSettings, saveSettings } from "./settings";
import { audit } from "./audit";
import { resolveExternalUser } from "./users";
import type { LdapSettings, Role } from "@/lib/shared/types";

function makeClient(s: LdapSettings): Client {
  return new Client({
    url: s.url,
    timeout: 15_000,
    connectTimeout: 10_000,
    tlsOptions: { rejectUnauthorized: s.rejectUnauthorized },
  });
}

async function connect(s: LdapSettings): Promise<Client> {
  if (!s.url || !s.baseDn) throw new Error("LDAP URL and base DN must be configured");
  const client = makeClient(s);
  if (s.startTls) await client.startTLS({ rejectUnauthorized: s.rejectUnauthorized });
  if (s.bindDn) await client.bind(s.bindDn, s.bindPassword);
  return client;
}

function first(entry: Entry, attr: string): string | null {
  if (!attr) return null;
  const key = Object.keys(entry).find((k) => k.toLowerCase() === attr.toLowerCase());
  if (!key) return null;
  const v = entry[key];
  const val = Array.isArray(v) ? v[0] : v;
  if (val === undefined || val === null) return null;
  return Buffer.isBuffer(val) ? val.toString("hex") : String(val);
}

function all(entry: Entry, attr: string): string[] {
  const key = Object.keys(entry).find((k) => k.toLowerCase() === attr.toLowerCase());
  if (!key) return [];
  const v = entry[key];
  return (Array.isArray(v) ? v : [v]).map((x) => (Buffer.isBuffer(x) ? x.toString() : String(x)));
}

function mapRole(s: LdapSettings, entry: Entry): Role | null {
  const groups = all(entry, "memberOf").map((g) => g.toLowerCase());
  if (s.adminGroupDn) return groups.includes(s.adminGroupDn.toLowerCase()) ? "admin" : "user";
  return null;
}

function attributes(s: LdapSettings): string[] {
  return ["dn", "objectGUID", "entryUUID", "memberOf", s.usernameAttribute, s.emailAttribute, s.nameAttribute].filter(Boolean);
}

function externalId(entry: Entry): string {
  return first(entry, "objectGUID") ?? first(entry, "entryUUID") ?? entry.dn;
}

function userFilter(s: LdapSettings, username?: string): string {
  const base = s.userFilter?.trim() || "(objectClass=person)";
  if (username === undefined) return base;
  const eq = new EqualityFilter({ attribute: s.usernameAttribute, value: username }).toString();
  return `(&${base}${eq})`;
}

export async function testLdap(override?: Partial<LdapSettings>): Promise<string> {
  const s = { ...(await getSettings("ldap")), ...override };
  const client = await connect(s);
  try {
    const { searchEntries } = await client.search(s.baseDn, {
      scope: "sub",
      filter: userFilter(s),
      attributes: ["dn"],
      sizeLimit: 5,
      paged: false,
    }).catch((e: Error) => {
      // Size limit exceeded still proves the query works.
      if (/size limit/i.test(e.message)) return { searchEntries: [{ dn: "…" }] as Entry[] };
      throw e;
    });
    return `Connected and bound successfully. Sample search returned ${searchEntries.length} entr${searchEntries.length === 1 ? "y" : "ies"}.`;
  } finally {
    await client.unbind().catch(() => {});
  }
}

/** Authenticates against LDAP. Returns the Keyring user id, or an error message. */
export async function ldapLogin(username: string, password: string): Promise<{ id: string } | { error: string } | null> {
  const s = await getSettings("ldap");
  if (!s.loginEnabled || !password) return null;
  const client = await connect(s);
  let entry: Entry | undefined;
  try {
    const res = await client.search(s.baseDn, {
      scope: "sub",
      filter: userFilter(s, username),
      attributes: attributes(s),
      explicitBufferAttributes: ["objectGUID"],
      sizeLimit: 2,
    });
    if (res.searchEntries.length !== 1) return null;
    entry = res.searchEntries[0];
  } finally {
    await client.unbind().catch(() => {});
  }

  // Verify the password by binding as the user.
  const userClient = makeClient(s);
  try {
    if (s.startTls) await userClient.startTLS({ rejectUnauthorized: s.rejectUnauthorized });
    await userClient.bind(entry.dn, password);
  } catch {
    return null;
  } finally {
    await userClient.unbind().catch(() => {});
  }

  return resolveExternalUser(
    {
      source: "ldap",
      externalId: externalId(entry),
      username: first(entry, s.usernameAttribute) ?? username,
      email: first(entry, s.emailAttribute),
      displayName: first(entry, s.nameAttribute),
      mappedRole: mapRole(s, entry),
    },
    { autoCreate: true, defaultRole: s.defaultRole },
  );
}

export interface SyncResult {
  found: number;
  created: number;
  updated: number;
  disabled: number;
}

export async function syncLdapUsers(): Promise<SyncResult> {
  const s = await getSettings("ldap");
  const client = await connect(s);
  let entries: Entry[];
  try {
    const res = await client.search(s.baseDn, {
      scope: "sub",
      filter: userFilter(s),
      attributes: attributes(s),
      explicitBufferAttributes: ["objectGUID"],
      paged: { pageSize: 500 },
    });
    entries = res.searchEntries;
  } finally {
    await client.unbind().catch(() => {});
  }

  const result: SyncResult = { found: entries.length, created: 0, updated: 0, disabled: 0 };
  const seen: string[] = [];
  for (const e of entries) {
    const username = first(e, s.usernameAttribute);
    if (!username) continue;
    const ext = externalId(e);
    seen.push(ext);
    const rows = await query<{ inserted: boolean }>(
      `INSERT INTO users (username, email, display_name, source, external_id, role)
       VALUES ($1,$2,$3,'ldap',$4,$5)
       ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL
       DO UPDATE SET username = EXCLUDED.username, email = EXCLUDED.email, display_name = EXCLUDED.display_name,
                     role = COALESCE($6, users.role), disabled = false, updated_at = now()
       RETURNING (xmax = 0) AS inserted`,
      [username, first(e, s.emailAttribute), first(e, s.nameAttribute), ext, mapRole(s, e) ?? s.defaultRole, mapRole(s, e)],
    ).catch(async (err: Error & { code?: string }) => {
      // Username already taken by a different account: skip that entry rather than fail the whole sync.
      if (err.code === "23505") {
        console.warn(`[ldap] skipped ${username}: username already in use`);
        return [];
      }
      throw err;
    });
    if (rows[0]?.inserted) result.created++;
    else if (rows[0]) result.updated++;
  }

  if (s.disableMissingUsers && entries.length > 0) {
    const r = await query(
      "UPDATE users SET disabled = true, updated_at = now() WHERE source = 'ldap' AND NOT disabled AND NOT (external_id = ANY($1)) RETURNING id",
      [seen],
    );
    result.disabled = r.length;
  }

  await saveSettings("ldap", {
    lastSyncAt: new Date().toISOString(),
    lastSyncResult: `found ${result.found}, created ${result.created}, updated ${result.updated}, disabled ${result.disabled}`,
  });
  await audit(null, "ldap.sync", "users", null, { ...result });
  return result;
}
