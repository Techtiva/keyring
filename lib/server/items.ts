import { z } from "zod";
import { query, queryOne } from "./db";
import { ITEM_TYPES, type Item } from "@/lib/shared/types";

const SELECT = `
  SELECT i.*,
         coalesce(o.display_name, o.username) AS owner_name, o.email AS owner_email,
         coalesce(cb.display_name, cb.username) AS created_by_name,
         coalesce(ub.display_name, ub.username) AS updated_by_name
    FROM items i
    LEFT JOIN users o  ON o.id = i.owner_id
    LEFT JOIN users cb ON cb.id = i.created_by
    LEFT JOIN users ub ON ub.id = i.updated_by`;

const optText = z
  .string()
  .trim()
  .max(10_000)
  .nullish()
  .transform((v) => (v ? v : null));
const optUrl = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\//i.test(v), "Must start with http:// or https://");
const optDate = z
  .string()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || !Number.isNaN(new Date(v).getTime()), "Invalid date");
const stringList = z
  .array(z.string().trim().min(1).max(500))
  .max(100)
  .default([])
  .transform((a) => Array.from(new Set(a)));

export const itemInput = z.object({
  type: z.enum(ITEM_TYPES),
  name: z.string().trim().min(1, "Name is required").max(300),
  system: optText,
  environment: optText,
  description: optText,
  owner_id: z.string().uuid().nullish().transform((v) => v ?? null),
  responsible_team: optText,
  notify_owner: z.boolean().default(true),
  notify_emails: z.array(z.email("Invalid email address")).max(50).default([]),
  reminder_days: z
    .array(z.number().int().min(0).max(3650))
    .max(20)
    .nullish()
    .transform((v) => (v && v.length ? Array.from(new Set(v)).sort((a, b) => b - a) : null)),
  expires_at: optDate,
  issued_at: optDate,
  vendor: optText,
  key_identifier: optText,
  storage_location: optText,
  service_url: optUrl,
  docs_url: optUrl,
  renewal_instructions: optText,
  cert_common_name: optText,
  cert_sans: stringList,
  cert_issuer: optText,
  cert_serial: optText,
  cert_fingerprint: optText,
  auto_check_url: z.boolean().default(false),
  tags: stringList,
  status: z.enum(["active", "retired"]).default("active"),
});
export type ItemInput = z.infer<typeof itemInput>;

const FIELDS = Object.keys(itemInput.shape) as (keyof ItemInput)[];

export async function listItems(): Promise<Item[]> {
  return query<Item>(`${SELECT} ORDER BY i.status, i.expires_at NULLS LAST, lower(i.name)`);
}

export async function getItem(id: string): Promise<Item | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return queryOne<Item>(`${SELECT} WHERE i.id = $1`, [id]);
}

export async function createItem(input: ItemInput, userId: string): Promise<Item> {
  const cols = [...FIELDS, "created_by", "updated_by"];
  const values = [...FIELDS.map((f) => input[f]), userId, userId];
  const row = await queryOne<{ id: string }>(
    `INSERT INTO items (${cols.join(",")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(",")}) RETURNING id`,
    values,
  );
  return (await getItem(row!.id))!;
}

export async function updateItem(id: string, input: ItemInput, userId: string): Promise<Item | null> {
  const sets = FIELDS.map((f, i) => `${f} = $${i + 2}`);
  const row = await queryOne<{ id: string }>(
    `UPDATE items SET ${sets.join(", ")}, updated_by = $${FIELDS.length + 2}, updated_at = now() WHERE id = $1 RETURNING id`,
    [id, ...FIELDS.map((f) => input[f]), userId],
  );
  return row ? getItem(row.id) : null;
}

export async function deleteItem(id: string): Promise<boolean> {
  const rows = await query("DELETE FROM items WHERE id = $1 RETURNING id", [id]);
  return rows.length > 0;
}

/** Field-level diff for the audit log. */
export function diffItems(before: Item, after: Item): Record<string, { from: unknown; to: unknown }> {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const f of FIELDS) {
    const a = JSON.stringify(before[f as keyof Item] ?? null);
    const b = JSON.stringify(after[f as keyof Item] ?? null);
    if (a !== b) out[f] = { from: before[f as keyof Item], to: after[f as keyof Item] };
  }
  return out;
}
