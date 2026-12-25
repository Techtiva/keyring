import { withAuth, json } from "@/lib/server/api";
import { runNotifications } from "@/lib/server/notifier";
import { audit } from "@/lib/server/audit";

export const POST = withAuth("admin", async (_req, user) => {
  const r = await runNotifications({ force: true });
  await audit(user, "notifications.run", "settings", "notifications", { ...r });
  return json(r);
});
