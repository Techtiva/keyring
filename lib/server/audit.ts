import { query } from "./db";
import type { SessionUser } from "@/lib/shared/types";

export async function audit(
  user: Pick<SessionUser, "id" | "username"> | null,
  action: string,
  entity?: string,
  entityId?: string | null,
  details?: Record<string, unknown>,
): Promise<void> {
  try {
    await query(
      "INSERT INTO audit_log (user_id, username, action, entity, entity_id, details) VALUES ($1,$2,$3,$4,$5,$6)",
      [user?.id ?? null, user?.username ?? "system", action, entity ?? null, entityId ?? null, details ? JSON.stringify(details) : null],
    );
  } catch (err) {
    console.error("[audit] failed to write", err);
  }
}
