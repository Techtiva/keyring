"use client";

import { useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Grid from "@mui/material/Grid";
import Link from "@mui/material/Link";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import EditIcon from "@mui/icons-material/EditOutlined";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import SendIcon from "@mui/icons-material/SendOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PageHeader from "@/components/PageHeader";
import StatusChip from "@/components/StatusChip";
import TypeIcon from "@/components/TypeIcon";
import { api } from "@/lib/shared/client-api";
import { daysLeft, expiryStatus, formatDate, relativeDays } from "@/lib/shared/expiry";
import { ITEM_TYPE_LABELS, type Item } from "@/lib/shared/types";

export interface NotificationRow {
  id: string;
  threshold: number;
  sent_at: string;
  recipients: string[];
  success: boolean;
  error: string | null;
  manual: boolean;
}
export interface HistoryRow {
  id: string;
  at: string;
  username: string | null;
  action: string;
  details: Record<string, unknown> | null;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === null || children === undefined || children === "" || (Array.isArray(children) && children.length === 0)) return null;
  return (
    <TableRow>
      <TableCell component="th" sx={{ color: "text.secondary", width: 200, verticalAlign: "top", borderBottomStyle: "dashed" }}>
        {label}
      </TableCell>
      <TableCell sx={{ wordBreak: "break-word", borderBottomStyle: "dashed" }}>{children}</TableCell>
    </TableRow>
  );
}

function ExtLink({ href }: { href: string | null }) {
  if (!href) return null;
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
      {href} <OpenInNewIcon sx={{ fontSize: 14 }} />
    </Link>
  );
}

const ACTION_LABELS: Record<string, string> = {
  "item.create": "Created",
  "item.update": "Updated",
  "item.auto_update": "Expiry updated from service URL",
  "item.notify": "Reminder sent manually",
};

