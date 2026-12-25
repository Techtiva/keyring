"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { KEYRING_ICON_SVG } from "@/lib/shared/logo";
import { useBranding } from "./Providers";

const ICON_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(KEYRING_ICON_SVG)}`;

/** Logo mark + app name. Uses the uploaded logo from branding settings when there is one. */
export default function KeyringLogo({ size = 36, showName = true, large = false }: { size?: number; showName?: boolean; large?: boolean }) {
  const b = useBranding();
  if (b.logoUrl) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={b.logoUrl} alt={b.appName} style={{ height: size, maxWidth: size * 6, objectFit: "contain" }} />
        {showName && large && (
          <Typography variant="h5" component="span">
            {b.appName}
          </Typography>
        )}
      </Box>
    );
  }
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ICON_DATA_URL} alt="" width={size} height={size} style={{ display: "block" }} />
      {showName && (
        <Typography
          variant={large ? "h4" : "h6"}
          component="span"
          sx={{ fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1 }}
        >
          {b.appName}
        </Typography>
      )}
    </Box>
  );
}
