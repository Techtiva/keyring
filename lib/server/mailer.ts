import nodemailer from "nodemailer";
import { getSettings } from "./settings";
import type { SmtpSettings } from "@/lib/shared/types";

export function transportFor(s: SmtpSettings) {
  return nodemailer.createTransport({
    host: s.host,
    port: Number(s.port) || 587,
    secure: s.secure,
    auth: s.user ? { user: s.user, pass: s.password } : undefined,
    tls: { rejectUnauthorized: s.rejectUnauthorized },
    connectionTimeout: 15_000,
  });
}

export async function sendMail(opts: { to: string[]; subject: string; html: string; text: string }, override?: SmtpSettings) {
  const s = override ?? (await getSettings("smtp"));
  if (!override && !s.enabled) throw new Error("Email (SMTP) is disabled in settings");
  if (!s.host) throw new Error("SMTP host is not configured");
  if (opts.to.length === 0) throw new Error("No recipients");
  await transportFor(s).sendMail({ from: s.from, to: opts.to.join(", "), subject: opts.subject, html: opts.html, text: opts.text });
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Wraps content in a simple branded email layout. */
export function emailLayout(opts: { appName: string; color: string; title: string; body: string; footer?: string }): string {
  const color = /^#[0-9a-f]{3,8}$/i.test(opts.color) ? opts.color : "#0E7C86";
  return `<!doctype html><html><body style="margin:0;background:#f3f5f6;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1d2a2e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8ea">
<tr><td style="background:${color};padding:18px 24px;color:#fff;font-size:18px;font-weight:600">🔑 ${escapeHtml(opts.appName)}</td></tr>
<tr><td style="padding:24px"><h2 style="margin:0 0 16px;font-size:20px">${escapeHtml(opts.title)}</h2>${opts.body}</td></tr>
<tr><td style="padding:14px 24px;background:#f8fafa;color:#6b7b80;font-size:12px">${opts.footer ?? `Sent by ${escapeHtml(opts.appName)}`}</td></tr>
</table></td></tr></table></body></html>`;
}
