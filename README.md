# 🔑 Keyring

Keyring tracks expiry dates for API keys, certificates, tokens, licenses and anything else that runs out, and emails the right people before it does.

It stores **metadata only**: owner, system, where the secret lives, expiry, renewal instructions. It never stores the secret itself.

Built with Next.js 16 (App Router), Material UI 9, PostgreSQL and Nodemailer.

## Features

- **Items**: type, name, system/service, environment, owner, responsible team, vendor, key identifier, storage location, service URL, wiki/docs link, renewal instructions, tags, retired status.
- **Certificates**: "Read certificate" pulls CN, SANs, issuer, serial, fingerprint and validity from a live URL. Turn on auto-check to re-read it twice a day and update the expiry date.
- **Reminders**: a default schedule (60/30/14/7/1/0 days) that each item can override. Overdue items get a repeat reminder (weekly by default). Reminders go to the owner, the item's extra recipients and a global "always notify" list. Each reminder is sent once per expiry date, and renewing an item starts a new cycle.
- **Sign-in**: username/password, LDAP password, Microsoft Entra ID (OIDC) and SAML 2.0. Each can be toggled on its own, and all enabled methods appear on the sign-in page.
- **LDAP / AD user sync** on a schedule. It can map an admin group and disable users who leave the directory.
- **Roles**: **Admin** manages users, settings and branding. **User** views and manages items.
- **Branding**: app name, tagline, colours, default light/dark/system theme, sign-in page message, and uploaded logo and favicon. Each user can also toggle light/dark.
- **Audit log** of sign-ins and changes to items, users and settings.

## First run

On first start, Keyring creates the database schema and a default admin:

- Username `admin`
- Password `admin`, or `KEYRING_ADMIN_PASSWORD` if it is set

After signing in, change that password or create your own admin and delete `admin`. Until the default password is changed, a warning banner is shown.

## Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | `postgres://user:pass@host:5432/keyring` |
| `KEYRING_SECRET` | yes (prod) | Long random string. Encrypts stored SMTP/LDAP/Entra secrets. Keep it stable. |
| `APP_URL` | recommended | Public URL, used for SSO redirect URIs and email links. Can be overridden in Settings › Notifications. |
| `TZ` | recommended | Timezone for the reminder send hour (the Docker image defaults to `Europe/Stockholm`). |
| `KEYRING_ADMIN_PASSWORD` | no | Initial password for the seeded `admin`. Only used when the users table is empty. |
| `KEYRING_FORCE_LOCAL_LOGIN` | no | `true` forces password sign-in on. Use it as a break-glass if you lock yourself out. |
| `KEYRING_SCHEDULER` | no | `false` disables background jobs (reminders, LDAP sync, cert checks). |

Generate a secret:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Everything else (SMTP, sign-in methods, LDAP, reminders, branding) is configured in the app under **Settings**.

## Development

```sh
cp .env.example .env.local      # then edit
docker compose -f docker-compose.dev.yml up -d   # local Postgres (optional)
npm install
npm run dev
```

## Deployment

Keyring needs a PostgreSQL database. It must already exist (an empty `keyring` database is enough); Keyring creates its tables at startup.

```sh
docker build -t keyring .
docker run -d --name keyring --restart unless-stopped -p 3000:3000 \
  -e DATABASE_URL="postgres://user:pass@db-host:5432/keyring" \
  -e KEYRING_SECRET="<long random string>" \
  -e APP_URL="https://keyring.example.com" \
  keyring
```

Put a reverse proxy with HTTPS in front of it.

### Gitea Actions (optional)

`.gitea/workflows/deploy.yml` is an example pipeline that runs on every push to `main`:

1. Build the Docker image.
2. Push it to your container registry.
3. SSH to the Docker host and `docker run` it as container `keyring`.

Repository **secrets**:

- `REGISTRY_USER`, `REGISTRY_TOKEN`
- `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, optionally `DEPLOY_PORT`
- `KEYRING_DATABASE_URL`, `KEYRING_SECRET`

Repository **variables**:

- `REGISTRY` (required, host name of the registry, e.g. `gitea.example.com`)
- `KEYRING_APP_URL` (e.g. `https://keyring.example.com`)
- optionally `APP_PORT` (default 3000), `TZ`

## SSO setup notes

- **Entra ID**:
  1. Create an app registration with platform *Web* and the redirect URI shown in Settings › Sign-in.
  2. Create a client secret.
  3. For admin-group mapping, add the *groups* claim to the ID token (Token configuration) and paste the group's object ID.
- **SAML**:
  1. Give your IdP the ACS URL and entity ID, or the metadata URL.
  2. Paste the IdP sign-on URL and signing certificate.
  3. Map the email, display name and group attributes.
- Users are matched by email across methods. A user synced from LDAP can therefore also sign in with Entra or SAML and keeps the same account.

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

Keyring is free software under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). If you run a modified version as a network service, you must offer its users the source code of that version.
