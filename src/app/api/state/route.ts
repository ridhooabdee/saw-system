import { getDb } from "@/db/client";
import { simpanStateTerversi } from "@/db/queries";
import { aksesTulis } from "@/lib/akses";
import { auditData } from "@/lib/audit";
import { hitungSAW } from "@/lib/saw";
import { skemaState } from "@/lib/validasi";
import { bacaVersiDariHeader } from "@/lib/versiState";

export const runtime = "nodejs";

export async function PUT(req: Request) {
  const akses = await aksesTulis(req);
  if (!akses.ok) return akses.response;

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

  const versiHeader = bacaVersiDariHeader(req);
  if (!versiHeader.valid) {
    return Response.json(
      {
        error: {
          kode: "VALIDASI",
          pesan: "Header versi state tidak valid.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const db = getDb();
    const state = parsed.data;
    const hasil = hitungSAW(state.kriteria, state.alternatif);
    const audit = auditData(state.kriteria, state.alternatif, hasil.totalBobot);
    const tersimpan = await simpanStateTerversi(
      akses.projectId,
      state,
      hasil,
      audit,
      versiHeader.versi,
      db,
    );
    if (tersimpan.konflik) {
      return Response.json(
        {
          error: {
            kode: "KONFLIK",
            pesan:
              "Data telah diubah di tab atau perangkat lain. Muat ulang halaman.",
          },
          versi: tersimpan.versi,
        },
        { status: 409 },
      );
    }
    return Response.json({
      hasil,
      audit,
      perhitunganId: tersimpan.perhitunganId,
      versi: tersimpan.versi,
    });
  } catch (error) {
    console.error("PUT /api/state gagal:", error);
    return Response.json(
      { error: { kode: "SERVER", pesan: "Gagal menyimpan data." } },
      { status: 500 },
    );
  }
}
