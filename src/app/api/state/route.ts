import { getDb } from "@/db/client";
import { pangkasRiwayat, simpanPerhitungan, tulisState } from "@/db/queries";
import { auditData } from "@/lib/audit";
import { hitungSAW } from "@/lib/saw";
import { skemaState } from "@/lib/validasi";

export const runtime = "nodejs";

export async function PUT(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(
      { error: { kode: "FORMAT", pesan: "Body harus berupa JSON." } },
      { status: 400 },
    );
  }

  const parsed = skemaState.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: {
          kode: "VALIDASI",
          pesan: "Data tidak valid.",
          detail: parsed.error.issues,
        },
      },
      { status: 400 },
    );
  }

  try {
    const db = getDb();
    const state = parsed.data;
    await tulisState(state, db);
    const hasil = hitungSAW(state.kriteria, state.alternatif);
    const audit = auditData(state.kriteria, state.alternatif, hasil.totalBobot);
    const perhitunganId = await simpanPerhitungan(hasil, audit, db);
    await pangkasRiwayat(50, db);
    return Response.json({ hasil, audit, perhitunganId });
  } catch (error) {
    console.error("PUT /api/state gagal:", error);
    return Response.json(
      { error: { kode: "SERVER", pesan: "Gagal menyimpan data." } },
      { status: 500 },
    );
  }
}
