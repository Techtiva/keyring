import { notFound } from "next/navigation";
import { requireUser } from "@/lib/server/auth";
import { getItem } from "@/lib/server/items";
import { query } from "@/lib/server/db";
import { getSettings } from "@/lib/server/settings";
import { recipientsFor } from "@/lib/server/notifier";
import ItemView, { type HistoryRow, type NotificationRow } from "./ItemView";

export default async function ItemPage(props: PageProps<"/items/[id]">) {
  const user = await requireUser();
  const { id } = await props.params;
  const item = await getItem(id);
  if (!item) notFound();
  const [n, notifications, history, recipients] = await Promise.all([
    getSettings("notifications"),
    query<NotificationRow>(
      "SELECT id::text, threshold, sent_at, recipients, success, error, manual FROM notification_log WHERE item_id = $1 ORDER BY sent_at DESC LIMIT 20",
      [id],
    ),
    query<HistoryRow>(
      "SELECT id::text, at, username, action, details FROM audit_log WHERE entity = 'item' AND entity_id = $1 ORDER BY at DESC LIMIT 30",
      [id],
    ),
    recipientsFor(item),
  ]);
  return (
    <ItemView
      item={item}
      warningDays={n.warningDays}
      reminderDays={item.reminder_days ?? n.reminderDays}
      recipients={recipients}
      notifications={JSON.parse(JSON.stringify(notifications))}
      history={JSON.parse(JSON.stringify(history))}
      isAdmin={user.role === "admin"}
    />
  );
}
