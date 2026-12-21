import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buatProyek } from "@/db/queries";
import { aksesBaca, aksesTulis, wajibSesi } from "@/lib/akses";
import { daftarPenggunaUji, type SesiUji } from "./auth-helper";
import { buatDbUji, type DbUji } from "./db-helper";

const RAHASIA = "rahasia-uji-akses-proyek-yang-cukup-panjang-123456";

function reqAkses(opsi?: {
  method?: string;
  cookie?: string;
  projectId?: string;
}): Request {
  const headers = new Headers();
  if (opsi?.cookie) headers.set("cookie", opsi.cookie);
  if (opsi?.projectId !== undefined) {
    headers.set("x-project-id", opsi.projectId);
  }
  return new Request("http://localhost/api/kriteria", {
    method: opsi?.method ?? "GET",
    headers,
  });
}

describe("akses data berbasis sesi dan proyek", () => {
  let h: DbUji;
  let pengguna: SesiUji;
  let lain: SesiUji;

  beforeEach(async () => {
    h = await buatDbUji();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("TURSO_DATABASE_URL", h.url);
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    vi.stubEnv("AUTH_SECRET", RAHASIA);
    vi.stubEnv("BETTER_AUTH_URL", "");
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    vi.stubEnv("ADMIN_EMAIL", "");
    vi.stubEnv("ADMIN_PASSWORD", "");
    vi.stubEnv("ADMIN_USERNAME", "");
    vi.stubEnv("BETTER_AUTH_RATE_LIMIT", "0");

    pengguna = await daftarPenggunaUji({
      username: "pemilik_proyek",
      email: "pemilik@uji.local",
    });
    lain = await daftarPenggunaUji({
      username: "pengguna_lain",
      email: "lain@uji.local",
    });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await h.tutup();
  });

  describe("wajibSesi", () => {
    it("menolak request tanpa sesi dengan 401 dan pesan yang sama seperti proxy", async () => {
      const hasil = await wajibSesi(reqAkses());
      expect(hasil.ok).toBe(false);
      if (hasil.ok) return;
      expect(hasil.response.status).toBe(401);
      expect(await hasil.response.json()).toEqual({
        error: {
          kode: "TIDAK_TERAUTENTIKASI",
          pesan: "Sesi tidak valid. Silakan masuk kembali.",
        },
      });
    });

    it("menerima cookie sesi Better Auth yang valid dan mengembalikan userId", async () => {
      const hasil = await wajibSesi(reqAkses({ cookie: pengguna.cookie }));
      expect(hasil).toEqual({ ok: true, userId: pengguna.userId });
    });

    it("menolak cookie sesi palsu dengan 401", async () => {
      const hasil = await wajibSesi(
        reqAkses({ cookie: "better-auth.session_token=palsu.tanda-tangan" }),
      );
      expect(hasil.ok).toBe(false);
      if (hasil.ok) return;
      expect(hasil.response.status).toBe(401);
    });
  });

  describe("aksesTulis", () => {
    it("menolak request tanpa sesi dengan 401", async () => {
      const hasil = await aksesTulis(
        reqAkses({ method: "POST", projectId: "apa-saja" }),
      );
      expect(hasil.ok).toBe(false);
      if (hasil.ok) return;
      expect(hasil.response.status).toBe(401);
    });

    it("mewajibkan header x-project-id yang tidak kosong dengan 400", async () => {
      const tanpaHeader = await aksesTulis(
        reqAkses({ method: "POST", cookie: pengguna.cookie }),
      );
      expect(tanpaHeader.ok).toBe(false);
      if (tanpaHeader.ok) return;
      expect(tanpaHeader.response.status).toBe(400);
      expect(await tanpaHeader.response.json()).toEqual({
        error: {
          kode: "PROYEK_WAJIB",
          pesan: "Header x-project-id wajib diisi.",
        },
      });

      const kosong = await aksesTulis(
        reqAkses({ method: "POST", cookie: pengguna.cookie, projectId: "   " }),
      );
      expect(kosong.ok).toBe(false);
      if (kosong.ok) return;
      expect(kosong.response.status).toBe(400);
      expect((await kosong.response.json()).error.kode).toBe("PROYEK_WAJIB");
    });

    it("menolak proyek yang tidak ada atau milik pengguna lain dengan 404", async () => {
      const proyekLain = await buatProyek(lain.userId, "Proyek Orang Lain", h.db);

      for (const projectId of ["tidak-ada", proyekLain.id]) {
        const hasil = await aksesTulis(
          reqAkses({ method: "POST", cookie: pengguna.cookie, projectId }),
        );
        expect(hasil.ok).toBe(false);
        if (hasil.ok) return;
        expect(hasil.response.status).toBe(404);
        expect(await hasil.response.json()).toEqual({
          error: {
            kode: "TIDAK_DITEMUKAN",
            pesan: "Proyek tidak ditemukan.",
          },
        });
      }
    });

    it("menerima proyek milik pengguna yang sedang login", async () => {
      const proyek = await buatProyek(pengguna.userId, "Proyek Saya", h.db);
      const hasil = await aksesTulis(
        reqAkses({ method: "POST", cookie: pengguna.cookie, projectId: proyek.id }),
      );
      expect(hasil).toEqual({
        ok: true,
        userId: pengguna.userId,
        projectId: proyek.id,
      });
    });
  });

  describe("aksesBaca", () => {
    it("menolak request tanpa sesi dengan 401", async () => {
      const hasil = await aksesBaca(reqAkses());
      expect(hasil.ok).toBe(false);
      if (hasil.ok) return;
      expect(hasil.response.status).toBe(401);
    });

    it("tanpa header memakai proyek aktif dan membuat proyek pertama bila belum ada", async () => {
      const pertama = await aksesBaca(reqAkses({ cookie: pengguna.cookie }));
      expect(pertama.ok).toBe(true);
      if (!pertama.ok) return;
      expect(pertama.userId).toBe(pengguna.userId);
      expect(pertama.projectId).toBeTruthy();

      const kedua = await aksesBaca(reqAkses({ cookie: pengguna.cookie }));
      expect(kedua).toEqual(pertama);

      const milikLain = await aksesBaca(reqAkses({ cookie: lain.cookie }));
      expect(milikLain.ok).toBe(true);
      if (!milikLain.ok) return;
      expect(milikLain.projectId).not.toBe(pertama.projectId);
    });

    it("header eksplisit milik sendiri dipakai tanpa mengubah proyek aktif", async () => {
      const aktif = await aksesBaca(reqAkses({ cookie: pengguna.cookie }));
      expect(aktif.ok).toBe(true);
      if (!aktif.ok) return;

      const proyekKedua = await buatProyek(
        pengguna.userId,
        "Proyek Kedua",
        h.db,
      );
      const eksplisit = await aksesBaca(
        reqAkses({ cookie: pengguna.cookie, projectId: proyekKedua.id }),
      );
      expect(eksplisit).toEqual({
        ok: true,
        userId: pengguna.userId,
        projectId: proyekKedua.id,
      });

      const tetapAktif = await aksesBaca(reqAkses({ cookie: pengguna.cookie }));
      expect(tetapAktif).toEqual(aktif);
    });

    it("header eksplisit milik pengguna lain atau yang tidak ada ditolak 404", async () => {
      const proyekLain = await buatProyek(lain.userId, "Rahasia", h.db);

      for (const projectId of ["tidak-ada", proyekLain.id]) {
        const hasil = await aksesBaca(
          reqAkses({ cookie: pengguna.cookie, projectId }),
        );
        expect(hasil.ok).toBe(false);
        if (hasil.ok) return;
        expect(hasil.response.status).toBe(404);
        expect(await hasil.response.json()).toEqual({
          error: {
            kode: "TIDAK_DITEMUKAN",
            pesan: "Proyek tidak ditemukan.",
          },
        });
      }
    });
  });
});
