# Security

Keyring handles sign-in and information about where keys and certificates are used. Reports of security problems are taken seriously.

## Reporting a vulnerability

**Please do not open a public issue for a security problem.**

Report it privately through GitHub instead: the repository's *Security* tab → *Report a vulnerability*. Please describe:

- what is wrong and what impact it could have
- how to reproduce it, step by step
- which version or commit you tested

Never include real passwords, keys or personal data in a report.

## Supported versions

Only the latest version on the default branch gets security fixes.

## Running Keyring safely

- Set `KEYRING_ADMIN_PASSWORD` before the first start, or change the default `admin` password right away.
- Use a long, random `KEYRING_SECRET` and keep it private. It encrypts the stored SMTP, LDAP and Entra secrets.
- Put Keyring behind a reverse proxy with HTTPS, and do not expose the database to the internet.
- Use `KEYRING_FORCE_LOCAL_LOGIN` only to regain access, then turn it off again.
- Store metadata only. Never put the secret itself in a description, tag or renewal instruction.
