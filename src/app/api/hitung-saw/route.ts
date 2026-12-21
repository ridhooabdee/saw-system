import { getDb } from "@/db/client";
import { bacaState, pangkasRiwayat, simpanPerhitungan } from "@/db/queries";
import { aksesTulis } from "@/lib/akses";
import { auditData } from "@/lib/audit";
import { galat } from "@/lib/api";
import { hitungSAW } from "@/lib/saw";
import { skemaHitungSAW } from "@/lib/validasi";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const akses = await aksesTulis(req);
  if (!akses.ok) return akses.response;

  let simpan = true;

  const teks = await req.text();
  if (teks.trim() !== "") {
    let data: unknown;
    try {
      data = JSON.parse(teks);
    } catch {
      return galat("FORMAT", "Body harus berupa JSON.", 400);
    }
    const parsed = skemaHitungSAW.safeParse(data);
    if (!parsed.success) {
      return galat("VALIDASI", "Data tidak valid.", 400, parsed.error.issues);
    }
    if (parsed.data.simpan !== undefined) simpan = parsed.data.simpan;
  }

  try {
    const db = getDb();
    const state = await bacaState(akses.projectId, db);
    const hasil = hitungSAW(state.kriteria, state.alternatif);
    const audit = auditData(
      state.kriteria,
      state.alternatif,
      hasil.totalBobot,
    );
    let perhitunganId: string | null = null;
    if (simpan) {
      perhitunganId = await simpanPerhitungan(
        akses.projectId,
        hasil,
        audit,
        db,
      );
      await pangkasRiwayat(akses.projectId, 50, db);
    }
    return Response.json({ hasil, audit, perhitunganId });
  } catch (error) {
    console.error("POST /api/hitung-saw gagal:", error);
    return galat("SERVER", "Gagal menghitung SAW.", 500);
  }
}
