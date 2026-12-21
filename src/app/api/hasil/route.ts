import { getDb } from "@/db/client";
import { bacaHasil } from "@/db/queries";
import { aksesBaca } from "@/lib/akses";
import { galat } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const akses = await aksesBaca(req);
  if (!akses.ok) return akses.response;

  try {
    const hasil = await bacaHasil(akses.projectId, getDb());
    return Response.json({ hasil });
  } catch (error) {
    console.error("GET /api/hasil gagal:", error);
    return galat("SERVER", "Gagal memuat riwayat perhitungan.", 500);
  }
}
