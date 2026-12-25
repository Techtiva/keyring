import { ApiError, withAuth, json, readJson } from "@/lib/server/api";
import { deleteItem, diffItems, getItem, itemInput, updateItem } from "@/lib/server/items";
import { audit } from "@/lib/server/audit";

type Ctx = RouteContext<"/api/items/[id]">;

export const GET = withAuth<Ctx>("user", async (_req, _user, ctx) => {
  const item = await getItem((await ctx.params).id);
  if (!item) throw new ApiError(404, "Item not found");
  return json(item);
});

export const PUT = withAuth<Ctx>("user", async (req, user, ctx) => {
  const { id } = await ctx.params;
  const before = await getItem(id);
  if (!before) throw new ApiError(404, "Item not found");
  const input = itemInput.parse(await readJson(req));
  const after = await updateItem(id, input, user.id);
  if (!after) throw new ApiError(404, "Item not found");
  const changes = diffItems(before, after);
  if (Object.keys(changes).length) await audit(user, "item.update", "item", id, changes);
  return json(after);
});

export const DELETE = withAuth<Ctx>("user", async (_req, user, ctx) => {
  const { id } = await ctx.params;
  const item = await getItem(id);
  if (!item || !(await deleteItem(id))) throw new ApiError(404, "Item not found");
  await audit(user, "item.delete", "item", id, { name: item.name, type: item.type });
  return json({ ok: true });
});
