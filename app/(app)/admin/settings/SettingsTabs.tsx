"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActions from "@mui/material/CardActions";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import UploadIcon from "@mui/icons-material/UploadFileOutlined";
import RestoreIcon from "@mui/icons-material/RestartAlt";
import PageHeader from "@/components/PageHeader";
import { api } from "@/lib/shared/client-api";
import { KEYRING_ICON_SVG } from "@/lib/shared/logo";
import { ROLES, ROLE_LABELS, SECRET_MASK, type Role, type SettingsKey, type SettingsMap } from "@/lib/shared/types";

type Msg = { ok: boolean; text: string } | null;

interface Info {
  appUrl: string;
  envAppUrl: string;
  entraRedirectUri: string;
  samlAcs: string;
  samlMetadata: string;
  forceLocal: boolean;
}

/** Form state + save for one settings section. */
function useSection<K extends SettingsKey>(key: K, initial: SettingsMap[K]) {
  const router = useRouter();
  const [value, setValue] = useState<SettingsMap[K]>(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const set = <F extends keyof SettingsMap[K]>(field: F, v: SettingsMap[K][F]) => setValue((s) => ({ ...s, [field]: v }));
  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const saved = await api<SettingsMap[K]>(`/api/settings/${key}`, { method: "PUT", body: value });
      setValue(saved);
      setMsg({ ok: true, text: "Saved" });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }
  return { value, set, save, saving, msg, setMsg };
}

type Section<K extends SettingsKey> = ReturnType<typeof useSection<K>>;

function SectionCard({ title, subheader, section, children, extraActions }: { title: string; subheader?: React.ReactNode; section: { save: () => void; saving: boolean; msg: Msg }; children: React.ReactNode; extraActions?: React.ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} subheader={subheader} />
      <CardContent sx={{ pt: 0 }}>{children}</CardContent>
      <Divider />
      <CardActions sx={{ px: 2, py: 1.5, gap: 1, flexWrap: "wrap" }}>
        {section.msg && (
          <Typography variant="body2" color={section.msg.ok ? "success.main" : "error.main"} sx={{ mr: "auto" }}>
            {section.msg.text}
          </Typography>
        )}
        <Box sx={{ flexGrow: 1 }} />
        {extraActions}
        <Button variant="contained" onClick={section.save} loading={section.saving}>
          Save
        </Button>
      </CardActions>
    </Card>
  );
}

function Toggle({ checked, onChange, label, help }: { checked: boolean; onChange: (v: boolean) => void; label: string; help?: string }) {
  return (
    <Box>
      <FormControlLabel control={<Switch checked={checked} onChange={(e) => onChange(e.target.checked)} />} label={label} />
      {help && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ ml: 6, mt: -0.5 }}>
          {help}
        </Typography>
      )}
    </Box>
  );
}

function SecretField({ label, value, onChange, helperText }: { label: string; value: string; onChange: (v: string) => void; helperText?: string }) {
  const isSaved = value === SECRET_MASK;
  return (
    <TextField
      label={label}
      type="password"
      autoComplete="new-password"
      value={isSaved ? "" : value}
      placeholder={isSaved ? "•••••••• (saved, leave empty to keep)" : ""}
      onChange={(e) => onChange(e.target.value)}
      onBlur={(e) => {
        if (!e.target.value && isSaved) onChange(SECRET_MASK);
      }}
      slotProps={{ inputLabel: { shrink: isSaved || !!value || undefined } }}
      helperText={helperText}
    />
  );
}

