import { withAuth, json, readJson } from "@/lib/server/api";
import { createItem, itemInput, listItems } from "@/lib/server/items";
import { audit } from "@/lib/server/audit";

export const GET = withAuth("user", async () => json(await listItems()));

export const POST = withAuth("user", async (req, user) => {
  const input = itemInput.parse(await readJson(req));
  const item = await createItem(input, user.id);
  await audit(user, "item.create", "item", item.id, { name: item.name, type: item.type });
  return json(item, 201);
});
