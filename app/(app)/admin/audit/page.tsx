import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import AuditLog, { type AuditRow } from "./AuditLog";

export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  await requireUser("admin");
  const rows = await query<AuditRow>(
    `SELECT a.id::text, a.at, a.username, a.action, a.entity, a.entity_id, a.details, i.name AS item_name
       FROM audit_log a LEFT JOIN items i ON a.entity = 'item' AND i.id::text = a.entity_id
      ORDER BY a.at DESC LIMIT 1000`,
  );
  return <AuditLog rows={rows} />;
}
