import { bacaProyekMilik, pastikanProyekAktif } from "@/db/queries";
import { getAuth } from "./auth";
import { galat } from "./api";
import { HEADER_PROYEK } from "./versiState";

export type HasilSesi =
  | { ok: true; userId: string }
  | { ok: false; response: Response };

export type HasilAkses =
  | { ok: true; userId: string; projectId: string }
  | { ok: false; response: Response };

export async function wajibSesi(req: Request): Promise<HasilSesi> {
  const sesi = await getAuth().api.getSession({ headers: req.headers });
  if (!sesi) {
    return {
      ok: false,
      response: galat(
        "TIDAK_TERAUTENTIKASI",
        "Sesi tidak valid. Silakan masuk kembali.",
        401,
      ),
    };
  }
  return { ok: true, userId: sesi.user.id };
}

/**
 * Akses tulis selalu wajib menyebut proyek secara eksplisit lewat header agar
 * tab lama tidak bisa menulis ke proyek lain setelah pengguna berpindah proyek.
 */
export async function aksesTulis(req: Request): Promise<HasilAkses> {
  const sesi = await wajibSesi(req);
  if (!sesi.ok) return sesi;

  const projectId = req.headers.get(HEADER_PROYEK)?.trim();
  if (!projectId) {
    return {
      ok: false,
      response: galat(
        "PROYEK_WAJIB",
        "Header x-project-id wajib diisi.",
        400,
      ),
    };
  }

  const proyek = await bacaProyekMilik(sesi.userId, projectId);
  if (!proyek) {
    return {
      ok: false,
      response: galat("TIDAK_DITEMUKAN", "Proyek tidak ditemukan.", 404),
    };
  }

  return { ok: true, userId: sesi.userId, projectId };
}

export async function aksesBaca(req: Request): Promise<HasilAkses> {
  const sesi = await wajibSesi(req);
  if (!sesi.ok) return sesi;

  const diminta = req.headers.get(HEADER_PROYEK)?.trim();
  if (!diminta) {
    const aktif = await pastikanProyekAktif(sesi.userId);
    return { ok: true, userId: sesi.userId, projectId: aktif.id };
  }

  const proyek = await bacaProyekMilik(sesi.userId, diminta);
  if (!proyek) {
    return {
      ok: false,
      response: galat("TIDAK_DITEMUKAN", "Proyek tidak ditemukan.", 404),
    };
  }

  return { ok: true, userId: sesi.userId, projectId: diminta };
}
