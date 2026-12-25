import { requireUser } from "@/lib/server/auth";
import { listItems } from "@/lib/server/items";
import { getSettings } from "@/lib/server/settings";
import ItemsTable from "./ItemsTable";

export const metadata = { title: "Keys & certificates" };

export default async function ItemsPage(props: PageProps<"/items">) {
  await requireUser();
  const [items, n, sp] = await Promise.all([listItems(), getSettings("notifications"), props.searchParams]);
  const status = typeof sp.status === "string" ? sp.status : "active";
  return <ItemsTable items={items} warningDays={n.warningDays} initialFilter={status} />;
}
