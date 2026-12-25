"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Chip from "@mui/material/Chip";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import TravelExploreIcon from "@mui/icons-material/TravelExplore";
import PageHeader from "./PageHeader";
import { api } from "@/lib/shared/client-api";
import { ENVIRONMENTS, ITEM_TYPES, ITEM_TYPE_LABELS, type CertInfo, type Item, type ItemType } from "@/lib/shared/types";

export interface OwnerOption {
  id: string;
  name: string;
  email: string | null;
}

type FormState = {
  type: ItemType;
  name: string;
  system: string;
  environment: string;
  description: string;
  owner_id: string | null;
  responsible_team: string;
  notify_owner: boolean;
  notify_emails: string[];
  custom_reminders: boolean;
  reminder_days: number[];
  expires_at: string;
  issued_at: string;
  vendor: string;
  key_identifier: string;
  storage_location: string;
  service_url: string;
  docs_url: string;
  renewal_instructions: string;
  cert_common_name: string;
  cert_sans: string[];
  cert_issuer: string;
  cert_serial: string;
  cert_fingerprint: string;
  auto_check_url: boolean;
  tags: string[];
  status: "active" | "retired";
};

/** ISO string -> value for <input type="datetime-local"> in the browser's timezone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function initial(item: Item | null, defaults: number[], currentUserId: string): FormState {
  return {
    type: item?.type ?? "api_key",
    name: item?.name ?? "",
    system: item?.system ?? "",
    environment: item?.environment ?? "",
    description: item?.description ?? "",
    owner_id: item ? item.owner_id : currentUserId,
    responsible_team: item?.responsible_team ?? "",
    notify_owner: item?.notify_owner ?? true,
    notify_emails: item?.notify_emails ?? [],
    custom_reminders: !!item?.reminder_days,
    reminder_days: item?.reminder_days ?? defaults,
    expires_at: toLocalInput(item?.expires_at ?? null),
    issued_at: toLocalInput(item?.issued_at ?? null),
    vendor: item?.vendor ?? "",
    key_identifier: item?.key_identifier ?? "",
    storage_location: item?.storage_location ?? "",
    service_url: item?.service_url ?? "",
    docs_url: item?.docs_url ?? "",
    renewal_instructions: item?.renewal_instructions ?? "",
    cert_common_name: item?.cert_common_name ?? "",
    cert_sans: item?.cert_sans ?? [],
    cert_issuer: item?.cert_issuer ?? "",
    cert_serial: item?.cert_serial ?? "",
    cert_fingerprint: item?.cert_fingerprint ?? "",
    auto_check_url: item?.auto_check_url ?? false,
    tags: item?.tags ?? [],
    status: item?.status ?? "active",
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ItemForm({
  item,
  owners,
  defaultReminderDays,
  currentUserId,
  knownTags,
  knownSystems,
  knownTeams,
}: {
  item: Item | null;
  owners: OwnerOption[];
  defaultReminderDays: number[];
  currentUserId: string;
  knownTags: string[];
  knownSystems: string[];
  knownTeams: string[];
}) {
  const router = useRouter();
  const [f, setF] = useState<FormState>(() => initial(item, defaultReminderDays, currentUserId));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [inspectMsg, setInspectMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const isCert = f.type === "certificate" || f.type === "domain";

  async function inspect() {
    setInspecting(true);
    setInspectMsg(null);
    try {
      const info = await api<CertInfo>("/api/certs/inspect", { body: { url: f.service_url } });
      setF((s) => ({
        ...s,
        expires_at: toLocalInput(info.validTo),
        issued_at: toLocalInput(info.validFrom),
        cert_common_name: info.commonName ?? s.cert_common_name,
        cert_sans: info.sans,
        cert_issuer: info.issuer ?? "",
        cert_serial: info.serial ?? "",
        cert_fingerprint: info.fingerprint ?? "",
        vendor: s.vendor || info.issuer || "",
        name: s.name || info.commonName || "",
      }));
      setInspectMsg({ ok: true, text: `Read certificate for ${info.commonName ?? "server"}: valid until ${new Date(info.validTo).toLocaleString("sv-SE")}` });
    } catch (err) {
      setInspectMsg({ ok: false, text: (err as Error).message });
    } finally {
      setInspecting(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const body = {
      ...f,
      expires_at: fromLocalInput(f.expires_at),
      issued_at: fromLocalInput(f.issued_at),
      reminder_days: f.custom_reminders ? f.reminder_days : null,
      custom_reminders: undefined,
      cert_sans: isCert ? f.cert_sans : [],
      auto_check_url: isCert && f.auto_check_url,
    };
    try {
      const saved = await api<Item>(item ? `/api/items/${item.id}` : "/api/items", { method: item ? "PUT" : "POST", body });
      router.push(`/items/${saved.id}`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const owner = owners.find((o) => o.id === f.owner_id) ?? null;

  return (
    <Box component="form" onSubmit={save}>
      <PageHeader
        title={item ? `Edit ${item.name}` : "Add item"}
        subtitle="Track an API key, certificate or anything else that expires. Never store the secret itself here, only where it lives."
        actions={
          <>
            <Button onClick={() => router.back()}>Cancel</Button>
            <Button type="submit" variant="contained" loading={saving}>
              {item ? "Save changes" : "Create"}
            </Button>
          </>
        }
      />
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={2}>
            <Card>
              <CardHeader title="What is it?" />
              <CardContent>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 5 }}>
                    <TextField select label="Type" value={f.type} onChange={(e) => set("type", e.target.value as ItemType)} required>
                      {ITEM_TYPES.map((t) => (
                        <MenuItem key={t} value={t}>
                          {ITEM_TYPE_LABELS[t]}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 7 }}>
                    <TextField label="Name" value={f.name} onChange={(e) => set("name", e.target.value)} required placeholder={isCert ? "www.example.com" : "Stripe live secret key"} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 7 }}>
                    <Autocomplete
                      freeSolo
                      options={knownSystems}
                      value={f.system}
                      onInputChange={(_, v) => set("system", v)}
                      renderInput={(p) => <TextField {...p} label="System / service it's used for" placeholder="Billing service, ERP integration…" />}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 5 }}>
                    <Autocomplete
                      freeSolo
                      options={ENVIRONMENTS}
                      value={f.environment}
                      onInputChange={(_, v) => set("environment", v)}
                      renderInput={(p) => <TextField {...p} label="Environment" />}
                    />
                  </Grid>
                  <Grid size={12}>
                    <TextField label="Description" value={f.description} onChange={(e) => set("description", e.target.value)} multiline minRows={2} placeholder="What it grants access to, scopes, who calls it…" />
                  </Grid>
                  <Grid size={12}>
                    <Autocomplete
                      multiple
                      freeSolo
                      options={knownTags}
                      value={f.tags}
                      onChange={(_, v) => set("tags", v as string[])}
                      renderValue={(value, getItemProps) =>
                        value.map((option, index) => {
                          const { key, ...rest } = getItemProps({ index });
                          return <Chip key={key} label={option} size="small" {...rest} />;
                        })
                      }
                      renderInput={(p) => <TextField {...p} label="Tags" placeholder="Type and press Enter" />}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            <Card>
              <CardHeader title="Expiry" />
              <CardContent>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Expires"
                      type="datetime-local"
                      value={f.expires_at}
                      onChange={(e) => set("expires_at", e.target.value)}
                      slotProps={{ inputLabel: { shrink: true } }}
                      helperText="Leave empty if it never expires"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Issued / created"
                      type="datetime-local"
                      value={f.issued_at}
                      onChange={(e) => set("issued_at", e.target.value)}
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            <Card>
              <CardHeader title="Service & documentation" subheader={isCert ? "Point Keyring at the service to read the certificate automatically" : undefined} />
              <CardContent>
                <Grid container spacing={2}>
                  <Grid size={12}>
                    <TextField
                      label={isCert ? "Service URL (where the certificate is served)" : "Service URL"}
                      value={f.service_url}
                      onChange={(e) => set("service_url", e.target.value)}
                      placeholder="https://service.example.com"
                      slotProps={
                        isCert
                          ? {
                              input: {
                                endAdornment: (
                                  <InputAdornment position="end">
                                    <Button size="small" startIcon={<TravelExploreIcon />} onClick={inspect} loading={inspecting} disabled={!f.service_url}>
                                      Read certificate
                                    </Button>
                                  </InputAdornment>
                                ),
                              },
                            }
                          : undefined
                      }
                    />
                    {inspectMsg && (
                      <Alert severity={inspectMsg.ok ? "success" : "error"} sx={{ mt: 1 }}>
                        {inspectMsg.text}
                      </Alert>
                    )}
                  </Grid>
                  <Grid size={12}>
                    <TextField label="Wiki / documentation link" value={f.docs_url} onChange={(e) => set("docs_url", e.target.value)} placeholder="https://wiki.example.com/…" />
                  </Grid>
                  <Grid size={12}>
                    <TextField
                      label="Renewal instructions"
                      value={f.renewal_instructions}
                      onChange={(e) => set("renewal_instructions", e.target.value)}
                      multiline
                      minRows={3}
                      placeholder={"1. Generate a new key in the vendor portal\n2. Update the secret in Vault\n3. Restart the integration"}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            {isCert && (
              <Card>
                <CardHeader title="Certificate details" />
                <CardContent>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField label="Common name (CN)" value={f.cert_common_name} onChange={(e) => set("cert_common_name", e.target.value)} />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField label="Issuer / CA" value={f.cert_issuer} onChange={(e) => set("cert_issuer", e.target.value)} />
                    </Grid>
                    <Grid size={12}>
                      <Autocomplete
                        multiple
                        freeSolo
                        options={[]}
                        value={f.cert_sans}
                        onChange={(_, v) => set("cert_sans", v as string[])}
                        renderValue={(value, getItemProps) =>
                          value.map((option, index) => {
                            const { key, ...rest } = getItemProps({ index });
                            return <Chip key={key} label={option} size="small" {...rest} />;
                          })
                        }
                        renderInput={(p) => <TextField {...p} label="Subject alternative names" />}
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField label="Serial number" value={f.cert_serial} onChange={(e) => set("cert_serial", e.target.value)} />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField label="SHA-256 fingerprint" value={f.cert_fingerprint} onChange={(e) => set("cert_fingerprint", e.target.value)} />
                    </Grid>
                    <Grid size={12}>
                      <FormControlLabel
                        control={<Switch checked={f.auto_check_url} onChange={(e) => set("auto_check_url", e.target.checked)} />}
                        label="Automatically re-read the certificate from the service URL (twice a day) and update the expiry date"
                      />
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            )}
          </Stack>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2}>
            <Card>
              <CardHeader title="Ownership" />
              <CardContent>
                <Stack spacing={2}>
                  <Autocomplete
                    options={owners}
                    value={owner}
                    onChange={(_, v) => set("owner_id", v?.id ?? null)}
                    getOptionLabel={(o) => o.name}
                    isOptionEqualToValue={(a, b) => a.id === b.id}
                    renderOption={(props, o) => {
                      const { key, ...rest } = props;
                      return (
                        <li key={key} {...rest}>
                          <Box>
                            <Typography variant="body2">{o.name}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {o.email ?? "no email"}
                            </Typography>
                          </Box>
                        </li>
                      );
                    }}
                    renderInput={(p) => <TextField {...p} label="Owner / responsible person" />}
                  />
                  <Autocomplete
                    freeSolo
                    options={knownTeams}
                    value={f.responsible_team}
                    onInputChange={(_, v) => set("responsible_team", v)}
                    renderInput={(p) => <TextField {...p} label="Responsible team" />}
                  />
                  <TextField label="Vendor / provider" value={f.vendor} onChange={(e) => set("vendor", e.target.value)} placeholder="Stripe, DigiCert, Azure…" />
                  <TextField label="Key identifier" value={f.key_identifier} onChange={(e) => set("key_identifier", e.target.value)} helperText="Key ID, client ID or last 4 characters. Not the secret." />
                  <TextField label="Where the secret is stored" value={f.storage_location} onChange={(e) => set("storage_location", e.target.value)} placeholder="Vault: kv/prod/billing/stripe" />
                  <TextField select label="Status" value={f.status} onChange={(e) => set("status", e.target.value as "active" | "retired")} helperText="Retired items get no reminders">
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="retired">Retired</MenuItem>
                  </TextField>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardHeader title="Notifications" />
              <CardContent>
                <Stack spacing={2}>
                  <FormControlLabel
                    control={<Switch checked={f.notify_owner} onChange={(e) => set("notify_owner", e.target.checked)} />}
                    label={`Email the owner${owner && !owner.email ? " (owner has no email)" : ""}`}
                  />
                  <Autocomplete
                    multiple
                    freeSolo
                    options={[]}
                    value={f.notify_emails}
                    onChange={(_, v) => set("notify_emails", (v as string[]).map((x) => x.trim()).filter((x) => EMAIL_RE.test(x)))}
                    renderValue={(value, getItemProps) =>
                      value.map((option, index) => {
                        const { key, ...rest } = getItemProps({ index });
                        return <Chip key={key} label={option} size="small" {...rest} />;
                      })
                    }
                    renderInput={(p) => <TextField {...p} label="Also notify" placeholder="team@example.com + Enter" helperText="People or distribution lists to remind" />}
                  />
                  <FormControlLabel
                    control={<Switch checked={f.custom_reminders} onChange={(e) => set("custom_reminders", e.target.checked)} />}
                    label="Custom reminder schedule"
                  />
                  {f.custom_reminders ? (
                    <Autocomplete
                      multiple
                      freeSolo
                      options={["90", "60", "30", "14", "7", "3", "1", "0"]}
                      value={f.reminder_days.map(String)}
                      onChange={(_, v) =>
                        set(
                          "reminder_days",
                          Array.from(new Set((v as string[]).map((x) => parseInt(x, 10)).filter((x) => x >= 0 && x <= 3650))).sort((a, b) => b - a),
                        )
                      }
                      renderValue={(value, getItemProps) =>
                        value.map((option, index) => {
                          const { key, ...rest } = getItemProps({ index });
                          return <Chip key={key} label={`${option}d`} size="small" {...rest} />;
                        })
                      }
                      renderInput={(p) => <TextField {...p} label="Days before expiry" helperText="0 = on the day it expires" />}
                    />
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Default schedule: {defaultReminderDays.join(", ")} days before expiry.
                    </Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
}