function RoleSelect({ label, value, onChange }: { label: string; value: Role; onChange: (r: Role) => void }) {
  return (
    <TextField select label={label} value={value} onChange={(e) => onChange(e.target.value as Role)}>
      {ROLES.map((r) => (
        <MenuItem key={r} value={r}>
          {ROLE_LABELS[r]}
        </MenuItem>
      ))}
    </TextField>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  return (
    <TextField
      label={label}
      value={value}
      slotProps={{
        input: {
          readOnly: true,
          endAdornment: (
            <InputAdornment position="end">
              <Tooltip title="Copy">
                <IconButton size="small" onClick={() => navigator.clipboard.writeText(value)}>
                  <ContentCopyIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

function EmailChips({ label, value, onChange, helperText }: { label: string; value: string[]; onChange: (v: string[]) => void; helperText?: string }) {
  return (
    <Autocomplete
      multiple
      freeSolo
      options={[]}
      value={value}
      onChange={(_, v) => onChange((v as string[]).map((x) => x.trim()).filter((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)))}
      renderValue={(vals, getItemProps) =>
        vals.map((option, index) => {
          const { key, ...rest } = getItemProps({ index });
          return <Chip key={key} label={option} size="small" {...rest} />;
        })
      }
      renderInput={(p) => <TextField {...p} label={label} placeholder="name@example.com + Enter" helperText={helperText} />}
    />
  );
}

// ---------------- Branding ----------------

function AssetUpload({ asset, label, currentUrl, help }: { asset: "logo" | "favicon"; label: string; currentUrl: string | null; help: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const defaultSrc = `data:image/svg+xml;utf8,${encodeURIComponent(KEYRING_ICON_SVG)}`;

  async function upload(file: File) {
    setBusy(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch(`/api/branding/${asset}`, { method: "PUT", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setMsg({ ok: true, text: "Uploaded" });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }
  async function reset() {
    setBusy(true);
    try {
      await api(`/api/branding/${asset}`, { method: "DELETE" });
      setMsg({ ok: true, text: "Restored the default" });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
      <Box sx={{ width: 72, height: 72, borderRadius: 2, border: 1, borderColor: "divider", display: "grid", placeItems: "center", p: 1, flexShrink: 0, bgcolor: "background.default" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={currentUrl ?? defaultSrc} alt={label} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2">{label}</Typography>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1 }}>
          {help}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Button size="small" variant="outlined" startIcon={<UploadIcon />} onClick={() => input.current?.click()} loading={busy}>
            Upload
          </Button>
          <Button size="small" startIcon={<RestoreIcon />} onClick={reset} disabled={busy}>
            Use default
          </Button>
          {msg && (
            <Typography variant="caption" color={msg.ok ? "success.main" : "error.main"}>
              {msg.text}
            </Typography>
          )}
        </Stack>
        <input
          ref={input}
          type="file"
          hidden
          accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif,image/x-icon,.ico"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
            e.target.value = "";
          }}
        />
      </Box>
    </Stack>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <TextField
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <Box
                component="input"
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
                sx={{ width: 28, height: 28, p: 0, border: 0, bgcolor: "transparent", cursor: "pointer" }}
              />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

function BrandingTab({ s, logoUrl, faviconUrl }: { s: Section<"branding">; logoUrl: string | null; faviconUrl: string }) {
  const v = s.value;
  return (
    <Stack spacing={2}>
      <SectionCard title="Branding" subheader="Name, colours and default appearance. Every user can still switch light/dark for themselves." section={s}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="App name" value={v.appName} onChange={(e) => s.set("appName", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Tagline" value={v.tagline} onChange={(e) => s.set("tagline", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <ColorField label="Primary colour" value={v.primaryColor} onChange={(c) => s.set("primaryColor", c)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <ColorField label="Accent colour" value={v.secondaryColor} onChange={(c) => s.set("secondaryColor", c)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField select label="Default theme" value={v.defaultMode} onChange={(e) => s.set("defaultMode", e.target.value as "light" | "dark" | "system")}>
              <MenuItem value="system">Follow system</MenuItem>
              <MenuItem value="light">Light</MenuItem>
              <MenuItem value="dark">Dark</MenuItem>
            </TextField>
          </Grid>
          <Grid size={12}>
            <TextField label="Message on the sign-in page" value={v.loginMessage} onChange={(e) => s.set("loginMessage", e.target.value)} multiline minRows={2} placeholder="e.g. Use your company account. Contact IT for access." />
          </Grid>
        </Grid>
      </SectionCard>
      <Card>
        <CardHeader title="Logo & favicon" subheader="Changes apply immediately" />
        <CardContent sx={{ pt: 0 }}>
          <Stack spacing={3}>
            <AssetUpload asset="logo" label="Logo" currentUrl={logoUrl} help="Shown in the sidebar and on the sign-in page. SVG or PNG with transparent background works best. Max 1 MB." />
            <AssetUpload asset="favicon" label="Favicon" currentUrl={faviconUrl} help="Browser tab icon. Square SVG, PNG (32×32 or larger) or ICO. Max 1 MB." />
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}

// ---------------- Authentication ----------------

function AuthTab({ local, entra, saml, ldap, info }: { local: Section<"auth.local">; entra: Section<"auth.entra">; saml: Section<"auth.saml">; ldap: Section<"ldap">; info: Info }) {
  const anyOther = entra.value.enabled || saml.value.enabled || ldap.value.loginEnabled;
  return (
    <Stack spacing={2}>
      <Alert severity="info">
        Every enabled method is shown on the sign-in page. Users from Entra ID, SAML and LDAP are matched to existing accounts by email, so an LDAP-synced user can also sign in with SSO.
      </Alert>
      <SectionCard title="Username & password" subheader="Local accounts stored in Keyring" section={local}>
        <Toggle checked={local.value.enabled} onChange={(v) => local.set("enabled", v)} label="Enable username/password sign-in" />
        {!local.value.enabled && !anyOther && <Alert severity="error" sx={{ mt: 1 }}>No other sign-in method is enabled. You would lock everyone out.</Alert>}
        {info.forceLocal && <Alert severity="warning" sx={{ mt: 1 }}>KEYRING_FORCE_LOCAL_LOGIN is set, so password sign-in is always on regardless of this switch.</Alert>}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          If LDAP sign-in is enabled on the LDAP tab, the same form also checks directory passwords.
        </Typography>
      </SectionCard>

      <SectionCard title="Microsoft Entra ID" subheader="OpenID Connect. Register an app in Entra ID (Web platform) with the redirect URI below." section={entra}>
        <Grid container spacing={2}>
          <Grid size={12}>
            <Toggle checked={entra.value.enabled} onChange={(v) => entra.set("enabled", v)} label="Enable Entra ID sign-in" />
          </Grid>
          <Grid size={12}>
            <CopyField label="Redirect URI" value={info.entraRedirectUri} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Directory (tenant) ID" value={entra.value.tenantId} onChange={(e) => entra.set("tenantId", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Application (client) ID" value={entra.value.clientId} onChange={(e) => entra.set("clientId", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <SecretField label="Client secret" value={entra.value.clientSecret} onChange={(v) => entra.set("clientSecret", v)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Button label" value={entra.value.buttonLabel} onChange={(e) => entra.set("buttonLabel", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Admin group object ID" value={entra.value.adminGroupId} onChange={(e) => entra.set("adminGroupId", e.target.value)} helperText="Optional. Members become Admin, others User. Requires the groups claim in the token." />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <RoleSelect label="Role for new users" value={entra.value.defaultRole} onChange={(r) => entra.set("defaultRole", r)} />
          </Grid>
          <Grid size={12}>
            <Toggle checked={entra.value.autoCreateUsers} onChange={(v) => entra.set("autoCreateUsers", v)} label="Create accounts automatically on first sign-in" help="When off, only users that already exist (created manually or by LDAP sync) can sign in." />
          </Grid>
        </Grid>
      </SectionCard>

      <SectionCard
        title="SAML 2.0"
        subheader="For ADFS, Okta, Keycloak, Entra ID (enterprise app) and others"
        section={saml}
        extraActions={
          <Button href="/api/auth/saml/metadata" target="_blank">
            SP metadata
          </Button>
        }
      >
        <Grid container spacing={2}>
          <Grid size={12}>
            <Toggle checked={saml.value.enabled} onChange={(v) => saml.set("enabled", v)} label="Enable SAML sign-in" />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CopyField label="ACS (reply) URL" value={info.samlAcs} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <CopyField label="SP metadata URL" value={info.samlMetadata} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="SP entity ID (identifier)" value={saml.value.spEntityId} onChange={(e) => saml.set("spEntityId", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="IdP sign-on URL" value={saml.value.entryPoint} onChange={(e) => saml.set("entryPoint", e.target.value)} placeholder="https://idp.example.com/saml/sso" />
          </Grid>
          <Grid size={12}>
            <TextField label="IdP signing certificate (PEM or base64)" value={saml.value.idpCert} onChange={(e) => saml.set("idpCert", e.target.value)} multiline minRows={3} slotProps={{ htmlInput: { style: { fontFamily: "monospace", fontSize: 12 } } }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField label="Username attribute" value={saml.value.usernameAttribute} onChange={(e) => saml.set("usernameAttribute", e.target.value)} helperText="Empty = NameID" />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField label="Email attribute" value={saml.value.emailAttribute} onChange={(e) => saml.set("emailAttribute", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField label="Display name attribute" value={saml.value.nameAttribute} onChange={(e) => saml.set("nameAttribute", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Group attribute" value={saml.value.groupAttribute} onChange={(e) => saml.set("groupAttribute", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Admin group value" value={saml.value.adminGroup} onChange={(e) => saml.set("adminGroup", e.target.value)} helperText="Optional. Members become Admin, others User." />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Button label" value={saml.value.buttonLabel} onChange={(e) => saml.set("buttonLabel", e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <RoleSelect label="Role for new users" value={saml.value.defaultRole} onChange={(r) => saml.set("defaultRole", r)} />
          </Grid>
          <Grid size={12}>
            <Toggle checked={saml.value.wantAssertionsSigned} onChange={(v) => saml.set("wantAssertionsSigned", v)} label="Require signed assertions" />
            <Toggle checked={saml.value.autoCreateUsers} onChange={(v) => saml.set("autoCreateUsers", v)} label="Create accounts automatically on first sign-in" />
          </Grid>
        </Grid>
      </SectionCard>
    </Stack>
  );
}

// ---------------- LDAP ----------------

function LdapTab({ s }: { s: Section<"ldap"> }) {
  const v = s.value;
  const [busy, setBusy] = useState<"test" | "sync" | null>(null);
  const [result, setResult] = useState<Msg>(null);

  async function test() {
    setBusy("test");
    setResult(null);
    try {
      const r = await api<{ message: string }>("/api/admin/ldap-test", { body: { settings: v } });
      setResult({ ok: true, text: r.message });
    } catch (err) {
      setResult({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  }
  async function sync() {
    setBusy("sync");
    setResult(null);
    try {
      const r = await api<{ found: number; created: number; updated: number; disabled: number }>("/api/admin/ldap-sync", { body: {} });
      setResult({ ok: true, text: `Sync done: found ${r.found}, created ${r.created}, updated ${r.updated}, disabled ${r.disabled}` });
    } catch (err) {
      setResult({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <SectionCard
      title="LDAP / Active Directory"
      subheader="Directory connection used for password sign-in and user sync"
      section={s}
      extraActions={
        <>
          <Button onClick={test} loading={busy === "test"}>
            Test connection
          </Button>
          <Button onClick={sync} loading={busy === "sync"} disabled={!v.url || !v.baseDn}>
            Sync now (saved settings)
          </Button>
        </>
      }
    >
      <Grid container spacing={2}>
        {result && (
          <Grid size={12}>
            <Alert severity={result.ok ? "success" : "error"}>{result.text}</Alert>
          </Grid>
        )}
        <Grid size={{ xs: 12, sm: 8 }}>
          <TextField label="Server URL" value={v.url} onChange={(e) => s.set("url", e.target.value)} placeholder="ldaps://dc01.corp.local:636" />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Toggle checked={v.startTls} onChange={(x) => s.set("startTls", x)} label="Use StartTLS" />
          <Toggle checked={v.rejectUnauthorized} onChange={(x) => s.set("rejectUnauthorized", x)} label="Verify TLS certificate" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField label="Bind DN (service account)" value={v.bindDn} onChange={(e) => s.set("bindDn", e.target.value)} placeholder="CN=svc-keyring,OU=Service,DC=corp,DC=local" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <SecretField label="Bind password" value={v.bindPassword} onChange={(x) => s.set("bindPassword", x)} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField label="Base DN" value={v.baseDn} onChange={(e) => s.set("baseDn", e.target.value)} placeholder="OU=Users,DC=corp,DC=local" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField label="User filter" value={v.userFilter} onChange={(e) => s.set("userFilter", e.target.value)} helperText="e.g. limit to a group: (&(objectClass=user)(memberOf=CN=Keyring,OU=Groups,DC=corp,DC=local))" />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField label="Username attribute" value={v.usernameAttribute} onChange={(e) => s.set("usernameAttribute", e.target.value)} />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField label="Email attribute" value={v.emailAttribute} onChange={(e) => s.set("emailAttribute", e.target.value)} />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField label="Display name attribute" value={v.nameAttribute} onChange={(e) => s.set("nameAttribute", e.target.value)} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField label="Admin group DN" value={v.adminGroupDn} onChange={(e) => s.set("adminGroupDn", e.target.value)} helperText="Optional. Members (memberOf) become Admin, others User." />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <RoleSelect label="Role for new users" value={v.defaultRole} onChange={(r) => s.set("defaultRole", r)} />
        </Grid>
        <Grid size={12}>
          <Divider sx={{ my: 1 }} />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Toggle checked={v.loginEnabled} onChange={(x) => s.set("loginEnabled", x)} label="Allow sign-in with directory password" help="Uses the username/password form on the sign-in page." />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Toggle checked={v.syncEnabled} onChange={(x) => s.set("syncEnabled", x)} label="Sync users on a schedule" help={v.lastSyncAt ? `Last sync ${new Date(v.lastSyncAt).toLocaleString("sv-SE")}: ${v.lastSyncResult ?? ""}` : "Never synced"} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField label="Sync interval (minutes)" type="number" value={v.syncIntervalMinutes} onChange={(e) => s.set("syncIntervalMinutes", Number(e.target.value))} slotProps={{ htmlInput: { min: 5 } }} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Toggle checked={v.disableMissingUsers} onChange={(x) => s.set("disableMissingUsers", x)} label="Disable users that disappear from the directory" />
        </Grid>
      </Grid>
    </SectionCard>
  );
}

// ---------------- Email ----------------

function EmailTab({ s }: { s: Section<"smtp"> }) {
  const v = s.value;
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Msg>(null);
  async function test() {
    setBusy(true);
    setResult(null);
    try {
      await api("/api/admin/smtp-test", { body: { to, settings: v } });
      setResult({ ok: true, text: `Test email sent to ${to}` });
    } catch (err) {
      setResult({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={2}>
      <SectionCard title="Email (SMTP)" subheader="Outgoing mail server for expiry reminders" section={s}>
        <Grid container spacing={2}>
          <Grid size={12}>
            <Toggle checked={v.enabled} onChange={(x) => s.set("enabled", x)} label="Send email" />
          </Grid>
          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField label="SMTP host" value={v.host} onChange={(e) => s.set("host", e.target.value)} placeholder="smtp.example.com" />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField label="Port" type="number" value={v.port} onChange={(e) => s.set("port", Number(e.target.value))} helperText="587 STARTTLS, 465 TLS, 25 plain" />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Username" value={v.user} onChange={(e) => s.set("user", e.target.value)} autoComplete="off" helperText="Leave empty for unauthenticated relay" />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <SecretField label="Password" value={v.password} onChange={(x) => s.set("password", x)} />
          </Grid>
          <Grid size={12}>
            <TextField label="From" value={v.from} onChange={(e) => s.set("from", e.target.value)} placeholder="Keyring <keyring@example.com>" />
          </Grid>
          <Grid size={12}>
            <Toggle checked={v.secure} onChange={(x) => s.set("secure", x)} label="Use implicit TLS (port 465)" help="Off = plain connection upgraded with STARTTLS when the server supports it." />
            <Toggle checked={v.rejectUnauthorized} onChange={(x) => s.set("rejectUnauthorized", x)} label="Verify the server's TLS certificate" />
          </Grid>
        </Grid>
      </SectionCard>
      <Card>
        <CardHeader title="Send a test email" subheader="Uses the values above, even before you save" />
        <CardContent sx={{ pt: 0 }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <TextField label="Recipient" type="email" value={to} onChange={(e) => setTo(e.target.value)} />
            <Button variant="outlined" onClick={test} loading={busy} disabled={!to} sx={{ flexShrink: 0 }}>
              Send test
            </Button>
          </Stack>
          {result && (
            <Alert severity={result.ok ? "success" : "error"} sx={{ mt: 2 }}>
              {result.text}
            </Alert>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}

// ---------------- Notifications ----------------

function NotificationsTab({ s, info }: { s: Section<"notifications">; info: Info }) {
  const v = s.value;
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Msg>(null);
  async function run() {
    setBusy(true);
    setResult(null);
    try {
      const r = await api<{ checked: number; sent: number; failed: number; skipped: string | null }>("/api/admin/run-notifications", { body: {} });
      setResult(r.skipped ? { ok: false, text: `Skipped: ${r.skipped}` } : { ok: r.failed === 0, text: `Checked ${r.checked} items: ${r.sent} reminders sent, ${r.failed} failed` });
    } catch (err) {
      setResult({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <SectionCard
      title="Expiry reminders"
      subheader={`Checked every 15 minutes; each reminder is sent once per item and expiry date.${v.lastRunAt ? ` Last run ${new Date(v.lastRunAt).toLocaleString("sv-SE")}.` : ""}`}
      section={s}
      extraActions={
        <Button onClick={run} loading={busy}>
          Run now
        </Button>
      }
    >
      <Grid container spacing={2}>
        {result && (
          <Grid size={12}>
            <Alert severity={result.ok ? "success" : "warning"}>{result.text}</Alert>
          </Grid>
        )}
        <Grid size={12}>
          <Toggle checked={v.enabled} onChange={(x) => s.set("enabled", x)} label="Send expiry reminders" />
        </Grid>
        <Grid size={12}>
          <Autocomplete
            multiple
            freeSolo
            options={["90", "60", "30", "14", "7", "3", "1", "0"]}
            value={v.reminderDays.map(String)}
            onChange={(_, val) => s.set("reminderDays", Array.from(new Set((val as string[]).map((x) => parseInt(x, 10)).filter((x) => x >= 0))).sort((a, b) => b - a))}
            renderValue={(vals, getItemProps) =>
              vals.map((option, index) => {
                const { key, ...rest } = getItemProps({ index });
                return <Chip key={key} label={`${option} days`} size="small" {...rest} />;
              })
            }
            renderInput={(p) => <TextField {...p} label="Default reminder schedule (days before expiry)" helperText="0 = the day it expires. Items can override this." />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField label="Send from hour (0–23)" type="number" value={v.sendHour} onChange={(e) => s.set("sendHour", Number(e.target.value))} helperText="Server timezone (TZ)" />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField label="Repeat when overdue (days)" type="number" value={v.overdueRepeatDays} onChange={(e) => s.set("overdueRepeatDays", Number(e.target.value))} helperText="0 = don't repeat" />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField label="'Expiring soon' window (days)" type="number" value={v.warningDays} onChange={(e) => s.set("warningDays", Number(e.target.value))} helperText="Used for status colours" />
        </Grid>
        <Grid size={12}>
          <EmailChips label="Always notify" value={v.alwaysNotify} onChange={(x) => s.set("alwaysNotify", x)} helperText="Receive every reminder, e.g. an ops distribution list" />
        </Grid>
        <Grid size={12}>
          <TextField
            label="Public app URL"
            value={v.appUrl}
            onChange={(e) => s.set("appUrl", e.target.value)}
            placeholder={info.envAppUrl || "https://keyring.example.com"}
            helperText={`Used for links in emails and SSO redirect URIs. Empty = APP_URL environment variable (${info.envAppUrl || "not set"}). Currently: ${info.appUrl}`}
          />
        </Grid>
      </Grid>
    </SectionCard>
  );
}

// ---------------- Page ----------------

const TABS = [
  { value: "branding", label: "Branding" },
  { value: "auth", label: "Sign-in" },
  { value: "ldap", label: "LDAP" },
  { value: "email", label: "Email (SMTP)" },
  { value: "notifications", label: "Notifications" },
];

export default function SettingsTabs({ initialTab, initial, logoUrl, faviconUrl, info }: { initialTab: string; initial: SettingsMap; logoUrl: string | null; faviconUrl: string; info: Info }) {
  const [tab, setTab] = useState(TABS.some((t) => t.value === initialTab) ? initialTab : "branding");
  const branding = useSection("branding", initial.branding);
  const local = useSection("auth.local", initial["auth.local"]);
  const entra = useSection("auth.entra", initial["auth.entra"]);
  const saml = useSection("auth.saml", initial["auth.saml"]);
  const ldap = useSection("ldap", initial.ldap);
  const smtp = useSection("smtp", initial.smtp);
  const notifications = useSection("notifications", initial.notifications);

  return (
    <>
      <PageHeader title="Settings" subtitle="Branding, sign-in methods, directory sync and email" />
      <Tabs
        value={tab}
        onChange={(_, v) => {
          setTab(v);
          window.history.replaceState(null, "", `?tab=${v}`);
        }}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
      >
        {TABS.map((t) => (
          <Tab key={t.value} value={t.value} label={t.label} />
        ))}
      </Tabs>
      <Box sx={{ maxWidth: 960 }}>
        {tab === "branding" && <BrandingTab s={branding} logoUrl={logoUrl} faviconUrl={faviconUrl} />}
        {tab === "auth" && <AuthTab local={local} entra={entra} saml={saml} ldap={ldap} info={info} />}
        {tab === "ldap" && <LdapTab s={ldap} />}
        {tab === "email" && <EmailTab s={smtp} />}
        {tab === "notifications" && <NotificationsTab s={notifications} info={info} />}
      </Box>
    </>
  );
}

