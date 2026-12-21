import { getDb } from "@/db/client";
import {
  buatProyek,
  daftarProyek,
  pastikanProyekAktif,
  pilihProyek,
} from "@/db/queries";
import { wajibSesi } from "@/lib/akses";
import { bacaJson, galat } from "@/lib/api";
import { skemaProyek } from "@/lib/validasi";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const sesi = await wajibSesi(req);
  if (!sesi.ok) return sesi.response;

  try {
    const db = getDb();
    const aktif = await pastikanProyekAktif(sesi.userId, db);
    const proyek = await daftarProyek(sesi.userId, db);
    return Response.json({ proyek, aktifId: aktif.id });
  } catch (error) {
    console.error("GET /api/proyek gagal:", error);
    return galat("SERVER", "Gagal memuat proyek.", 500);
  }
}

export async function POST(req: Request) {
  const sesi = await wajibSesi(req);
  if (!sesi.ok) return sesi.response;

  const body = await bacaJson(req);
  if (!body.ok) return body.response;

  const parsed = skemaProyek.safeParse(body.data);
  if (!parsed.success) {
    return galat("VALIDASI", "Data tidak valid.", 400, parsed.error.issues);
  }

  try {
    const db = getDb();
    const proyek = await buatProyek(sesi.userId, parsed.data.nama, db);
    await pilihProyek(sesi.userId, proyek.id, db);
    return Response.json({ proyek, aktifId: proyek.id }, { status: 201 });
  } catch (error) {
    console.error("POST /api/proyek gagal:", error);
    return galat("SERVER", "Gagal membuat proyek.", 500);
  }
}
