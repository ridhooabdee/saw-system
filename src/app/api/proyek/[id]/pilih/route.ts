import { getDb } from "@/db/client";
import { pilihProyek } from "@/db/queries";
import { wajibSesi } from "@/lib/akses";
import { galat } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const sesi = await wajibSesi(req);
  if (!sesi.ok) return sesi.response;

  const { id } = await params;
  try {
    const proyek = await pilihProyek(sesi.userId, id, getDb());
    if (!proyek) {
      return galat("TIDAK_DITEMUKAN", "Proyek tidak ditemukan.", 404);
    }
    return Response.json({ proyek, aktifId: proyek.id });
  } catch (error) {
    console.error("POST /api/proyek/[id]/pilih gagal:", error);
    return galat("SERVER", "Gagal memilih proyek.", 500);
  }
}
