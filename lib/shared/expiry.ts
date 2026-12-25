export type ExpiryStatus = "expired" | "critical" | "warning" | "ok" | "none" | "retired";

const DAY = 86_400_000;

/** Calendar days until expiry in local time: today = 0, tomorrow = 1, yesterday = -1. */
export function daysLeft(expiresAt: string | Date | null, now: Date = new Date()): number | null {
  if (!expiresAt) return null;
  const exp = typeof expiresAt === "string" ? new Date(expiresAt) : expiresAt;
  if (Number.isNaN(exp.getTime())) return null;
  const a = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((a - b) / DAY);
}

export function expiryStatus(
  expiresAt: string | null,
  status: "active" | "retired",
  warningDays = 30,
  now: Date = new Date(),
): ExpiryStatus {
  if (status === "retired") return "retired";
  if (!expiresAt) return "none";
  if (new Date(expiresAt).getTime() <= now.getTime()) return "expired";
  const d = daysLeft(expiresAt, now)!;
  if (d <= Math.min(7, warningDays)) return "critical";
  if (d <= warningDays) return "warning";
  return "ok";
}

export const STATUS_LABELS: Record<ExpiryStatus, string> = {
  expired: "Expired",
  critical: "Expires soon",
  warning: "Expiring",
  ok: "OK",
  none: "No expiry",
  retired: "Retired",
};

export function relativeDays(d: number | null): string {
  if (d === null) return "—";
  if (d < 0) return d === -1 ? "expired yesterday" : `expired ${-d} days ago`;
  if (d === 0) return "expires today";
  if (d === 1) return "in 1 day";
  return `in ${d} days`;
}

export function formatDate(value: string | null, withTime = false): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return withTime
    ? d.toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" })
    : d.toLocaleDateString("sv-SE");
}
