import { requireUser } from "@/lib/server/auth";
import { listItems } from "@/lib/server/items";
import { getSettings } from "@/lib/server/settings";
import Dashboard from "./Dashboard";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  const [items, n, smtp] = await Promise.all([listItems(), getSettings("notifications"), getSettings("smtp")]);
  return (
    <Dashboard
      items={items}
      warningDays={n.warningDays}
      userId={user.id}
      setupHint={user.role === "admin" && (!smtp.enabled || !smtp.host)}
    />
  );
}
