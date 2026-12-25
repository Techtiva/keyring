import { query, queryOne } from "./db";
import { getAppUrl, getSettings, saveSettings } from "./settings";
import { emailLayout, escapeHtml, sendMail } from "./mailer";
import { getItem, listItems } from "./items";
import { inspectCertificate } from "./certs";
import { audit } from "./audit";
import { daysLeft, formatDate, relativeDays } from "@/lib/shared/expiry";
import { ITEM_TYPE_LABELS, type Item } from "@/lib/shared/types";

/**
 * Which reminder "slot" an item is in right now, or null when no reminder is due.
 * Thresholds are days-before-expiry (e.g. [60,30,14,7,1,0]). Once expired, a new slot opens
 * every `overdueRepeatDays` days (-7, -14, …) so overdue items keep nagging.
 */
export function dueThreshold(days: number, thresholds: number[], overdueRepeatDays: number): number | null {
  const crossed = thresholds.filter((t) => days <= t);
  if (crossed.length === 0) return null;
  let slot = Math.min(...crossed);
  if (days < 0 && overdueRepeatDays > 0) {
    const overdue = -Math.floor(-days / overdueRepeatDays) * overdueRepeatDays;
    slot = Math.min(slot, overdue);
  }
  return slot;
}

export async function recipientsFor(item: Item): Promise<string[]> {
  const n = await getSettings("notifications");
  const list = [...item.notify_emails, ...n.alwaysNotify];
  if (item.notify_owner && item.owner_email) list.push(item.owner_email);
  return Array.from(new Set(list.map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@"))));
}

async function renderEmail(item: Item) {
  const [branding, appUrl] = await Promise.all([getSettings("branding"), getAppUrl()]);
  const d = daysLeft(item.expires_at);
  const expired = d !== null && new Date(item.expires_at!).getTime() <= Date.now();
  const label = ITEM_TYPE_LABELS[item.type] ?? item.type;
  const subject = expired
    ? `[${branding.appName}] EXPIRED: ${label} "${item.name}"${item.system ? ` (${item.system})` : ""}`
    : `[${branding.appName}] ${label} "${item.name}" expires ${relativeDays(d)}`;
  const link = `${appUrl}/items/${item.id}`;

  const rows: [string, string | null][] = [
    ["Type", label],
    ["System / service", item.system],
    ["Environment", item.environment],
    ["Expires", `${formatDate(item.expires_at, true)} (${relativeDays(d)})`],
    ["Owner", item.owner_name ? `${item.owner_name}${item.owner_email ? ` <${item.owner_email}>` : ""}` : null],
    ["Responsible team", item.responsible_team],
    ["Vendor / issuer", item.vendor ?? item.cert_issuer],
    ["Identifier", item.key_identifier ?? item.cert_common_name],
    ["Stored in", item.storage_location],
    ["Service URL", item.service_url],
    ["Documentation", item.docs_url],
  ];
  const table = rows
    .filter(([, v]) => v)
    .map(([k, v]) => {
      const val = /^https?:\/\//.test(v!) ? `<a href="${escapeHtml(v!)}">${escapeHtml(v!)}</a>` : escapeHtml(v!);
      return `<tr><td style="padding:6px 12px 6px 0;color:#6b7b80;white-space:nowrap;vertical-align:top">${k}</td><td style="padding:6px 0">${val}</td></tr>`;
    })
    .join("");
  const instructions = item.renewal_instructions
    ? `<h3 style="font-size:15px;margin:20px 0 6px">Renewal instructions</h3><div style="white-space:pre-wrap;background:#f6f8f8;border-radius:8px;padding:12px">${escapeHtml(item.renewal_instructions)}</div>`
    : "";
  const banner = expired
    ? `<p style="background:#fdecea;color:#b3261e;padding:10px 12px;border-radius:8px;margin:0 0 16px"><b>This ${label.toLowerCase()} has expired.</b> Anything depending on it may already be failing.</p>`
    : `<p style="margin:0 0 16px">This ${label.toLowerCase()} expires <b>${relativeDays(d)}</b>. Please renew it and update the expiry date in ${escapeHtml(branding.appName)}.</p>`;
  const body = `${banner}<table style="border-collapse:collapse;font-size:14px">${table}</table>${instructions}
<p style="margin:24px 0 0"><a href="${link}" style="background:${branding.primaryColor};color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;display:inline-block">Open in ${escapeHtml(branding.appName)}</a></p>`;
  const html = emailLayout({
    appName: branding.appName,
    color: branding.primaryColor,
    title: item.name,
    body,
    footer: `You receive this because you are the owner or a listed contact for this item in ${escapeHtml(branding.appName)}.`,
  });
  const text = [
    subject,
    "",
    ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    item.renewal_instructions ? `\nRenewal instructions:\n${item.renewal_instructions}` : "",
    "",
    link,
  ].join("\n");
  return { subject, html, text };
}

export async function sendItemNotification(item: Item, threshold: number, manual = false): Promise<{ recipients: string[] }> {
  const to = await recipientsFor(item);
  if (to.length === 0) throw new Error("No recipients: set an owner with an email address or add notification emails");
  const mail = await renderEmail(item);
  try {
    await sendMail({ to, ...mail });
    await query(
      "INSERT INTO notification_log (item_id, threshold, expires_at, recipients, success, manual) VALUES ($1,$2,$3,$4,true,$5)",
      [item.id, threshold, item.expires_at, to, manual],
    );
    return { recipients: to };
  } catch (err) {
    await query(
      "INSERT INTO notification_log (item_id, threshold, expires_at, recipients, success, error, manual) VALUES ($1,$2,$3,$4,false,$5,$6)",
      [item.id, threshold, item.expires_at, to, (err as Error).message, manual],
    );
    throw err;
  }
}

export interface RunResult {
  checked: number;
  sent: number;
  failed: number;
  skipped: string | null;
}

/** Sends any reminders that are due. Safe to run repeatedly: each slot is sent once per expiry date. */
export async function runNotifications(opts: { force?: boolean } = {}): Promise<RunResult> {
  const [n, smtp] = await Promise.all([getSettings("notifications"), getSettings("smtp")]);
  if (!n.enabled) return { checked: 0, sent: 0, failed: 0, skipped: "Notifications are disabled" };
  if (!smtp.enabled) return { checked: 0, sent: 0, failed: 0, skipped: "SMTP is disabled" };
  if (!opts.force && new Date().getHours() < n.sendHour) {
    return { checked: 0, sent: 0, failed: 0, skipped: `Waiting until ${n.sendHour}:00` };
  }

  const items = (await listItems()).filter((i) => i.status === "active" && i.expires_at);
  const result: RunResult = { checked: items.length, sent: 0, failed: 0, skipped: null };
  for (const item of items) {
    const d = daysLeft(item.expires_at)!;
    const thresholds = item.reminder_days ?? n.reminderDays;
    const slot = dueThreshold(d, thresholds, n.overdueRepeatDays);
    if (slot === null) continue;
    const already = await queryOne(
      "SELECT 1 FROM notification_log WHERE item_id = $1 AND threshold = $2 AND expires_at = $3 AND success AND NOT manual",
      [item.id, slot, item.expires_at],
    );
    if (already) continue;
    // Don't hammer a broken SMTP server: at most one failed attempt per slot per 6 hours.
    const recentFail = await queryOne(
      "SELECT 1 FROM notification_log WHERE item_id = $1 AND threshold = $2 AND expires_at = $3 AND NOT success AND sent_at > now() - interval '6 hours'",
      [item.id, slot, item.expires_at],
    );
    if (recentFail && !opts.force) continue;
    try {
      await sendItemNotification(item, slot);
      result.sent++;
    } catch (err) {
      result.failed++;
      console.error(`[notify] ${item.name}: ${(err as Error).message}`);
    }
  }
  await saveSettings("notifications", { lastRunAt: new Date().toISOString() });
  return result;
}

/** Re-reads certificate expiry from service URLs for items with auto-check enabled. */
export async function refreshCertificates(): Promise<{ checked: number; updated: number }> {
  const rows = await query<{ id: string }>(
    `SELECT id FROM items WHERE status = 'active' AND auto_check_url AND service_url IS NOT NULL
       AND (last_checked_at IS NULL OR last_checked_at < now() - interval '12 hours')`,
  );
  let updated = 0;
  for (const { id } of rows) {
    const item = await getItem(id);
    if (!item?.service_url) continue;
    try {
      const info = await inspectCertificate(item.service_url);
      const changed = !item.expires_at || new Date(item.expires_at).getTime() !== new Date(info.validTo).getTime();
      await query(
        `UPDATE items SET expires_at = $2, issued_at = $3, cert_common_name = coalesce($4, cert_common_name),
                cert_sans = $5, cert_issuer = $6, cert_serial = $7, cert_fingerprint = $8,
                last_checked_at = now(), last_check_error = NULL ${changed ? ", updated_at = now()" : ""}
          WHERE id = $1`,
        [id, info.validTo, info.validFrom, info.commonName, info.sans, info.issuer, info.serial, info.fingerprint],
      );
      if (changed) {
        updated++;
        await audit(null, "item.auto_update", "item", id, { expires_at: { from: item.expires_at, to: info.validTo } });
      }
    } catch (err) {
      await query("UPDATE items SET last_checked_at = now(), last_check_error = $2 WHERE id = $1", [id, (err as Error).message]);
    }
  }
  return { checked: rows.length, updated };
}
