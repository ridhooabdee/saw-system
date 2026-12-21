import { getDb } from "@/db/client";
import { bacaState, gantiNilaiAlternatif } from "@/db/queries";
import { aksesTulis } from "@/lib/akses";
import { bacaJson, galat } from "@/lib/api";
import { skemaNilaiMasuk } from "@/lib/validasi";

export const runtime = "nodejs";

export async function PUT(req: Request) {
  const akses = await aksesTulis(req);
  if (!akses.ok) return akses.response;

  const body = await bacaJson(req);
  if (!body.ok) return body.response;

  const parsed = skemaNilaiMasuk.safeParse(body.data);
  if (!parsed.success) {
    return galat("VALIDASI", "Data tidak valid.", 400, parsed.error.issues);
  }

  try {
    const db = getDb();
    const state = await bacaState(akses.projectId, db);
    const alternatif = state.alternatif.find(
      (a) => a.id === parsed.data.alternatifId,
    );
    if (!alternatif) {
      return galat("TIDAK_DITEMUKAN", "Alternatif tidak ditemukan.", 404);
    }

    const idKriteria = new Set(state.kriteria.map((k) => k.id));
    const kurang = [...idKriteria].filter(
      (id) => !(id in parsed.data.nilai),
    );
    const asing = Object.keys(parsed.data.nilai).filter(
      (key) => !idKriteria.has(key),
    );
    if (kurang.length > 0 || asing.length > 0) {
      return galat("VALIDASI", "Data tidak valid.", 400, [
        ...kurang.map((id) => ({
          path: ["nilai", id],
          message: `Nilai untuk kriteria ${id} belum diisi.`,
        })),
        ...asing.map((key) => ({
          path: ["nilai", key],
          message: `Kriteria ${key} tidak dikenal.`,
        })),
      ]);
    }

    await gantiNilaiAlternatif(
      akses.projectId,
      alternatif.id,
      parsed.data.nilai,
      db,
    );
    return Response.json({ ok: true });
  } catch (error) {
    console.error("PUT /api/nilai gagal:", error);
    return galat("SERVER", "Gagal menyimpan nilai.", 500);
  }
}
