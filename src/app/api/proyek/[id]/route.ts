import { getDb } from "@/db/client";
import { hapusProyek, ubahNamaProyek } from "@/db/queries";
import { wajibSesi } from "@/lib/akses";
import { bacaJson, galat } from "@/lib/api";
import { skemaProyek } from "@/lib/validasi";

export const runtime = "nodejs";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const sesi = await wajibSesi(req);
  if (!sesi.ok) return sesi.response;

  const { id } = await params;
  const body = await bacaJson(req);
  if (!body.ok) return body.response;

  const parsed = skemaProyek.safeParse(body.data);
  if (!parsed.success) {
    return galat("VALIDASI", "Data tidak valid.", 400, parsed.error.issues);
  }

  try {
    const proyek = await ubahNamaProyek(
      sesi.userId,
      id,
      parsed.data.nama,
      getDb(),
    );
    if (!proyek) {
      return galat("TIDAK_DITEMUKAN", "Proyek tidak ditemukan.", 404);
    }
    return Response.json({ proyek });
  } catch (error) {
    console.error("PATCH /api/proyek/[id] gagal:", error);
    return galat("SERVER", "Gagal mengubah proyek.", 500);
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const sesi = await wajibSesi(req);
  if (!sesi.ok) return sesi.response;

  const { id } = await params;
  try {
    const hasil = await hapusProyek(sesi.userId, id, getDb());
    if (!hasil.ok) {
      if (hasil.alasan === "TERAKHIR") {
        return galat(
          "TERAKHIR",
          "Proyek terakhir tidak dapat dihapus.",
          409,
        );
      }
      return galat("TIDAK_DITEMUKAN", "Proyek tidak ditemukan.", 404);
    }
    return Response.json({ ok: true, proyekAktif: hasil.proyekAktif });
  } catch (error) {
    console.error("DELETE /api/proyek/[id] gagal:", error);
    return galat("SERVER", "Gagal menghapus proyek.", 500);
  }
}
