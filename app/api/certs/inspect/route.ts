import { z } from "zod";
import { ApiError, withAuth, json, readJson } from "@/lib/server/api";
import { inspectCertificate } from "@/lib/server/certs";

export const POST = withAuth("user", async (req) => {
  const { url } = z.object({ url: z.string().trim().min(1).max(2000) }).parse(await readJson(req));
  try {
    return json(await inspectCertificate(url));
  } catch (err) {
    throw new ApiError(400, `Could not read certificate: ${(err as Error).message}`);
  }
});
