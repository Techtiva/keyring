import { pool } from "./db";

// Append-only list. Never edit a migration once it has shipped; add a new one.
const MIGRATIONS: { version: number; name: string; sql: string }[] = [
  {
    version: 1,
    name: "initial schema",
    sql: `
CREATE TABLE users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username        text NOT NULL,
  email           text,
  display_name    text,
  password_hash   text,
  password_is_default boolean NOT NULL DEFAULT false,
  source          text NOT NULL DEFAULT 'local' CHECK (source IN ('local','ldap','entra','saml')),
  external_id     text,
  role            text NOT NULL DEFAULT 'user' CHECK (role IN ('admin','user')),
  disabled        boolean NOT NULL DEFAULT false,
  last_login_at   timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_username_uq ON users (lower(username));
CREATE INDEX users_email_idx ON users (lower(email));
CREATE UNIQUE INDEX users_external_uq ON users (source, external_id) WHERE external_id IS NOT NULL;

CREATE TABLE sessions (
  id          text PRIMARY KEY,            -- sha256 of the cookie token
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  ip          text,
  user_agent  text
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE assets (
  name        text PRIMARY KEY,            -- 'logo' | 'favicon'
  mime        text NOT NULL,
  data        bytea NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE items (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type                 text NOT NULL,
  name                 text NOT NULL,
  system               text,
  environment          text,
  description          text,
  owner_id             uuid REFERENCES users(id) ON DELETE SET NULL,
  responsible_team     text,
  notify_owner         boolean NOT NULL DEFAULT true,
  notify_emails        text[] NOT NULL DEFAULT '{}',
  reminder_days        int[],
  expires_at           timestamptz,
  issued_at            timestamptz,
  vendor               text,
  key_identifier       text,
  storage_location     text,
  service_url          text,
  docs_url             text,
  renewal_instructions text,
  cert_common_name     text,
  cert_sans            text[] NOT NULL DEFAULT '{}',
  cert_issuer          text,
  cert_serial          text,
  cert_fingerprint     text,
  auto_check_url       boolean NOT NULL DEFAULT false,
  last_checked_at      timestamptz,
  last_check_error     text,
  tags                 text[] NOT NULL DEFAULT '{}',
  status               text NOT NULL DEFAULT 'active' CHECK (status IN ('active','retired')),
  created_by           uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by           uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX items_expires_idx ON items (expires_at) WHERE status = 'active';
CREATE INDEX items_owner_idx ON items (owner_id);

CREATE TABLE notification_log (
  id          bigserial PRIMARY KEY,
  item_id     uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  threshold   int NOT NULL,
  expires_at  timestamptz NOT NULL,
  sent_at     timestamptz NOT NULL DEFAULT now(),
  recipients  text[] NOT NULL DEFAULT '{}',
  success     boolean NOT NULL,
  error       text,
  manual      boolean NOT NULL DEFAULT false
);
CREATE INDEX notification_log_item_idx ON notification_log (item_id, threshold, expires_at);

CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  user_id     uuid,
  username    text,
  action      text NOT NULL,
  entity      text,
  entity_id   text,
  details     jsonb
);
CREATE INDEX audit_log_at_idx ON audit_log (at DESC);
`,
  },
];

export async function migrate(): Promise<void> {
  const client = await pool().connect();
  try {
    // Serialize concurrent starts (e.g. two containers) with an advisory lock.
    await client.query("SELECT pg_advisory_lock(84737201)");
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (version int PRIMARY KEY, name text, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const { rows } = await client.query<{ version: number }>("SELECT version FROM schema_migrations");
    const applied = new Set(rows.map((r) => r.version));
    for (const m of MIGRATIONS) {
      if (applied.has(m.version)) continue;
      console.log(`[db] applying migration ${m.version}: ${m.name}`);
      await client.query("BEGIN");
      try {
        await client.query(m.sql);
        await client.query("INSERT INTO schema_migrations (version, name) VALUES ($1, $2)", [m.version, m.name]);
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(84737201)").catch(() => {});
    client.release();
  }
}
