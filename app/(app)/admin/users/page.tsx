import { requireUser } from "@/lib/server/auth";
import { listUsers } from "@/lib/server/users";
import { getSettings } from "@/lib/server/settings";
import UsersAdmin from "./UsersAdmin";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const me = await requireUser("admin");
  const [users, ldap] = await Promise.all([listUsers(), getSettings("ldap")]);
  return <UsersAdmin users={users} meId={me.id} ldapSync={ldap.syncEnabled} lastSync={ldap.lastSyncAt ? `${new Date(ldap.lastSyncAt).toLocaleString("sv-SE")}: ${ldap.lastSyncResult ?? ""}` : null} />;
}
