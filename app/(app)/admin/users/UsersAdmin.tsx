"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/PersonAddAlt";
import SyncIcon from "@mui/icons-material/Sync";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import PageHeader from "@/components/PageHeader";
import { api } from "@/lib/shared/client-api";
import { formatDate } from "@/lib/shared/expiry";
import { ROLES, ROLE_LABELS, SOURCE_LABELS, type Role, type UserRow } from "@/lib/shared/types";

type Draft = { id?: string; source: UserRow["source"]; username: string; email: string; display_name: string; role: Role; disabled: boolean; password: string };

export default function UsersAdmin({ users, meId, ldapSync, lastSync }: { users: UserRow[]; meId: string; ldapSync: boolean; lastSync: string | null }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const open = (u?: UserRow) => {
    setError(null);
    setDraft(
      u
        ? { id: u.id, source: u.source, username: u.username, email: u.email ?? "", display_name: u.display_name ?? "", role: u.role, disabled: u.disabled, password: "" }
        : { source: "local", username: "", email: "", display_name: "", role: "user", disabled: false, password: "" },
    );
  };

  async function save() {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      if (draft.id) await api(`/api/users/${draft.id}`, { method: "PUT", body: draft });
      else await api("/api/users", { body: draft });
      setDraft(null);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!draft?.id || !confirm(`Delete user ${draft.username}? Items they own will have no owner.`)) return;
    setBusy(true);
    try {
      await api(`/api/users/${draft.id}`, { method: "DELETE" });
      setDraft(null);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function syncNow() {
    setBusy(true);
    setSyncMsg(null);
    try {
      const r = await api<{ found: number; created: number; updated: number; disabled: number }>("/api/admin/ldap-sync", { body: {} });
      setSyncMsg({ ok: true, text: `Found ${r.found}, created ${r.created}, updated ${r.updated}, disabled ${r.disabled}` });
      router.refresh();
    } catch (err) {
      setSyncMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const columns: GridColDef<UserRow>[] = [
    { field: "display_name", headerName: "Name", flex: 1, minWidth: 160, valueGetter: (v, r) => v || r.username },
    { field: "username", headerName: "Username", flex: 1, minWidth: 140 },
    { field: "email", headerName: "Email", flex: 1.2, minWidth: 180 },
    { field: "source", headerName: "Source", width: 100, valueFormatter: (v: UserRow["source"]) => SOURCE_LABELS[v] },
    {
      field: "role",
      headerName: "Role",
      width: 100,
      renderCell: (p) => <Chip size="small" label={ROLE_LABELS[p.value as Role]} color={p.value === "admin" ? "secondary" : "default"} />,
    },
    {
      field: "disabled",
      headerName: "Status",
      width: 110,
      renderCell: (p) =>
        p.value ? <Chip size="small" label="Disabled" variant="outlined" /> : p.row.password_is_default ? <Chip size="small" color="warning" label="Default pw" /> : <Chip size="small" color="success" variant="outlined" label="Active" />,
    },
    { field: "last_login_at", headerName: "Last sign-in", width: 150, valueFormatter: (v: string | null) => (v ? formatDate(v, true) : "never") },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Admins manage settings, branding and users. Users can view and manage keys and certificates."
        actions={
          <>
            {ldapSync && (
              <Button startIcon={<SyncIcon />} onClick={syncNow} loading={busy && !draft}>
                Sync LDAP now
              </Button>
            )}
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => open()}>
              Add local user
            </Button>
          </>
        }
      />
      {ldapSync && lastSync && !syncMsg && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Last LDAP sync {lastSync}
        </Typography>
      )}
      {syncMsg && (
        <Alert severity={syncMsg.ok ? "success" : "error"} sx={{ mb: 2 }} onClose={() => setSyncMsg(null)}>
          {syncMsg.text}
        </Alert>
      )}
      <Card>
        <DataGrid
          rows={users}
          columns={columns}
          autoHeight
          showToolbar
          disableRowSelectionOnClick
          onRowClick={(p) => open(p.row)}
          initialState={{ pagination: { paginationModel: { pageSize: 25 } } }}
          pageSizeOptions={[25, 50, 100]}
          sx={{ border: 0, "& .MuiDataGrid-row": { cursor: "pointer" } }}
        />
      </Card>

      <Dialog open={!!draft} onClose={() => setDraft(null)} fullWidth maxWidth="sm">
        {draft && (
          <>
            <DialogTitle>{draft.id ? `Edit ${draft.username}` : "Add local user"}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {error && <Alert severity="error">{error}</Alert>}
                {draft.id && draft.source !== "local" && (
                  <Alert severity="info">This account comes from {SOURCE_LABELS[draft.source]}. Name and email may be overwritten at next sign-in or sync.</Alert>
                )}
                <TextField label="Username" value={draft.username} disabled={!!draft.id} onChange={(e) => setDraft({ ...draft, username: e.target.value })} required />
                <TextField label="Display name" value={draft.display_name} onChange={(e) => setDraft({ ...draft, display_name: e.target.value })} />
                <TextField label="Email" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} helperText="Used for expiry reminders on items this user owns" />
                <TextField select label="Role" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as Role })}>
                  {ROLES.map((r) => (
                    <MenuItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </MenuItem>
                  ))}
                </TextField>
                {draft.source === "local" && (
                  <TextField
                    label={draft.id ? "New password" : "Password"}
                    type="password"
                    autoComplete="new-password"
                    value={draft.password}
                    onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                    required={!draft.id}
                    helperText={draft.id ? "Leave empty to keep the current password" : "At least 8 characters"}
                  />
                )}
                {draft.id && (
                  <FormControlLabel
                    control={<Switch checked={draft.disabled} disabled={draft.id === meId} onChange={(e) => setDraft({ ...draft, disabled: e.target.checked })} />}
                    label="Disabled (cannot sign in)"
                  />
                )}
              </Stack>
            </DialogContent>
            <DialogActions>
              {draft.id && draft.id !== meId && (
                <Button color="error" onClick={remove} disabled={busy} sx={{ mr: "auto" }}>
                  Delete user
                </Button>
              )}
              <Button onClick={() => setDraft(null)}>Cancel</Button>
              <Button variant="contained" onClick={save} loading={busy}>
                Save
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}
