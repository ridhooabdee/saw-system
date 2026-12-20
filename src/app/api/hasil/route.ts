import { getDb } from "@/db/client";
import { bacaHasil } from "@/db/queries";
import { galat } from "@/lib/api";

export const runtime = "nodejs";

export async function GET() {
  try {
    const hasil = await bacaHasil(getDb());
    return Response.json({ hasil });
  } catch (error) {
    console.error("GET /api/hasil gagal:", error);
    return galat("SERVER", "Gagal memuat riwayat perhitungan.", 500);
  }
}
