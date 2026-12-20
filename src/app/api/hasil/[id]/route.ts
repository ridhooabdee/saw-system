import { getDb } from "@/db/client";
import { bacaHasilById } from "@/db/queries";
import { galat } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const hasil = await bacaHasilById(id, getDb());
    if (!hasil) {
      return galat("TIDAK_DITEMUKAN", "Riwayat perhitungan tidak ditemukan.", 404);
    }
    return Response.json(hasil);
  } catch (error) {
    console.error("GET /api/hasil/[id] gagal:", error);
    return galat("SERVER", "Gagal memuat riwayat perhitungan.", 500);
  }
}