export default function ItemView({
  item,
  warningDays,
  reminderDays,
  recipients,
  notifications,
  history,
}: {
  item: Item;
  warningDays: number;
  reminderDays: number[];
  recipients: string[];
  notifications: NotificationRow[];
  history: HistoryRow[];
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const status = expiryStatus(item.expires_at, item.status, warningDays);
  const d = daysLeft(item.expires_at);
  const isCert = item.type === "certificate" || item.type === "domain";

  async function sendNow() {
    setBusy(true);
    try {
      const r = await api<{ recipients: string[] }>(`/api/items/${item.id}/notify`, { body: {} });
      setToast({ ok: true, text: `Reminder sent to ${r.recipients.join(", ")}` });
      router.refresh();
    } catch (err) {
      setToast({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api(`/api/items/${item.id}`, { method: "DELETE" });
      router.push("/items");
      router.refresh();
    } catch (err) {
      setToast({ ok: false, text: (err as Error).message });
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  return (
    <>
      <PageHeader
        title={
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            <TypeIcon type={item.type} color="primary" sx={{ fontSize: 34 }} />
            <span>{item.name}</span>
          </Stack>
        }
        subtitle={[ITEM_TYPE_LABELS[item.type], item.system, item.environment].filter(Boolean).join(" · ")}
        actions={
          <>
            <Button startIcon={<SendIcon />} onClick={sendNow} loading={busy} disabled={!item.expires_at}>
              Send reminder now
            </Button>
            <Button startIcon={<DeleteIcon />} color="error" onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
            <Button variant="contained" startIcon={<EditIcon />} component={NextLink} href={`/items/${item.id}/edit`}>
              Edit
            </Button>
          </>
        }
      />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={2}>
            <Card>
              <CardContent sx={{ display: "flex", alignItems: "center", gap: 3, flexWrap: "wrap" }}>
                <Box>
                  <Typography variant="overline" color="text.secondary">
                    Expires
                  </Typography>
                  <Typography variant="h5">{formatDate(item.expires_at, true)}</Typography>
                  <Typography color="text.secondary">{relativeDays(d)}</Typography>
                </Box>
                <Box sx={{ flexGrow: 1 }} />
                <StatusChip status={status} size="medium" />
              </CardContent>
              {item.last_check_error && item.auto_check_url && (
                <Alert severity="warning" sx={{ borderRadius: 0 }}>
                  Last automatic certificate check failed: {item.last_check_error}
                </Alert>
              )}
            </Card>

            <Card>
              <CardHeader title="Details" />
              <Table size="small">
                <TableBody>
                  <Field label="Description">{item.description && <Box sx={{ whiteSpace: "pre-wrap" }}>{item.description}</Box>}</Field>
                  <Field label="System / service">{item.system}</Field>
                  <Field label="Environment">{item.environment}</Field>
                  <Field label="Vendor / provider">{item.vendor}</Field>
                  <Field label="Key identifier">{item.key_identifier}</Field>
                  <Field label="Secret stored in">{item.storage_location}</Field>
                  <Field label="Service URL">{item.service_url && <ExtLink href={item.service_url} />}</Field>
                  <Field label="Documentation">{item.docs_url && <ExtLink href={item.docs_url} />}</Field>
                  <Field label="Issued">{item.issued_at && formatDate(item.issued_at, true)}</Field>
                  <Field label="Tags">
                    {item.tags.length > 0 && (
                      <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap" }}>
                        {item.tags.map((t) => (
                          <Chip key={t} label={t} size="small" />
                        ))}
                      </Stack>
                    )}
                  </Field>
                  <Field label="Status">{item.status === "retired" ? "Retired (no reminders)" : "Active"}</Field>
                </TableBody>
              </Table>
            </Card>

            {isCert && (
              <Card>
                <CardHeader title="Certificate" subheader={item.auto_check_url ? `Auto-checked from service URL${item.last_checked_at ? `, last ${formatDate(item.last_checked_at, true)}` : ""}` : undefined} />
                <Table size="small">
                  <TableBody>
                    <Field label="Common name">{item.cert_common_name}</Field>
                    <Field label="Alternative names">{item.cert_sans.length > 0 && item.cert_sans.join(", ")}</Field>
                    <Field label="Issuer">{item.cert_issuer}</Field>
                    <Field label="Serial">{item.cert_serial && <code>{item.cert_serial}</code>}</Field>
                    <Field label="SHA-256 fingerprint">{item.cert_fingerprint && <code style={{ fontSize: 12 }}>{item.cert_fingerprint}</code>}</Field>
                  </TableBody>
                </Table>
              </Card>
            )}

            {item.renewal_instructions && (
              <Card>
                <CardHeader title="Renewal instructions" />
                <CardContent sx={{ pt: 0 }}>
                  <Typography sx={{ whiteSpace: "pre-wrap" }}>{item.renewal_instructions}</Typography>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader title="History" />
              <Table size="small">
                <TableBody>
                  {history.length === 0 && (
                    <TableRow>
                      <TableCell sx={{ color: "text.secondary" }}>No changes recorded.</TableCell>
                    </TableRow>
                  )}
                  {history.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell sx={{ width: 170, color: "text.secondary", verticalAlign: "top" }}>{formatDate(h.at, true)}</TableCell>
                      <TableCell sx={{ verticalAlign: "top" }}>
                        <b>{ACTION_LABELS[h.action] ?? h.action}</b> by {h.username ?? "system"}
                        {h.action.endsWith("update") && h.details && (
                          <Typography variant="caption" component="div" color="text.secondary">
                            Changed: {Object.keys(h.details).join(", ")}
                          </Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </Stack>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2}>
            <Card>
              <CardHeader title="Ownership" />
              <Table size="small">
                <TableBody>
                  <Field label="Owner">
                    {item.owner_name ? (
                      <>
                        {item.owner_name}
                        {item.owner_email && (
                          <Typography variant="caption" component="div" color="text.secondary">
                            <Link href={`mailto:${item.owner_email}`}>{item.owner_email}</Link>
                          </Typography>
                        )}
                      </>
                    ) : (
                      <Typography color="warning.main">No owner</Typography>
                    )}
                  </Field>
                  <Field label="Team">{item.responsible_team}</Field>
                  <Field label="Created">{`${formatDate(item.created_at)}${item.created_by_name ? ` by ${item.created_by_name}` : ""}`}</Field>
                  <Field label="Updated">{`${formatDate(item.updated_at)}${item.updated_by_name ? ` by ${item.updated_by_name}` : ""}`}</Field>
                </TableBody>
              </Table>
            </Card>

            <Card>
              <CardHeader title="Reminders" subheader={`${reminderDays.join(", ")} days before expiry${item.reminder_days ? " (custom)" : ""}`} />
              <CardContent sx={{ pt: 0 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Recipients
                </Typography>
                {recipients.length ? (
                  <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap" }}>
                    {recipients.map((r) => (
                      <Chip key={r} label={r} size="small" variant="outlined" />
                    ))}
                  </Stack>
                ) : (
                  <Alert severity="warning">Nobody will be notified. Set an owner with an email address or add recipients.</Alert>
                )}
                <Typography variant="body2" color="text.secondary" sx={{ mt: 2, mb: 1 }}>
                  Sent
                </Typography>
                {notifications.length === 0 && <Typography variant="body2">No reminders sent yet.</Typography>}
                <Stack spacing={1}>
                  {notifications.map((n) => (
                    <Box key={n.id} sx={{ fontSize: 13 }}>
                      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                        <span>{formatDate(n.sent_at, true)}</span>
                        <Chip
                          size="small"
                          color={n.success ? "success" : "error"}
                          variant="outlined"
                          label={n.manual ? "manual" : n.threshold < 0 ? `${-n.threshold}d overdue` : `${n.threshold}d`}
                        />
                      </Box>
                      {!n.success && n.error && (
                        <Typography variant="caption" color="error">
                          {n.error}
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>

      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <DialogTitle>Delete {item.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>This removes the item and its reminder history. Consider marking it as retired instead if you want to keep the record.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={remove} loading={busy}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={!!toast} autoHideDuration={6000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        <Alert severity={toast?.ok ? "success" : "error"} onClose={() => setToast(null)} variant="filled">
          {toast?.text}
        </Alert>
      </Snackbar>
    </>
  );
}
