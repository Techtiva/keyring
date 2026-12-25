"use client";

import { useMemo } from "react";
import NextLink from "next/link";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Grid from "@mui/material/Grid";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/Add";
import PageHeader from "@/components/PageHeader";
import StatusChip from "@/components/StatusChip";
import TypeIcon from "@/components/TypeIcon";
import { daysLeft, expiryStatus, formatDate, relativeDays } from "@/lib/shared/expiry";
import type { Item } from "@/lib/shared/types";

function Stat({ label, value, color, href }: { label: string; value: number; color: string; href: string }) {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent component={NextLink} href={href} sx={{ display: "block", color: "inherit", textDecoration: "none", position: "relative", overflow: "hidden" }}>
        <Box sx={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, bgcolor: color }} />
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="h4" sx={{ mt: 0.5 }}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  );
}

function ItemList({ items, warningDays, empty }: { items: Item[]; warningDays: number; empty: string }) {
  if (items.length === 0)
    return (
      <Typography color="text.secondary" sx={{ px: 2, pb: 2 }}>
        {empty}
      </Typography>
    );
  return (
    <List dense disablePadding>
      {items.map((i) => (
        <ListItemButton key={i.id} component={NextLink} href={`/items/${i.id}`} sx={{ gap: 1 }}>
          <ListItemIcon sx={{ minWidth: 36 }}>
            <TypeIcon type={i.type} color="action" />
          </ListItemIcon>
          <ListItemText
            primary={i.name}
            secondary={[i.system, i.environment, i.owner_name].filter(Boolean).join(" · ") || undefined}
            slotProps={{ primary: { noWrap: true, sx: { fontWeight: 600 } }, secondary: { noWrap: true } }}
          />
          <Box sx={{ textAlign: "right", flexShrink: 0 }}>
            <StatusChip status={expiryStatus(i.expires_at, i.status, warningDays)} />
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.25 }}>
              {formatDate(i.expires_at)} · {relativeDays(daysLeft(i.expires_at))}
            </Typography>
          </Box>
        </ListItemButton>
      ))}
    </List>
  );
}

export default function Dashboard({ items, warningDays, userId, setupHint }: { items: Item[]; warningDays: number; userId: string; setupHint: boolean }) {
  const stats = useMemo(() => {
    const active = items.filter((i) => i.status === "active");
    const s = { active: active.length, expired: 0, soon: 0, ok: 0 };
    for (const i of active) {
      const st = expiryStatus(i.expires_at, i.status, warningDays);
      if (st === "expired") s.expired++;
      else if (st === "critical" || st === "warning") s.soon++;
      else s.ok++;
    }
    return s;
  }, [items, warningDays]);

  const attention = items
    .filter((i) => i.status === "active" && i.expires_at && (daysLeft(i.expires_at) ?? 9999) <= warningDays)
    .slice(0, 12);
  const upcoming = items
    .filter((i) => i.status === "active" && i.expires_at && (daysLeft(i.expires_at) ?? -1) > warningDays)
    .slice(0, 8);
  const mine = items.filter((i) => i.status === "active" && i.owner_id === userId).slice(0, 8);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="What's expiring and who needs to act"
        actions={
          <Button component={NextLink} href="/items/new" variant="contained" startIcon={<AddIcon />}>
            Add item
          </Button>
        }
      />
      {setupHint && (
        <Alert severity="info" sx={{ mb: 3 }} action={<Button color="inherit" size="small" component={NextLink} href="/admin/settings?tab=email">Configure</Button>}>
          Email isn&apos;t set up yet, so no expiry reminders will be sent. Configure SMTP in Settings.
        </Alert>
      )}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat label="Tracked (active)" value={stats.active} color="primary.main" href="/items" />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat label="Expired" value={stats.expired} color="error.main" href="/items?status=expired" />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat label={`Expiring ≤ ${warningDays} days`} value={stats.soon} color="warning.main" href="/items?status=expiring" />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat label="OK" value={stats.ok} color="success.main" href="/items?status=ok" />
        </Grid>
      </Grid>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Card>
            <CardHeader title="Needs attention" subheader={`Expired or expiring within ${warningDays} days`} />
            <ItemList items={attention} warningDays={warningDays} empty="Nothing needs attention right now. 🎉" />
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Card sx={{ mb: 2 }}>
            <CardHeader title="Coming up" subheader="Next expiries after that" />
            <ItemList items={upcoming} warningDays={warningDays} empty="No upcoming expiries." />
          </Card>
          <Card>
            <CardHeader title="Owned by me" />
            <ItemList items={mine} warningDays={warningDays} empty="You don't own any items." />
          </Card>
        </Grid>
      </Grid>
    </>
  );
}
