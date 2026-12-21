import { getDb } from "@/db/client";
import { kosongkanDataTerversi } from "@/db/queries";
import { aksesTulis } from "@/lib/akses";
import { galat } from "@/lib/api";
import { bacaVersiDariHeader } from "@/lib/versiState";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const akses = await aksesTulis(req);
  if (!akses.ok) return akses.response;

  const versiHeader = bacaVersiDariHeader(req);
  if (!versiHeader.valid) {
    return galat("VALIDASI", "Header versi state tidak valid.", 400);
  }

  try {
    const hasil = await kosongkanDataTerversi(
      akses.projectId,
      versiHeader.versi,
      getDb(),
    );
    if (hasil.konflik) {
      return Response.json(
        {
          error: {
            kode: "KONFLIK",
            pesan:
              "Data telah diubah di tab atau perangkat lain. Muat ulang halaman.",
          },
          versi: hasil.versi,
        },
        { status: 409 },
      );
    }
    return Response.json({ ok: true, versi: hasil.versi });
  } catch (error) {
    console.error("POST /api/data/kosongkan gagal:", error);
    return galat("SERVER", "Gagal mengosongkan data.", 500);
  }
}
