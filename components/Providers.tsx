"use client";

import { createContext, useContext, useMemo } from "react";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider, createTheme, darken, lighten } from "@mui/material/styles";
import type { PublicBranding } from "@/lib/shared/types";

const BrandingContext = createContext<PublicBranding | null>(null);
export function useBranding(): PublicBranding {
  const b = useContext(BrandingContext);
  if (!b) throw new Error("useBranding outside Providers");
  return b;
}

function safeColor(c: string, fallback: string) {
  return /^#[0-9a-f]{6}$/i.test(c) ? c : fallback;
}

export function buildTheme(branding: Pick<PublicBranding, "primaryColor" | "secondaryColor">) {
  const primary = safeColor(branding.primaryColor, "#0E7C86");
  const secondary = safeColor(branding.secondaryColor, "#E3A524");
  return createTheme({
    cssVariables: { colorSchemeSelector: "class" },
    colorSchemes: {
      light: {
        palette: {
          primary: { main: primary },
          secondary: { main: secondary },
          background: { default: "#F3F6F7", paper: "#FFFFFF" },
        },
      },
      dark: {
        palette: {
          primary: { main: lighten(primary, 0.3) },
          secondary: { main: lighten(secondary, 0.15) },
          background: { default: darken(primary, 0.88), paper: darken(primary, 0.8) },
        },
      },
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: '"Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      h4: { fontWeight: 700, letterSpacing: "-0.02em" },
      h5: { fontWeight: 700, letterSpacing: "-0.01em" },
      h6: { fontWeight: 600 },
      button: { textTransform: "none", fontWeight: 600 },
    },
    components: {
      MuiButton: { defaultProps: { disableElevation: true } },
      MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: "none" } } },
      MuiCard: { defaultProps: { variant: "outlined" } },
      MuiTextField: { defaultProps: { size: "small", fullWidth: true } },
      MuiAppBar: { defaultProps: { elevation: 0, color: "inherit" } },
    },
  });
}

export default function Providers({ branding, children }: { branding: PublicBranding; children: React.ReactNode }) {
  const theme = useMemo(() => buildTheme(branding), [branding]);
  return (
    <AppRouterCacheProvider>
      <ThemeProvider theme={theme} defaultMode={branding.defaultMode}>
        <CssBaseline enableColorScheme />
        <BrandingContext.Provider value={branding}>{children}</BrandingContext.Provider>
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
