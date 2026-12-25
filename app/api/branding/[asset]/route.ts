import type { NextRequest } from "next/server";
import { ApiError, withAuth, json, errorResponse } from "@/lib/server/api";
import { query, queryOne } from "@/lib/server/db";
import { saveSettings } from "@/lib/server/settings";
import { audit } from "@/lib/server/audit";
import { KEYRING_ICON_SVG } from "@/lib/shared/logo";

type Ctx = RouteContext<"/api/branding/[asset]">;
const ASSETS = ["logo", "favicon"] as const;
type Asset = (typeof ASSETS)[number];
const MAX_BYTES = 1024 * 1024;
const MIME = ["image/png", "image/jpeg", "image/svg+xml", "image/webp", "image/gif", "image/x-icon", "image/vnd.microsoft.icon"];

async function assetOf(ctx: Ctx): Promise<Asset> {
  const { asset } = await ctx.params;
  if (!ASSETS.includes(asset as Asset)) throw new ApiError(404, "Unknown asset");
  return asset as Asset;
}

const HEADERS = {
  "cache-control": "public, max-age=31536000, immutable",
  "x-content-type-options": "nosniff",
  // Uploaded SVGs must never run script.
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
};

// Public: the favicon is needed on the login page too.
export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const asset = await assetOf(ctx);
    const row = await queryOne<{ mime: string; data: Buffer }>("SELECT mime, data FROM assets WHERE name = $1", [asset]);
    if (row) return new Response(new Uint8Array(row.data), { headers: { ...HEADERS, "content-type": row.mime } });
    if (asset === "favicon") return new Response(KEYRING_ICON_SVG, { headers: { ...HEADERS, "cache-control": "public, max-age=3600", "content-type": "image/svg+xml" } });
    return new Response("Not found", { status: 404 });
  } catch (err) {
    return errorResponse(err);
  }
}

export const PUT = withAuth<Ctx>("admin", async (req, user, ctx) => {
  const asset = await assetOf(ctx);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "No file uploaded");
  if (file.size > MAX_BYTES) throw new ApiError(400, "File is too large (max 1 MB)");
  let mime = file.type;
  if (!mime && file.name.endsWith(".ico")) mime = "image/x-icon";
  if (!MIME.includes(mime)) throw new ApiError(400, "Use PNG, JPEG, SVG, WebP, GIF or ICO");
  const data = Buffer.from(await file.arrayBuffer());
  await query(
    `INSERT INTO assets (name, mime, data, updated_at) VALUES ($1,$2,$3,now())
     ON CONFLICT (name) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, updated_at = now()`,
    [asset, mime, data],
  );
  await saveSettings("branding", asset === "logo" ? { logoVersion: Date.now() } : { faviconVersion: Date.now() });
  await audit(user, "branding.upload", "settings", asset, { mime, bytes: data.length });
  return json({ ok: true });
});

export const DELETE = withAuth<Ctx>("admin", async (_req, user, ctx) => {
  const asset = await assetOf(ctx);
  await query("DELETE FROM assets WHERE name = $1", [asset]);
  await saveSettings("branding", asset === "logo" ? { logoVersion: 0 } : { faviconVersion: Date.now() });
  await audit(user, "branding.reset", "settings", asset);
  return json({ ok: true });
});
