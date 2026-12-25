"use client";

import { useState } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import Alert from "@mui/material/Alert";
import AppBar from "@mui/material/AppBar";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import DashboardIcon from "@mui/icons-material/SpaceDashboardOutlined";
import KeyIcon from "@mui/icons-material/KeyOutlined";
import AddIcon from "@mui/icons-material/Add";
import PeopleIcon from "@mui/icons-material/PeopleAltOutlined";
import SettingsIcon from "@mui/icons-material/SettingsOutlined";
import HistoryIcon from "@mui/icons-material/HistoryOutlined";
import MenuIcon from "@mui/icons-material/Menu";
import LogoutIcon from "@mui/icons-material/Logout";
import PersonIcon from "@mui/icons-material/PersonOutlined";
import KeyringLogo from "./KeyringLogo";
import ThemeToggle from "./ThemeToggle";
import { ROLE_LABELS, type SessionUser } from "@/lib/shared/types";

const DRAWER = 248;

export default function AppShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const isAdmin = user.role === "admin";

  const nav = [
    { href: "/", label: "Dashboard", icon: <DashboardIcon /> },
    { href: "/items", label: "Keys & certificates", icon: <KeyIcon /> },
  ];
  const adminNav = [
    { href: "/admin/users", label: "Users", icon: <PeopleIcon /> },
    { href: "/admin/settings", label: "Settings", icon: <SettingsIcon /> },
    { href: "/admin/audit", label: "Audit log", icon: <HistoryIcon /> },
  ];
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const drawer = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Toolbar sx={{ px: 2.5 }}>
        <NextLink href="/" style={{ color: "inherit", textDecoration: "none" }}>
          <KeyringLogo size={32} />
        </NextLink>
      </Toolbar>
      <Box sx={{ px: 2, pb: 1 }}>
        <Button component={NextLink} href="/items/new" variant="contained" fullWidth startIcon={<AddIcon />} onClick={() => setMobileOpen(false)}>
          Add item
        </Button>
      </Box>
      <List sx={{ px: 1 }}>
        {nav.map((n) => (
          <ListItemButton
            key={n.href}
            component={NextLink}
            href={n.href}
            selected={isActive(n.href)}
            onClick={() => setMobileOpen(false)}
            sx={{ borderRadius: 2, mb: 0.5 }}
          >
            <ListItemIcon>{n.icon}</ListItemIcon>
            <ListItemText primary={n.label} />
          </ListItemButton>
        ))}
      </List>
      {isAdmin && (
        <List sx={{ px: 1 }} subheader={<ListSubheader sx={{ bgcolor: "transparent", lineHeight: "32px" }}>Administration</ListSubheader>}>
          {adminNav.map((n) => (
            <ListItemButton
              key={n.href}
              component={NextLink}
              href={n.href}
              selected={isActive(n.href)}
              onClick={() => setMobileOpen(false)}
              sx={{ borderRadius: 2, mb: 0.5 }}
            >
              <ListItemIcon>{n.icon}</ListItemIcon>
              <ListItemText primary={n.label} />
            </ListItemButton>
          ))}
        </List>
      )}
    </Box>
  );

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const name = user.displayName || user.username;

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <AppBar position="fixed" sx={{ width: { md: `calc(100% - ${DRAWER}px)` }, ml: { md: `${DRAWER}px` }, borderBottom: 1, borderColor: "divider", bgcolor: "background.default" }}>
        <Toolbar>
          <IconButton edge="start" onClick={() => setMobileOpen(true)} sx={{ mr: 1, display: { md: "none" } }} aria-label="Open menu">
            <MenuIcon />
          </IconButton>
          <Box sx={{ flexGrow: 1 }} />
          <ThemeToggle />
          <Button onClick={(e) => setAnchor(e.currentTarget)} sx={{ ml: 1, color: "text.primary" }} startIcon={<Avatar sx={{ width: 28, height: 28, fontSize: 14, bgcolor: "primary.main" }}>{name[0]?.toUpperCase()}</Avatar>}>
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
              {name}
            </Box>
          </Button>
          <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
            <Box sx={{ px: 2, py: 1 }}>
              <Typography variant="subtitle2">{name}</Typography>
              <Typography variant="caption" color="text.secondary">
                {user.email ?? user.username} · {ROLE_LABELS[user.role]}
              </Typography>
            </Box>
            <Divider />
            <MenuItem component={NextLink} href="/profile" onClick={() => setAnchor(null)}>
              <ListItemIcon>
                <PersonIcon fontSize="small" />
              </ListItemIcon>
              Profile
            </MenuItem>
            <MenuItem onClick={logout}>
              <ListItemIcon>
                <LogoutIcon fontSize="small" />
              </ListItemIcon>
              Sign out
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: DRAWER }, flexShrink: { md: 0 } }}>
        <Drawer variant="temporary" open={mobileOpen} onClose={() => setMobileOpen(false)} sx={{ display: { xs: "block", md: "none" }, "& .MuiDrawer-paper": { width: DRAWER } }}>
          {drawer}
        </Drawer>
        <Drawer variant="permanent" open sx={{ display: { xs: "none", md: "block" }, "& .MuiDrawer-paper": { width: DRAWER, boxSizing: "border-box" } }}>
          {drawer}
        </Drawer>
      </Box>

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, sm: 3 }, width: { md: `calc(100% - ${DRAWER}px)` } }}>
        <Toolbar />
        {user.passwordIsDefault && (
          <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" component={NextLink} href="/profile">Change password</Button>}>
            You are using the default admin password. Change it, or create your own admin account and delete this one.
          </Alert>
        )}
        {children}
      </Box>
    </Box>
  );
}
