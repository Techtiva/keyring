import { ApiError, withAuth, json } from "@/lib/server/api";
import { getItem } from "@/lib/server/items";
import { sendItemNotification } from "@/lib/server/notifier";
import { audit } from "@/lib/server/audit";
import { daysLeft } from "@/lib/shared/expiry";

export const POST = withAuth<RouteContext<"/api/items/[id]/notify">>("user", async (_req, user, ctx) => {
  const { id } = await ctx.params;
  const item = await getItem(id);
  if (!item) throw new ApiError(404, "Item not found");
  if (!item.expires_at) throw new ApiError(400, "This item has no expiry date");
  try {
    const r = await sendItemNotification(item, daysLeft(item.expires_at) ?? 0, true);
    await audit(user, "item.notify", "item", id, { recipients: r.recipients });
    return json(r);
  } catch (err) {
    throw new ApiError(400, (err as Error).message);
  }
});
