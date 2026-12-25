import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { getCurrentUser, hasRole } from "./auth";
import type { Role, SessionUser } from "@/lib/shared/types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, init?: number | ResponseInit) {
  return NextResponse.json(data, typeof init === "number" ? { status: init } : init);
}

/** Reject cross-site state-changing requests (defence in depth on top of SameSite cookies). */
function checkOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  if (!origin) return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    if (new URL(origin).host !== host) throw new ApiError(403, "Cross-origin request rejected");
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(403, "Bad origin");
  }
}

type Handler<C> = (req: NextRequest, user: SessionUser, ctx: C) => Promise<Response>;

/** Wrap a route handler: auth + role check + uniform JSON errors. */
export function withAuth<C = unknown>(min: Role, handler: Handler<C>) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      checkOrigin(req);
      const user = await getCurrentUser();
      if (!user) throw new ApiError(401, "Not signed in");
      if (!hasRole(user, min)) throw new ApiError(403, "You don't have permission to do that");
      return await handler(req, user, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ApiError) return json({ error: err.message }, err.status);
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const path = first?.path.join(".");
    return json({ error: `${path ? path + ": " : ""}${first?.message ?? "Invalid input"}`, issues: err.issues }, 400);
  }
  console.error("[api]", err);
  return json({ error: "Internal server error" }, 500);
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "Invalid JSON body");
  }
}
