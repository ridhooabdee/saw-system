import { toNextJsHandler } from "better-auth/next-js";
import { getAuth, pastikanAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function tanganiAuth(req: Request): Promise<Response> {
  // Bootstrap admin hanya dipicu oleh percobaan sign-in. Dengan begitu
  // pendaftaran biasa yang memakai email admin tetap bisa berjalan dan
  // tidak pernah ditimpa oleh konfigurasi environment.
  if (new URL(req.url).pathname.startsWith("/api/auth/sign-in/")) {
    await pastikanAdmin();
  }
  return getAuth().handler(req);
}

const handler = toNextJsHandler(tanganiAuth);

export const GET = handler.GET;
export const POST = handler.POST;
export const PATCH = handler.PATCH;
export const PUT = handler.PUT;
export const DELETE = handler.DELETE;
