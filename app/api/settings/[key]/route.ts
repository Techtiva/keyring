import { ApiError, withAuth, json, readJson } from "@/lib/server/api";
import { getSettingsForClient, saveSettings } from "@/lib/server/settings";
import { SETTINGS_SCHEMAS } from "@/lib/server/settings-schema";
import { audit } from "@/lib/server/audit";
import { SECRET_FIELDS, SETTINGS_KEYS, type SettingsKey } from "@/lib/shared/types";

type Ctx = RouteContext<"/api/settings/[key]">;

async function keyOf(ctx: Ctx): Promise<SettingsKey> {
  const { key } = await ctx.params;
  if (!SETTINGS_KEYS.includes(key as SettingsKey)) throw new ApiError(404, "Unknown settings section");
  return key as SettingsKey;
}

export const GET = withAuth<Ctx>("admin", async (_req, _user, ctx) => json(await getSettingsForClient(await keyOf(ctx))));

export const PUT = withAuth<Ctx>("admin", async (req, user, ctx) => {
  const key = await keyOf(ctx);
  const patch = SETTINGS_SCHEMAS[key].parse(await readJson(req));
  if (key === "notifications" && Array.isArray(patch.reminderDays)) {
    patch.reminderDays = Array.from(new Set(patch.reminderDays as number[])).sort((a, b) => b - a);
  }
  await saveSettings(key, patch as never);
  const secrets = SECRET_FIELDS[key] ?? [];
  await audit(user, "settings.update", "settings", key, { fields: Object.keys(patch).filter((k) => !secrets.includes(k) || patch[k] !== "__keyring_secret_set__") });
  return json(await getSettingsForClient(key));
});
