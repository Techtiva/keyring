import { z } from "zod";
import { ApiError, withAuth, json, readJson } from "@/lib/server/api";
import { getSettings } from "@/lib/server/settings";
import { SETTINGS_SCHEMAS } from "@/lib/server/settings-schema";
import { testLdap } from "@/lib/server/ldap";
import { SECRET_MASK, type LdapSettings } from "@/lib/shared/types";

export const POST = withAuth("admin", async (req) => {
  const { settings } = z.object({ settings: z.record(z.string(), z.unknown()) }).parse(await readJson(req));
  const form = SETTINGS_SCHEMAS.ldap.parse(settings) as unknown as LdapSettings;
  const saved = await getSettings("ldap");
  try {
    const message = await testLdap({ ...form, bindPassword: form.bindPassword === SECRET_MASK ? saved.bindPassword : form.bindPassword });
    return json({ message });
  } catch (err) {
    throw new ApiError(400, `LDAP test failed: ${(err as Error).message}`);
  }
});
