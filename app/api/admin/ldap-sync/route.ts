import { ApiError, withAuth, json } from "@/lib/server/api";
import { syncLdapUsers } from "@/lib/server/ldap";

export const POST = withAuth("admin", async () => {
  try {
    return json(await syncLdapUsers());
  } catch (err) {
    throw new ApiError(400, `LDAP sync failed: ${(err as Error).message}`);
  }
});
