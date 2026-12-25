import { getSettings } from "./settings";
import { refreshCertificates, runNotifications } from "./notifier";
import { syncLdapUsers } from "./ldap";

const g = globalThis as unknown as { __keyringScheduler?: NodeJS.Timeout };
const TICK_MS = 5 * 60_000;
let running = false;
let lastCertRun = 0;
let lastNotifyRun = 0;

async function tick() {
  if (running) return;
  running = true;
  try {
    const now = Date.now();

    // Certificates first, so reminders use fresh expiry dates.
    if (now - lastCertRun > 60 * 60_000) {
      lastCertRun = now;
      const r = await refreshCertificates();
      if (r.checked) console.log(`[scheduler] certificate check: ${r.checked} checked, ${r.updated} updated`);
    }

    if (now - lastNotifyRun > 15 * 60_000) {
      lastNotifyRun = now;
      const r = await runNotifications();
      if (r.sent || r.failed) console.log(`[scheduler] notifications: ${r.sent} sent, ${r.failed} failed`);
    }

    const ldap = await getSettings("ldap");
    if (ldap.syncEnabled) {
      const last = ldap.lastSyncAt ? new Date(ldap.lastSyncAt).getTime() : 0;
      if (now - last >= Math.max(5, ldap.syncIntervalMinutes) * 60_000) {
        try {
          const r = await syncLdapUsers();
          console.log(`[scheduler] LDAP sync: ${JSON.stringify(r)}`);
        } catch (err) {
          console.error("[scheduler] LDAP sync failed:", (err as Error).message);
          const { saveSettings } = await import("./settings");
          await saveSettings("ldap", { lastSyncAt: new Date().toISOString(), lastSyncResult: `failed: ${(err as Error).message}` });
        }
      }
    }
  } catch (err) {
    console.error("[scheduler] tick failed:", err);
  } finally {
    running = false;
  }
}

export function startScheduler() {
  if (process.env.KEYRING_SCHEDULER === "false") return;
  if (g.__keyringScheduler) clearInterval(g.__keyringScheduler);
  g.__keyringScheduler = setInterval(tick, TICK_MS);
  g.__keyringScheduler.unref?.();
  setTimeout(tick, 20_000).unref?.();
  console.log("[scheduler] started");
}
