"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useColorScheme } from "@mui/material/styles";
import PageHeader from "@/components/PageHeader";
import { api } from "@/lib/shared/client-api";
import { ROLE_LABELS, SOURCE_LABELS, type SessionUser } from "@/lib/shared/types";

export default function Profile({ user }: { user: SessionUser }) {
  const router = useRouter();
  const { mode, setMode } = useColorScheme();
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function change(e: React.FormEvent) {
    e.preventDefault();
    if (pw !== pw2) return setMsg({ ok: false, text: "The new passwords don't match" });
    setBusy(true);
    try {
      await api("/api/me/password", { body: { current, password: pw } });
      setMsg({ ok: true, text: "Password changed" });
      setCurrent("");
      setPw("");
      setPw2("");
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Profile" />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ mb: 2 }}>
            <CardHeader title={user.displayName || user.username} subheader={`${ROLE_LABELS[user.role]} · signed in via ${SOURCE_LABELS[user.source]}`} />
            <CardContent sx={{ pt: 0 }}>
              <Typography>Username: {user.username}</Typography>
              <Typography>Email: {user.email ?? "—"}</Typography>
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Appearance" />
            <CardContent sx={{ pt: 0 }}>
              <ToggleButtonGroup exclusive value={mode ?? "system"} onChange={(_, v) => v && setMode(v)} size="small">
                <ToggleButton value="light">Light</ToggleButton>
                <ToggleButton value="system">System</ToggleButton>
                <ToggleButton value="dark">Dark</ToggleButton>
              </ToggleButtonGroup>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardHeader title="Change password" />
            <CardContent sx={{ pt: 0 }}>
              {user.source !== "local" ? (
                <Alert severity="info">Your password is managed by {SOURCE_LABELS[user.source]}.</Alert>
              ) : (
                <Stack component="form" spacing={2} onSubmit={change}>
                  {msg && <Alert severity={msg.ok ? "success" : "error"}>{msg.text}</Alert>}
                  <TextField label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
                  <TextField label="New password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required helperText="At least 8 characters" />
                  <TextField label="Repeat new password" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
                  <Button type="submit" variant="contained" loading={busy} sx={{ alignSelf: "flex-start" }}>
                    Change password
                  </Button>
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </>
  );
}
