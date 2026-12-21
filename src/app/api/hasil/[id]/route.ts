import { getDb } from "@/db/client";
import { bacaHasilById } from "@/db/queries";
import { aksesBaca } from "@/lib/akses";
import { galat } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const akses = await aksesBaca(req);
  if (!akses.ok) return akses.response;

  const { id } = await params;
  try {
    const hasil = await bacaHasilById(akses.projectId, id, getDb());
    if (!hasil) {
      return galat("TIDAK_DITEMUKAN", "Riwayat perhitungan tidak ditemukan.", 404);
    }
    return Response.json(hasil);
  } catch (error) {
    console.error("GET /api/hasil/[id] gagal:", error);
    return galat("SERVER", "Gagal memuat riwayat perhitungan.", 500);
  }
}
