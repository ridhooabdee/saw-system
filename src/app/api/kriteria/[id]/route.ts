import { getDb } from "@/db/client";
import { hapusKriteria, ubahKriteria } from "@/db/queries";
import { aksesTulis } from "@/lib/akses";
import { bacaJson, galat } from "@/lib/api";
import { skemaKriteriaUbah } from "@/lib/validasi";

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

  const parsed = skemaKriteriaUbah.safeParse(body.data);
  if (!parsed.success) {
    return galat("VALIDASI", "Data tidak valid.", 400, parsed.error.issues);
  }

  try {
    const kriteria = await ubahKriteria(
      akses.projectId,
      id,
      parsed.data,
      getDb(),
    );
    if (!kriteria) {
      return galat("TIDAK_DITEMUKAN", "Kriteria tidak ditemukan.", 404);
    }
    return Response.json({ kriteria });
  } catch (error) {
    console.error("PATCH /api/kriteria/[id] gagal:", error);
    return galat("SERVER", "Gagal mengubah kriteria.", 500);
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
    const ok = await hapusKriteria(akses.projectId, id, getDb());
    if (!ok) {
      return galat("TIDAK_DITEMUKAN", "Kriteria tidak ditemukan.", 404);
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/kriteria/[id] gagal:", error);
    return galat("SERVER", "Gagal menghapus kriteria.", 500);
  }
}
