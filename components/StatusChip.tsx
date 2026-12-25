"use client";

import Chip from "@mui/material/Chip";
import { STATUS_LABELS, type ExpiryStatus } from "@/lib/shared/expiry";

const COLORS: Record<ExpiryStatus, "error" | "warning" | "success" | "default" | "info"> = {
  expired: "error",
  critical: "error",
  warning: "warning",
  ok: "success",
  none: "default",
  retired: "default",
};

export default function StatusChip({ status, size = "small" }: { status: ExpiryStatus; size?: "small" | "medium" }) {
  return (
    <Chip
      size={size}
      label={STATUS_LABELS[status]}
      color={COLORS[status]}
      variant={status === "expired" || status === "ok" ? "filled" : "outlined"}
      sx={{ fontWeight: 600 }}
    />
  );
}
