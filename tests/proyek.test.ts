import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getKriteria, POST as postKriteria } from "@/app/api/kriteria/route";
import { DELETE as hapusProyekRoute, PATCH as ubahProyekRoute } from "@/app/api/proyek/[id]/route";
import { POST as pilihProyekRoute } from "@/app/api/proyek/[id]/pilih/route";
import { GET as getProyek, POST as postProyek } from "@/app/api/proyek/route";
import { bacaStateTerversi } from "@/db/queries";
import { daftarPenggunaUji, type SesiUji } from "./auth-helper";
import { buatDbUji, type DbUji } from "./db-helper";

const RAHASIA = "rahasia-uji-proyek-api-yang-cukup-panjang-123456";

function reqProyek(
  method: string,
  url: string,
  opsi?: {
    body?: unknown;
    cookie?: string;
    headers?: Record<string, string>;
  },
): Request {
  const headers: Record<string, string> = { ...opsi?.headers };
  if (opsi?.cookie) headers.cookie = opsi.cookie;
  const init: RequestInit = { method, headers };
  if (opsi?.body !== undefined) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(opsi.body);
  }
  return new Request(`http://localhost${url}`, init);
}

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("API proyek", () => {
  let h: DbUji;
  let sesiA: SesiUji;
  let sesiB: SesiUji;

  function getA() {
    return getProyek(reqProyek("GET", "/api/proyek", { cookie: sesiA.cookie }));
  }

  function postA(body: unknown) {
    return postProyek(
      reqProyek("POST", "/api/proyek", { cookie: sesiA.cookie, body }),
    );
  }

  function getB() {
    return getProyek(reqProyek("GET", "/api/proyek", { cookie: sesiB.cookie }));
  }

  beforeAll(async () => {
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

    sesiA = await daftarPenggunaUji({
      username: "pemilik_proyek_uji",
      email: "proyek-a@uji.local",
    });
    sesiB = await daftarPenggunaUji({
      username: "pengguna_proyek_uji",
      email: "proyek-b@uji.local",
    });
  }, 30000);

  afterAll(async () => {
    vi.unstubAllEnvs();
    await h.tutup();
  });

  beforeEach(async () => {
    for (const statement of [
      "delete from user_settings",
      "delete from perhitungan_detail",
      "delete from perhitungan",
      "delete from nilai",
      "delete from alternatif",
      "delete from kriteria",
      "delete from project_state_versi",
      "delete from projects",
    ]) {
      await h.client.execute(statement);
    }
  });

  it("menolak semua endpoint proyek tanpa sesi dengan 401", async () => {
    const daftar = await Promise.all([
      getProyek(reqProyek("GET", "/api/proyek")),
      postProyek(reqProyek("POST", "/api/proyek", { body: { nama: "Baru" } })),
      ubahProyekRoute(
        reqProyek("PATCH", "/api/proyek/x", { body: { nama: "Baru" } }),
        params("x"),
      ),
      hapusProyekRoute(
        reqProyek("DELETE", "/api/proyek/x"),
        params("x"),
      ),
      pilihProyekRoute(
        reqProyek("POST", "/api/proyek/x/pilih"),
        params("x"),
      ),
    ]);

    for (const res of daftar) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({
        error: {
          kode: "TIDAK_TERAUTENTIKASI",
          pesan: "Sesi tidak valid. Silakan masuk kembali.",
        },
      });
    }
  });

  it("GET membuat proyek pertama secara lazy dan mengembalikan daftar serta aktifId", async () => {
    const pertama = await getA();
    expect(pertama.status).toBe(200);
    const bodyPertama = await pertama.json();
    expect(bodyPertama.proyek).toHaveLength(1);
    expect(bodyPertama.proyek[0]).toMatchObject({
      userId: sesiA.userId,
      nama: "Proyek Pertama",
    });
    expect(bodyPertama.aktifId).toBe(bodyPertama.proyek[0].id);

    const kedua = await getA();
    expect(await kedua.json()).toEqual(bodyPertama);

    const milikB = await (await getB()).json();
    expect(milikB.proyek).toHaveLength(1);
    expect(milikB.proyek[0].id).not.toBe(bodyPertama.proyek[0].id);
    expect(milikB.proyek[0].userId).toBe(sesiB.userId);
  });

  it("POST membuat proyek baru, memangkas nama, mengaktifkannya, dan tanpa data seed", async () => {
    const awal = await (await getA()).json();
    const lama = awal.proyek[0];

    const res = await postA({ nama: "  Proyek Dua  " });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.proyek).toMatchObject({
      userId: sesiA.userId,
      nama: "Proyek Dua",
    });
    expect(body.aktifId).toBe(body.proyek.id);
    expect(typeof body.proyek.dibuatPada).toBe("number");

    const daftar = await (await getA()).json();
    expect(daftar.proyek.map((p: { id: string }) => p.id)).toEqual([
      lama.id,
      body.proyek.id,
    ]);
    expect(daftar.aktifId).toBe(body.proyek.id);

    const stateBaru = await bacaStateTerversi(body.proyek.id, h.db);
    expect(stateBaru).toEqual({
      state: { kriteria: [], alternatif: [] },
      versi: 0,
    });
  });

  it("POST menolak nama kosong, spasi, terlalu panjang, dan body rusak dengan 400", async () => {
    for (const body of [{ nama: "" }, { nama: "   " }, { nama: "x".repeat(101) }, {}]) {
      const res = await postA(body);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error.kode).toBe("VALIDASI");
      expect(data.error.pesan).toBe("Data tidak valid.");
      expect(Array.isArray(data.error.detail)).toBe(true);
    }

    const rusak = await postProyek(
      new Request("http://localhost/api/proyek", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: sesiA.cookie,
        },
        body: "{bukan json",
      }),
    );
    expect(rusak.status).toBe(400);
    expect((await rusak.json()).error).toEqual({
      kode: "FORMAT",
      pesan: "Body harus berupa JSON.",
    });

    const daftar = await (await getA()).json();
    expect(daftar.proyek).toHaveLength(1);
    expect(daftar.proyek[0].nama).toBe("Proyek Pertama");
  });

  it("PATCH mengubah nama proyek milik sendiri dan menolak proyek pengguna lain", async () => {
    const proyekA = (await (await getA()).json()).proyek[0];
    const proyekB = (await (await getB()).json()).proyek[0];

    const res = await ubahProyekRoute(
      reqProyek("PATCH", `/api/proyek/${proyekA.id}`, {
        cookie: sesiA.cookie,
        body: { nama: "  Nama Baru  " },
      }),
      params(proyekA.id),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.proyek).toMatchObject({
      id: proyekA.id,
      userId: sesiA.userId,
      nama: "Nama Baru",
    });

    const daftar = await (await getA()).json();
    expect(daftar.proyek[0].nama).toBe("Nama Baru");

    const bajak = await ubahProyekRoute(
      reqProyek("PATCH", `/api/proyek/${proyekB.id}`, {
        cookie: sesiA.cookie,
        body: { nama: "Dibajak" },
      }),
      params(proyekB.id),
    );
    expect(bajak.status).toBe(404);
    expect((await bajak.json()).error.kode).toBe("TIDAK_DITEMUKAN");
    expect((await (await getB()).json()).proyek[0].nama).toBe("Proyek Pertama");

    const tidakAda = await ubahProyekRoute(
      reqProyek("PATCH", "/api/proyek/tidak-ada", {
        cookie: sesiA.cookie,
        body: { nama: "X" },
      }),
      params("tidak-ada"),
    );
    expect(tidakAda.status).toBe(404);

    const invalid = await ubahProyekRoute(
      reqProyek("PATCH", `/api/proyek/${proyekA.id}`, {
        cookie: sesiA.cookie,
        body: { nama: "   " },
      }),
      params(proyekA.id),
    );
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error.kode).toBe("VALIDASI");
  });

  it("POST pilih mengganti proyek aktif dan menolak proyek asing", async () => {
    const pertama = (await (await getA()).json()).proyek[0];
    const kedua = (await (await postA({ nama: "Proyek Kedua" })).json()).proyek;
    const proyekB = (await (await getB()).json()).proyek[0];

    expect((await (await getA()).json()).aktifId).toBe(kedua.id);

    const pilih = await pilihProyekRoute(
      reqProyek("POST", `/api/proyek/${pertama.id}/pilih`, {
        cookie: sesiA.cookie,
      }),
      params(pertama.id),
    );
    expect(pilih.status).toBe(200);
    expect(await pilih.json()).toEqual({
      proyek: pertama,
      aktifId: pertama.id,
    });
    expect((await (await getA()).json()).aktifId).toBe(pertama.id);

    const asing = await pilihProyekRoute(
      reqProyek("POST", `/api/proyek/${proyekB.id}/pilih`, {
        cookie: sesiA.cookie,
      }),
      params(proyekB.id),
    );
    expect(asing.status).toBe(404);
    expect((await asing.json()).error.kode).toBe("TIDAK_DITEMUKAN");
    expect((await (await getA()).json()).aktifId).toBe(pertama.id);

    const hilang = await pilihProyekRoute(
      reqProyek("POST", "/api/proyek/tidak-ada/pilih", {
        cookie: sesiA.cookie,
      }),
      params("tidak-ada"),
    );
    expect(hilang.status).toBe(404);
  });

  it("DELETE menghapus proyek, memilih pengganti, dan menolak proyek terakhir", async () => {
    const pertama = (await (await getA()).json()).proyek[0];
    const kedua = (await (await postA({ nama: "Proyek Kedua" })).json()).proyek;
    const ketiga = (await (await postA({ nama: "Proyek Ketiga" })).json()).proyek;

    const hapusNonAktif = await hapusProyekRoute(
      reqProyek("DELETE", `/api/proyek/${kedua.id}`, { cookie: sesiA.cookie }),
      params(kedua.id),
    );
    expect(hapusNonAktif.status).toBe(200);
    expect(await hapusNonAktif.json()).toEqual({
      ok: true,
      proyekAktif: ketiga,
    });

    const hapusAktif = await hapusProyekRoute(
      reqProyek("DELETE", `/api/proyek/${ketiga.id}`, { cookie: sesiA.cookie }),
      params(ketiga.id),
    );
    expect(hapusAktif.status).toBe(200);
    const bodyHapus = await hapusAktif.json();
    expect(bodyHapus).toEqual({ ok: true, proyekAktif: pertama });

    const daftar = await (await getA()).json();
    expect(daftar.proyek.map((p: { id: string }) => p.id)).toEqual([pertama.id]);
    expect(daftar.aktifId).toBe(pertama.id);

    const terakhir = await hapusProyekRoute(
      reqProyek("DELETE", `/api/proyek/${pertama.id}`, { cookie: sesiA.cookie }),
      params(pertama.id),
    );
    expect(terakhir.status).toBe(409);
    expect(await terakhir.json()).toEqual({
      error: {
        kode: "TERAKHIR",
        pesan: "Proyek terakhir tidak dapat dihapus.",
      },
    });
    expect((await (await getA()).json()).proyek).toHaveLength(1);
  });

  it("DELETE menolak proyek pengguna lain dan tidak menghapus data proyek lain", async () => {
    const proyekA1 = (await (await getA()).json()).proyek[0];
    const proyekA2 = (await (await postA({ nama: "Proyek A2" })).json()).proyek;
    const proyekB = (await (await getB()).json()).proyek[0];

    const kriteriaA1 = await postKriteria(
      reqProyek("POST", "/api/kriteria", {
        cookie: sesiA.cookie,
        headers: { "x-project-id": proyekA1.id },
        body: { kode: "C1", nama: "Kriteria A1", bobot: 100, tipe: "benefit" },
      }),
    );
    expect(kriteriaA1.status).toBe(201);
    const kriteriaA2 = await postKriteria(
      reqProyek("POST", "/api/kriteria", {
        cookie: sesiA.cookie,
        headers: { "x-project-id": proyekA2.id },
        body: { kode: "C2", nama: "Kriteria A2", bobot: 100, tipe: "benefit" },
      }),
    );
    expect(kriteriaA2.status).toBe(201);

    const asing = await hapusProyekRoute(
      reqProyek("DELETE", `/api/proyek/${proyekB.id}`, { cookie: sesiA.cookie }),
      params(proyekB.id),
    );
    expect(asing.status).toBe(404);
    expect((await asing.json()).error.kode).toBe("TIDAK_DITEMUKAN");
    expect((await (await getB()).json()).proyek).toHaveLength(1);

    const hapus = await hapusProyekRoute(
      reqProyek("DELETE", `/api/proyek/${proyekA1.id}`, { cookie: sesiA.cookie }),
      params(proyekA1.id),
    );
    expect(hapus.status).toBe(200);
    expect((await hapus.json()).proyekAktif.id).toBe(proyekA2.id);

    const sisaA2 = await getKriteria(
      reqProyek("GET", "/api/kriteria", {
        cookie: sesiA.cookie,
        headers: { "x-project-id": proyekA2.id },
      }),
    );
    expect(
      (await sisaA2.json()).kriteria.map((k: { kode: string }) => k.kode),
    ).toEqual(["C2"]);

    const sisaA1 = await h.client.execute(
      "select count(*) as n from kriteria where project_id = ?",
      [proyekA1.id],
    );
    expect(Number(sisaA1.rows[0].n)).toBe(0);
  });
});
