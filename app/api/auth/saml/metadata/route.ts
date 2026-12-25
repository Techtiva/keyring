import { samlMetadata } from "@/lib/server/saml";

export async function GET() {
  return new Response(await samlMetadata(), { headers: { "content-type": "application/xml" } });
}
