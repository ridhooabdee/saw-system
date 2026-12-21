import { getDb } from "@/db/client";
import { hapusAlternatif, ubahAlternatif } from "@/db/queries";
import { aksesTulis } from "@/lib/akses";
import { bacaJson, galat } from "@/lib/api";
import { skemaAlternatifUbah } from "@/lib/validasi";

export const runtime = "nodejs";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const akses = await aksesTulis(req);
  if (!akses.ok) return akses.response;

  const { id } = await params;
  const body = await bacaJson(req);
  if (!body.ok) return body.response;

  const parsed = skemaAlternatifUbah.safeParse(body.data);
  if (!parsed.success) {
    return galat("VALIDASI", "Data tidak valid.", 400, parsed.error.issues);
  }

  try {
    const alternatif = await ubahAlternatif(
      akses.projectId,
      id,
      parsed.data,
      getDb(),
    );
    if (!alternatif) {
      return galat("TIDAK_DITEMUKAN", "Alternatif tidak ditemukan.", 404);
    }
    return Response.json({ alternatif });
  } catch (error) {
    console.error("PATCH /api/alternatif/[id] gagal:", error);
    return galat("SERVER", "Gagal mengubah alternatif.", 500);
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const akses = await aksesTulis(req);
  if (!akses.ok) return akses.response;

  const { id } = await params;
  try {
    const ok = await hapusAlternatif(akses.projectId, id, getDb());
    if (!ok) {
      return galat("TIDAK_DITEMUKAN", "Alternatif tidak ditemukan.", 404);
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/alternatif/[id] gagal:", error);
    return galat("SERVER", "Gagal menghapus alternatif.", 500);
  }
}
