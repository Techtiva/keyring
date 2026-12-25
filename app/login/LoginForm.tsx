"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import MicrosoftIcon from "@mui/icons-material/Microsoft";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import KeyringLogo from "@/components/KeyringLogo";
import ThemeToggle from "@/components/ThemeToggle";
import { useBranding } from "@/components/Providers";
import type { LoginMethods } from "@/lib/shared/types";

export default function LoginForm({ methods, next, initialError }: { methods: LoginMethods; next: string; initialError: string | null }) {
  const branding = useBranding();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);
  const passwordForm = methods.local || methods.ldap;
  const sso = methods.entra.enabled || methods.saml.enabled;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sign-in failed");
      window.location.href = next;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Box
      sx={(t) => ({
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        p: 2,
        background: `radial-gradient(1200px 600px at 10% -10%, ${t.vars ? `rgba(${t.vars.palette.primary.mainChannel} / 0.18)` : "transparent"}, transparent),
                     radial-gradient(900px 500px at 110% 110%, ${t.vars ? `rgba(${t.vars.palette.secondary.mainChannel} / 0.16)` : "transparent"}, transparent)`,
      })}
    >
      <Box sx={{ position: "fixed", top: 12, right: 12 }}>
        <ThemeToggle />
      </Box>
      <Card sx={{ width: "100%", maxWidth: 420, borderRadius: 4 }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack spacing={3}>
            <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center" }}>
              <KeyringLogo size={56} large />
              {branding.tagline && (
                <Typography variant="body2" color="text.secondary">
                  {branding.tagline}
                </Typography>
              )}
            </Stack>

            {branding.loginMessage && <Alert severity="info">{branding.loginMessage}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}

            {passwordForm && (
              <Box component="form" onSubmit={submit}>
                <Stack spacing={2}>
                  <TextField
                    label="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    autoFocus
                    size="medium"
                    required
                  />
                  <TextField
                    label="Password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    size="medium"
                    required
                  />
                  <Button type="submit" variant="contained" size="large" loading={busy}>
                    Sign in
                  </Button>
                </Stack>
              </Box>
            )}

            {passwordForm && sso && <Divider>or</Divider>}

            {sso && (
              <Stack spacing={1.5}>
                {methods.entra.enabled && (
                  <Button
                    variant="outlined"
                    size="large"
                    startIcon={<MicrosoftIcon />}
                    href={`/api/auth/entra/start?next=${encodeURIComponent(next)}`}
                  >
                    {methods.entra.label}
                  </Button>
                )}
                {methods.saml.enabled && (
                  <Button
                    variant="outlined"
                    size="large"
                    startIcon={<VpnKeyIcon />}
                    href={`/api/auth/saml/start?next=${encodeURIComponent(next)}`}
                  >
                    {methods.saml.label}
                  </Button>
                )}
              </Stack>
            )}

            {!passwordForm && !sso && (
              <Alert severity="warning">
                No sign-in method is enabled. Set <code>KEYRING_FORCE_LOCAL_LOGIN=true</code> and restart to regain access.
              </Alert>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
