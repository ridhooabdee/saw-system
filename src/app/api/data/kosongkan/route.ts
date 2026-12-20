import { getDb } from "@/db/client";
import { kosongkanData } from "@/db/queries";
import { galat } from "@/lib/api";

export const runtime = "nodejs";

export async function POST() {
  try {
    await kosongkanData(getDb());
    return Response.json({ ok: true });
  } catch (error) {
    console.error("POST /api/data/kosongkan gagal:", error);
    return galat("SERVER", "Gagal mengosongkan data.", 500);
  }
}
