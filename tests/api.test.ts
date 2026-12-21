import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE as hapusAlternatif, PATCH as ubahAlternatif } from "@/app/api/alternatif/[id]/route";
import { GET as getAlternatif, POST as postAlternatif } from "@/app/api/alternatif/route";
import { POST as kosongkan } from "@/app/api/data/kosongkan/route";
import { GET as getHasilById } from "@/app/api/hasil/[id]/route";
import { GET as getHasil } from "@/app/api/hasil/route";
import { POST as hitungSaw } from "@/app/api/hitung-saw/route";
import { DELETE as hapusKriteria, PATCH as ubahKriteria } from "@/app/api/kriteria/[id]/route";
import { GET as getKriteria, POST as postKriteria } from "@/app/api/kriteria/route";
import { PUT as putNilai } from "@/app/api/nilai/route";
import { PUT as putState } from "@/app/api/state/route";
import {
  bacaState,
  bacaStateTerversi,
  buatProyek,
  hapusProyek,
  kosongkanData,
  pilihProyek,
  tulisState,
  type Proyek,
  type StateData,
} from "@/db/queries";
import { ALTERNATIF_BEASISWA, KRITERIA_BEASISWA } from "./fixtures/beasiswa";
import { daftarPenggunaUji, type SesiUji } from "./auth-helper";
import { buatDbUji, type DbUji } from "./db-helper";

const RAHASIA = "rahasia-uji-api-proyek-yang-cukup-panjang-123456";

function req(
  method: string,
  url: string,
  opsi?: {
    body?: unknown;
    cookie?: string;
    projectId?: string;
    headers?: Record<string, string>;
  },
): Request {
  const headers: Record<string, string> = { ...opsi?.headers };
  if (opsi?.cookie) headers.cookie = opsi.cookie;
  if (opsi?.projectId !== undefined) headers["x-project-id"] = opsi.projectId;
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

function idK(i: number): string {
  return `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
}

function idA(i: number): string {
  return `10000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
}

function stateGolden(): StateData {
  return {
    kriteria: KRITERIA_BEASISWA.map((k, i) => ({ ...k, id: idK(i) })),
    alternatif: ALTERNATIF_BEASISWA.map((a, i) => ({
      id: idA(i),
      nama: a.nama,
      nilai: Object.fromEntries(
        KRITERIA_BEASISWA.map((k, j) => [idK(j), a.nilai[k.id]]),
      ),
    })),
  };
}

async function jumlahBaris(h: DbUji, tabel: string): Promise<number> {
  const r = await h.client.execute(`select count(*) as n from ${tabel}`);
  return Number(r.rows[0].n);
}

describe("API SPK SAW (sesi & proyek)", () => {
  let h: DbUji;
  let sesiA: SesiUji;
  let sesiB: SesiUji;
  let proyekA: Proyek;
  let proyekB: Proyek;

  function bacaA(url: string, projectId?: string): Request {
    return req("GET", url, {
      cookie: sesiA.cookie,
      projectId: projectId ?? proyekA.id,
    });
  }

  function tulisA(
    method: string,
    url: string,
    body?: unknown,
    headers?: Record<string, string>,
    projectId: string = proyekA.id,
  ): Request {
    return req(method, url, {
      cookie: sesiA.cookie,
      projectId,
      body,
      headers,
    });
  }

  function bacaB(url: string, projectId?: string): Request {
    return req("GET", url, {
      cookie: sesiB.cookie,
      projectId: projectId ?? proyekB.id,
    });
  }

  function tulisB(
    method: string,
    url: string,
    body?: unknown,
    headers?: Record<string, string>,
    projectId: string = proyekB.id,
  ): Request {
    return req(method, url, {
      cookie: sesiB.cookie,
      projectId,
      body,
      headers,
    });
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
      username: "pengguna_api_a",
      email: "api-a@uji.local",
    });
    sesiB = await daftarPenggunaUji({
      username: "pengguna_api_b",
      email: "api-b@uji.local",
    });
    proyekA = await buatProyek(sesiA.userId, "Proyek A", h.db);
    proyekB = await buatProyek(sesiB.userId, "Proyek B", h.db);
    await pilihProyek(sesiA.userId, proyekA.id, h.db);
    await pilihProyek(sesiB.userId, proyekB.id, h.db);
  }, 30000);

  afterAll(async () => {
    vi.unstubAllEnvs();
    await h.tutup();
  });

  beforeEach(async () => {
    await kosongkanData(proyekA.id, h.db);
    await kosongkanData(proyekB.id, h.db);
  });

  describe("autentikasi & isolasi proyek", () => {
    it("menolak semua request data tanpa sesi dengan 401", async () => {
      const tanpaSesi = [
        getKriteria(req("GET", "/api/kriteria", { projectId: proyekA.id })),
        postKriteria(
          req("POST", "/api/kriteria", {
            projectId: proyekA.id,
            body: { kode: "C1", nama: "K", bobot: 100, tipe: "benefit" },
          }),
        ),
        getAlternatif(req("GET", "/api/alternatif")),
        getHasil(req("GET", "/api/hasil")),
        getHasilById(req("GET", `/api/hasil/${idK(0)}`), params(idK(0))),
        putState(
          req("PUT", "/api/state", {
            projectId: proyekA.id,
            body: stateGolden(),
          }),
        ),
        kosongkan(
          req("POST", "/api/data/kosongkan", { projectId: proyekA.id }),
        ),
        hitungSaw(
          req("POST", "/api/hitung-saw", {
            projectId: proyekA.id,
            body: {},
          }),
        ),
        putNilai(
          req("PUT", "/api/nilai", {
            projectId: proyekA.id,
            body: { alternatifId: idA(0), nilai: {} },
          }),
        ),
      ];

      for (const res of await Promise.all(tanpaSesi)) {
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({
          error: {
            kode: "TIDAK_TERAUTENTIKASI",
            pesan: "Sesi tidak valid. Silakan masuk kembali.",
          },
        });
      }

      const cookiePalsu = await getKriteria(
        req("GET", "/api/kriteria", {
          cookie: "better-auth.session_token=palsu.tanda-tangan",
        }),
      );
      expect(cookiePalsu.status).toBe(401);
    });

    it("mewajibkan header x-project-id pada seluruh endpoint penulisan", async () => {
      const payloadKriteria = {
        kode: "C1",
        nama: "Kriteria",
        bobot: 100,
        tipe: "benefit",
      };

      const hasil = await Promise.all([
        postKriteria(
          req("POST", "/api/kriteria", {
            cookie: sesiA.cookie,
            body: payloadKriteria,
          }),
        ),
        ubahKriteria(
          req("PATCH", `/api/kriteria/${idK(0)}`, {
            cookie: sesiA.cookie,
            body: { nama: "Baru" },
          }),
          params(idK(0)),
        ),
        hapusKriteria(
          req("DELETE", `/api/kriteria/${idK(0)}`, { cookie: sesiA.cookie }),
          params(idK(0)),
        ),
        postAlternatif(
          req("POST", "/api/alternatif", {
            cookie: sesiA.cookie,
            body: { nama: "A1" },
          }),
        ),
        ubahAlternatif(
          req("PATCH", `/api/alternatif/${idA(0)}`, {
            cookie: sesiA.cookie,
            body: { nama: "A1 Baru" },
          }),
          params(idA(0)),
        ),
        hapusAlternatif(
          req("DELETE", `/api/alternatif/${idA(0)}`, { cookie: sesiA.cookie }),
          params(idA(0)),
        ),
        putNilai(
          req("PUT", "/api/nilai", {
            cookie: sesiA.cookie,
            body: { alternatifId: idA(0), nilai: {} },
          }),
        ),
        putState(
          req("PUT", "/api/state", {
            cookie: sesiA.cookie,
            body: stateGolden(),
          }),
        ),
        kosongkan(req("POST", "/api/data/kosongkan", { cookie: sesiA.cookie })),
        hitungSaw(
          req("POST", "/api/hitung-saw", {
            cookie: sesiA.cookie,
            body: {},
          }),
        ),
      ]);

      for (const res of hasil) {
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({
          error: {
            kode: "PROYEK_WAJIB",
            pesan: "Header x-project-id wajib diisi.",
          },
        });
      }
      expect(await jumlahBaris(h, "kriteria")).toBe(0);
      expect(await jumlahBaris(h, "alternatif")).toBe(0);
    });

    it("menolak header proyek milik pengguna lain atau yang tidak ada dengan 404", async () => {
      const buatKriteriaB = await postKriteria(
        tulisB("POST", "/api/kriteria", {
          kode: "CB",
          nama: "Kriteria B",
          bobot: 100,
          tipe: "benefit",
        }),
      );
      expect(buatKriteriaB.status).toBe(201);

      const percobaanTulis = await postKriteria(
        tulisA(
          "POST",
          "/api/kriteria",
          { kode: "CA", nama: "Kriteria A", bobot: 100, tipe: "benefit" },
          undefined,
          proyekB.id,
        ),
      );
      expect(percobaanTulis.status).toBe(404);
      expect(await percobaanTulis.json()).toEqual({
        error: {
          kode: "TIDAK_DITEMUKAN",
          pesan: "Proyek tidak ditemukan.",
        },
      });

      for (const projectId of [proyekB.id, "proyek-tidak-ada"]) {
        const baca = await getKriteria(bacaA("/api/kriteria", projectId));
        expect(baca.status).toBe(404);
        expect((await baca.json()).error.kode).toBe("TIDAK_DITEMUKAN");

        const tulis = await postAlternatif(
          tulisA("POST", "/api/alternatif", { nama: "X" }, undefined, projectId),
        );
        expect(tulis.status).toBe(404);
      }

      const stateB = await bacaState(proyekB.id, h.db);
      expect(stateB.kriteria.map((k) => k.kode)).toEqual(["CB"]);
      expect(stateB.alternatif).toEqual([]);
      expect((await bacaState(proyekA.id, h.db)).kriteria).toEqual([]);
    });

    it("mengisolasi data antar pengguna dan memakai proyek aktif untuk read tanpa header", async () => {
      const kriteriaA = await postKriteria(
        tulisA("POST", "/api/kriteria", {
          kode: "KA",
          nama: "Kriteria A",
          bobot: 100,
          tipe: "benefit",
        }),
      );
      expect(kriteriaA.status).toBe(201);
      const kriteriaB = await postKriteria(
        tulisB("POST", "/api/kriteria", {
          kode: "KB",
          nama: "Kriteria B",
          bobot: 100,
          tipe: "cost",
        }),
      );
      expect(kriteriaB.status).toBe(201);

      const bacaTanpaHeaderA = await getKriteria(
        req("GET", "/api/kriteria", { cookie: sesiA.cookie }),
      );
      expect(bacaTanpaHeaderA.status).toBe(200);
      expect(
        (await bacaTanpaHeaderA.json()).kriteria.map(
          (k: { kode: string }) => k.kode,
        ),
      ).toEqual(["KA"]);

      const bacaTanpaHeaderB = await getKriteria(
        req("GET", "/api/kriteria", { cookie: sesiB.cookie }),
      );
      expect(bacaTanpaHeaderB.status).toBe(200);
      expect(
        (await bacaTanpaHeaderB.json()).kriteria.map(
          (k: { kode: string }) => k.kode,
        ),
      ).toEqual(["KB"]);

      expect(
        (await (await getKriteria(bacaA("/api/kriteria", proyekB.id))).json())
          .error.kode,
      ).toBe("TIDAK_DITEMUKAN");
    });

    it("read dengan header proyek lain milik sendiri membaca proyek itu tanpa mengubah proyek aktif", async () => {
      const kedua = await buatProyek(sesiA.userId, "Proyek Kedua", h.db);
      try {
        const diAktif = await postKriteria(
          tulisA("POST", "/api/kriteria", {
            kode: "AKTIF",
            nama: "Di Proyek Aktif",
            bobot: 100,
            tipe: "benefit",
          }),
        );
        expect(diAktif.status).toBe(201);

        const diKedua = await postKriteria(
          tulisA(
            "POST",
            "/api/kriteria",
            { kode: "KEDUA", nama: "Di Proyek Kedua", bobot: 100, tipe: "cost" },
            undefined,
            kedua.id,
          ),
        );
        expect(diKedua.status).toBe(201);

        const bacaKedua = await getKriteria(bacaA("/api/kriteria", kedua.id));
        expect(
          (await bacaKedua.json()).kriteria.map(
            (k: { kode: string }) => k.kode,
          ),
        ).toEqual(["KEDUA"]);

        const bacaAktif = await getKriteria(
          req("GET", "/api/kriteria", { cookie: sesiA.cookie }),
        );
        expect(
          (await bacaAktif.json()).kriteria.map(
            (k: { kode: string }) => k.kode,
          ),
        ).toEqual(["AKTIF"]);
      } finally {
        await hapusProyek(sesiA.userId, kedua.id, h.db);
      }
    });
  });

  describe("kriteria", () => {
    it("POST menambah kriteria dan mengisi nilai 1 untuk semua alternatif", async () => {
      const resAlt = await postAlternatif(
        tulisA("POST", "/api/alternatif", { nama: "A1" }),
      );
      expect(resAlt.status).toBe(201);
      const alt = (await resAlt.json()).alternatif;
      expect(alt.nama).toBe("A1");
      expect(alt.nilai).toEqual({});

      const resK1 = await postKriteria(
        tulisA("POST", "/api/kriteria", {
          kode: "C1",
          nama: "Kriteria 1",
          bobot: 50,
          tipe: "benefit",
        }),
      );
      expect(resK1.status).toBe(201);
      const k1 = (await resK1.json()).kriteria;
      expect(k1).toMatchObject({
        kode: "C1",
        nama: "Kriteria 1",
        bobot: 50,
        tipe: "benefit",
      });
      expect(k1.id).toMatch(/^[0-9a-f-]{36}$/);

      const resK2 = await postKriteria(
        tulisA("POST", "/api/kriteria", {
          kode: "C2",
          nama: "Kriteria 2",
          bobot: 50,
          tipe: "cost",
        }),
      );
      expect(resK2.status).toBe(201);
      const k2 = (await resK2.json()).kriteria;

      const resGet = await getKriteria(bacaA("/api/kriteria"));
      expect(resGet.status).toBe(200);
      const daftar = (await resGet.json()).kriteria;
      expect(daftar.map((k: { kode: string }) => k.kode)).toEqual(["C1", "C2"]);

      const state = await bacaState(proyekA.id, h.db);
      expect(state.alternatif).toHaveLength(1);
      expect(state.alternatif[0].nilai).toEqual({ [k1.id]: 1, [k2.id]: 1 });

      const resAlt2 = await postAlternatif(
        tulisA("POST", "/api/alternatif", { nama: "A2" }),
      );
      expect(resAlt2.status).toBe(201);
      const alt2 = (await resAlt2.json()).alternatif;
      expect(alt2.nilai).toEqual({ [k1.id]: 1, [k2.id]: 1 });

      const urutanK = await h.client.execute(
        "select urutan from kriteria where project_id = ? order by urutan",
        [proyekA.id],
      );
      expect(urutanK.rows.map((r) => Number(r.urutan))).toEqual([0, 1]);
      const urutanA = await h.client.execute(
        "select urutan from alternatif where project_id = ? order by urutan",
        [proyekA.id],
      );
      expect(urutanA.rows.map((r) => Number(r.urutan))).toEqual([0, 1]);
    });

    it("POST menolak payload tidak valid dengan 400", async () => {
      const res = await postKriteria(
        tulisA("POST", "/api/kriteria", {
          kode: "C1",
          nama: "Kriteria",
          bobot: 101,
          tipe: "Benefit",
        }),
      );
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.kode).toBe("VALIDASI");
      expect(body.error.pesan).toBe("Data tidak valid.");
      expect(Array.isArray(body.error.detail)).toBe(true);
    });

    it("PATCH mengubah kriteria dan 404 untuk id tak dikenal", async () => {
      const dibuat = (
        await (
          await postKriteria(
            tulisA("POST", "/api/kriteria", {
              kode: "C1",
              nama: "Lama",
              bobot: 40,
              tipe: "benefit",
            }),
          )
        ).json()
      ).kriteria;

      const res = await ubahKriteria(
        tulisA("PATCH", `/api/kriteria/${dibuat.id}`, {
          nama: "Baru",
          bobot: 75.5,
          tipe: "cost",
        }),
        params(dibuat.id),
      );
      expect(res.status).toBe(200);
      const diubah = (await res.json()).kriteria;
      expect(diubah).toMatchObject({
        id: dibuat.id,
        kode: "C1",
        nama: "Baru",
        bobot: 75.5,
        tipe: "cost",
      });

      const state = await bacaState(proyekA.id, h.db);
      expect(state.kriteria[0]).toMatchObject({ nama: "Baru", tipe: "cost" });

      const tidakAda = await ubahKriteria(
        tulisA("PATCH", `/api/kriteria/${idK(99)}`, { nama: "X" }),
        params(idK(99)),
      );
      expect(tidakAda.status).toBe(404);
    });

    it("DELETE menghapus kriteria beserta baris nilainya dan 404 bila tidak ada", async () => {
      const k1 = (
        await (
          await postKriteria(
            tulisA("POST", "/api/kriteria", {
              kode: "C1",
              nama: "K1",
              bobot: 50,
              tipe: "benefit",
            }),
          )
        ).json()
      ).kriteria;
      const k2 = (
        await (
          await postKriteria(
            tulisA("POST", "/api/kriteria", {
              kode: "C2",
              nama: "K2",
              bobot: 50,
              tipe: "cost",
            }),
          )
        ).json()
      ).kriteria;
      await postAlternatif(tulisA("POST", "/api/alternatif", { nama: "A1" }));

      expect(await jumlahBaris(h, "nilai")).toBe(2);

      const res = await hapusKriteria(
        tulisA("DELETE", `/api/kriteria/${k1.id}`),
        params(k1.id),
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });

      expect(await jumlahBaris(h, "nilai")).toBe(1);
      const sisa = await h.client.execute(
        "select count(*) as n from nilai where kriteria_id = ?",
        [k1.id],
      );
      expect(Number(sisa.rows[0].n)).toBe(0);

      const state = await bacaState(proyekA.id, h.db);
      expect(state.kriteria.map((k) => k.id)).toEqual([k2.id]);
      expect(state.alternatif[0].nilai).toEqual({ [k2.id]: 1 });

      const lagi = await hapusKriteria(
        tulisA("DELETE", `/api/kriteria/${k1.id}`),
        params(k1.id),
      );
      expect(lagi.status).toBe(404);
    });
  });

  describe("alternatif", () => {
    it("POST, PATCH, dan DELETE alternatif bekerja konsisten", async () => {
      const k1 = (
        await (
          await postKriteria(
            tulisA("POST", "/api/kriteria", {
              kode: "C1",
              nama: "K1",
              bobot: 100,
              tipe: "benefit",
            }),
          )
        ).json()
      ).kriteria;

      const resPost = await postAlternatif(
        tulisA("POST", "/api/alternatif", { nama: "A1" }),
      );
      expect(resPost.status).toBe(201);
      const alt = (await resPost.json()).alternatif;
      expect(alt.nilai).toEqual({ [k1.id]: 1 });

      const resGet = await getAlternatif(bacaA("/api/alternatif"));
      expect(resGet.status).toBe(200);
      expect((await resGet.json()).alternatif).toHaveLength(1);

      const resPatch = await ubahAlternatif(
        tulisA("PATCH", `/api/alternatif/${alt.id}`, { nama: "A1 Baru" }),
        params(alt.id),
      );
      expect(resPatch.status).toBe(200);
      expect((await resPatch.json()).alternatif).toMatchObject({
        id: alt.id,
        nama: "A1 Baru",
        nilai: { [k1.id]: 1 },
      });

      expect(await jumlahBaris(h, "nilai")).toBe(1);
      const resDelete = await hapusAlternatif(
        tulisA("DELETE", `/api/alternatif/${alt.id}`),
        params(alt.id),
      );
      expect(resDelete.status).toBe(200);
      expect(await resDelete.json()).toEqual({ ok: true });
      expect(await jumlahBaris(h, "nilai")).toBe(0);
      expect((await bacaState(proyekA.id, h.db)).alternatif).toEqual([]);

      const lagi = await hapusAlternatif(
        tulisA("DELETE", `/api/alternatif/${alt.id}`),
        params(alt.id),
      );
      expect(lagi.status).toBe(404);

      const patchHilang = await ubahAlternatif(
        tulisA("PATCH", `/api/alternatif/${alt.id}`, { nama: "X" }),
        params(alt.id),
      );
      expect(patchHilang.status).toBe(404);
    });
  });

  describe("nilai", () => {
    it("PUT mengganti seluruh nilai alternatif", async () => {
      const k1 = (
        await (
          await postKriteria(
            tulisA("POST", "/api/kriteria", {
              kode: "C1",
              nama: "K1",
              bobot: 60,
              tipe: "benefit",
            }),
          )
        ).json()
      ).kriteria;
      const k2 = (
        await (
          await postKriteria(
            tulisA("POST", "/api/kriteria", {
              kode: "C2",
              nama: "K2",
              bobot: 40,
              tipe: "cost",
            }),
          )
        ).json()
      ).kriteria;
      const alt = (
        await (
          await postAlternatif(tulisA("POST", "/api/alternatif", { nama: "A1" }))
        ).json()
      ).alternatif;

      const res = await putNilai(
        tulisA("PUT", "/api/nilai", {
          alternatifId: alt.id,
          nilai: { [k1.id]: 4, [k2.id]: 2 },
        }),
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });

      const state = await bacaState(proyekA.id, h.db);
      expect(state.alternatif[0].nilai).toEqual({ [k1.id]: 4, [k2.id]: 2 });
      expect(await jumlahBaris(h, "nilai")).toBe(2);
    });

    it("PUT menolak key yang kurang, key asing, dan alternatif tak dikenal", async () => {
      const k1 = (
        await (
          await postKriteria(
            tulisA("POST", "/api/kriteria", {
              kode: "C1",
              nama: "K1",
              bobot: 100,
              tipe: "benefit",
            }),
          )
        ).json()
      ).kriteria;
      const alt = (
        await (
          await postAlternatif(tulisA("POST", "/api/alternatif", { nama: "A1" }))
        ).json()
      ).alternatif;

      const kurang = await putNilai(
        tulisA("PUT", "/api/nilai", { alternatifId: alt.id, nilai: {} }),
      );
      expect(kurang.status).toBe(400);
      expect((await kurang.json()).error.kode).toBe("VALIDASI");

      const asing = await putNilai(
        tulisA("PUT", "/api/nilai", {
          alternatifId: alt.id,
          nilai: { [k1.id]: 2, [idK(77)]: 3 },
        }),
      );
      expect(asing.status).toBe(400);

      const tidakAda = await putNilai(
        tulisA("PUT", "/api/nilai", {
          alternatifId: idA(77),
          nilai: { [k1.id]: 2 },
        }),
      );
      expect(tidakAda.status).toBe(404);

      const state = await bacaState(proyekA.id, h.db);
      expect(state.alternatif[0].nilai).toEqual({ [k1.id]: 1 });
    });
  });

  describe("state dan perhitungan", () => {
    it("PUT /api/state menyimpan state golden dan mengembalikan hasil SAW", async () => {
      const state = stateGolden();

      const res = await putState(tulisA("PUT", "/api/state", state));
      expect(res.status).toBe(200);
      const body = await res.json();

      expect(body.hasil.peringkat.map((p: { nama: string }) => p.nama)).toEqual([
        "A2",
        "A5",
        "A1",
        "A4",
        "A3",
      ]);
      expect(body.hasil.peringkat[0].vi).toBeCloseTo(0.6833, 4);
      expect(body.hasil.peringkat[1].vi).toBeCloseTo(0.6642, 4);
      expect(body.audit.warnCount).toBe(0);
      expect(body.audit.okCount).toBeGreaterThan(0);
      expect(typeof body.perhitunganId).toBe("string");

      expect(await bacaState(proyekA.id, h.db)).toEqual(state);

      const resHasil = await getHasil(bacaA("/api/hasil"));
      expect(resHasil.status).toBe(200);
      const daftar = (await resHasil.json()).hasil;
      expect(daftar).toHaveLength(1);
      expect(daftar[0]).toMatchObject({
        id: body.perhitunganId,
        totalBobot: 100,
        jumlahAlternatif: 5,
        jumlahKriteria: 8,
        valid: true,
        peringatan: "[]",
      });

      const resDetail = await getHasilById(
        bacaA(`/api/hasil/${body.perhitunganId}`),
        params(body.perhitunganId),
      );
      expect(resDetail.status).toBe(200);
      const detail = await resDetail.json();
      expect(detail.ringkasan.id).toBe(body.perhitunganId);
      expect(detail.detail).toHaveLength(5);
      expect(detail.detail[0].nama).toBe("A2");
      expect(detail.detail[0].peringkat).toBe(1);
      expect(detail.detail[0].skorVi).toBeCloseTo(0.6833, 4);
      expect(Object.keys(detail.detail[0].r)).toHaveLength(8);

      const tidakAda = await getHasilById(
        bacaA(`/api/hasil/${idK(99)}`),
        params(idK(99)),
      );
      expect(tidakAda.status).toBe(404);
    });

    it("PUT /api/state menolak data tidak valid dengan 400 tanpa menyimpan apa pun", async () => {
      const state = stateGolden();
      state.kriteria[0].bobot = 101;

      const res = await putState(tulisA("PUT", "/api/state", state));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.kode).toBe("VALIDASI");
      expect(body.error.pesan).toBe("Data tidak valid.");
      expect(Array.isArray(body.error.detail)).toBe(true);

      expect(await jumlahBaris(h, "kriteria")).toBe(0);
      expect(await jumlahBaris(h, "alternatif")).toBe(0);
      expect(await jumlahBaris(h, "perhitungan")).toBe(0);

      const resRusak = await putState(
        new Request("http://localhost/api/state", {
          method: "PUT",
          headers: {
            "content-type": "application/json",
            cookie: sesiA.cookie,
            "x-project-id": proyekA.id,
          },
          body: "{bukan json",
        }),
      );
      expect(resRusak.status).toBe(400);
      expect((await resRusak.json()).error.kode).toBe("FORMAT");
    });

    it("POST /api/hitung-saw menghitung, menyimpan snapshot, dan mendukung simpan:false", async () => {
      const state = stateGolden();
      await tulisState(proyekA.id, state, h.db);

      const res = await hitungSaw(tulisA("POST", "/api/hitung-saw", {}));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.hasil.peringkat.map((p: { nama: string }) => p.nama)).toEqual([
        "A2",
        "A5",
        "A1",
        "A4",
        "A3",
      ]);
      expect(typeof body.perhitunganId).toBe("string");
      expect(await jumlahBaris(h, "perhitungan")).toBe(1);

      const tanpaBody = await hitungSaw(tulisA("POST", "/api/hitung-saw"));
      expect(tanpaBody.status).toBe(200);
      expect(typeof (await tanpaBody.json()).perhitunganId).toBe("string");
      expect(await jumlahBaris(h, "perhitungan")).toBe(2);

      const tanpaSimpan = await hitungSaw(
        tulisA("POST", "/api/hitung-saw", { simpan: false }),
      );
      expect(tanpaSimpan.status).toBe(200);
      const bodyTanpaSimpan = await tanpaSimpan.json();
      expect(bodyTanpaSimpan.perhitunganId).toBeNull();
      expect(bodyTanpaSimpan.hasil.peringkat[0].nama).toBe("A2");
      expect(await jumlahBaris(h, "perhitungan")).toBe(2);

      const bodySalah = await hitungSaw(
        tulisA("POST", "/api/hitung-saw", { simpan: "ya" }),
      );
      expect(bodySalah.status).toBe(400);
    });

    it("POST /api/hitung-saw tetap 200 untuk state kosong", async () => {
      const res = await hitungSaw(tulisA("POST", "/api/hitung-saw", {}));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.hasil.peringkat).toEqual([]);
      expect(body.hasil.totalBobot).toBe(0);
      expect(body.audit.warnCount).toBeGreaterThan(0);
      expect(typeof body.perhitunganId).toBe("string");
    });

    it("POST /api/data/kosongkan mengosongkan proyek itu saja", async () => {
      await putState(tulisA("PUT", "/api/state", stateGolden()));
      expect(await jumlahBaris(h, "perhitungan")).toBe(1);

      const kriteriaB = await postKriteria(
        tulisB("POST", "/api/kriteria", {
          kode: "CB",
          nama: "Kriteria B",
          bobot: 100,
          tipe: "benefit",
        }),
      );
      expect(kriteriaB.status).toBe(201);

      const versiAwal = (await bacaStateTerversi(proyekA.id, h.db)).versi;

      const res = await kosongkan(tulisA("POST", "/api/data/kosongkan"));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, versi: versiAwal + 1 });

      for (const tabel of [
        "kriteria",
        "alternatif",
        "nilai",
        "perhitungan",
        "perhitungan_detail",
      ]) {
        const r = await h.client.execute(
          `select count(*) as n from ${tabel} where ${
            tabel === "perhitungan_detail"
              ? "perhitungan_id not in (select id from perhitungan)"
              : "project_id = ?"
          }`,
          tabel === "perhitungan_detail" ? [] : [proyekA.id],
        );
        expect(Number(r.rows[0].n), tabel).toBe(0);
      }
      expect((await (await getKriteria(bacaA("/api/kriteria"))).json()).kriteria).toEqual([]);
      expect((await (await getAlternatif(bacaA("/api/alternatif"))).json()).alternatif).toEqual([]);
      expect((await (await getHasil(bacaA("/api/hasil"))).json()).hasil).toEqual([]);

      const sisaB = await getKriteria(bacaB("/api/kriteria"));
      expect(
        (await sisaB.json()).kriteria.map((k: { kode: string }) => k.kode),
      ).toEqual(["CB"]);
    });

    it("PUT /api/state menolak versi basi dengan 409 lalu menerima versi terbaru", async () => {
      const state1 = stateGolden();
      const versiAwal = (await bacaStateTerversi(proyekA.id, h.db)).versi;

      const res1 = await putState(
        tulisA("PUT", "/api/state", state1, {
          "x-state-version": String(versiAwal),
        }),
      );
      expect(res1.status).toBe(200);
      const body1 = await res1.json();
      expect(body1.versi).toBe(versiAwal + 1);
      expect(typeof body1.perhitunganId).toBe("string");

      const idKriteriaPertama = state1.kriteria[0].id;
      const state2: StateData = {
        kriteria: state1.kriteria,
        alternatif: state1.alternatif.map((a) => ({
          ...a,
          nilai: {
            ...a.nilai,
            [idKriteriaPertama]: a.nilai[idKriteriaPertama] + 1,
          },
        })),
      };

      const basi = await putState(
        tulisA("PUT", "/api/state", state2, {
          "x-state-version": String(versiAwal),
        }),
      );
      expect(basi.status).toBe(409);
      const bodyBasi = await basi.json();
      expect(bodyBasi.error.kode).toBe("KONFLIK");
      expect(bodyBasi.versi).toBe(versiAwal + 1);
      expect(await bacaState(proyekA.id, h.db)).toEqual(state1);
      expect((await (await getHasil(bacaA("/api/hasil"))).json()).hasil).toHaveLength(1);

      const res2 = await putState(
        tulisA("PUT", "/api/state", state2, {
          "x-state-version": String(versiAwal + 1),
        }),
      );
      expect(res2.status).toBe(200);
      const body2 = await res2.json();
      expect(body2.versi).toBe(versiAwal + 2);
      expect(await bacaState(proyekA.id, h.db)).toEqual(state2);
      expect((await (await getHasil(bacaA("/api/hasil"))).json()).hasil).toHaveLength(2);

      const headerSalah = await putState(
        tulisA("PUT", "/api/state", state2, { "x-state-version": "abc" }),
      );
      expect(headerSalah.status).toBe(400);
      expect((await headerSalah.json()).error.kode).toBe("VALIDASI");
    });

    it("POST /api/data/kosongkan menolak versi basi dengan 409 tanpa menghapus data", async () => {
      const state = stateGolden();
      const versiAwal = (await bacaStateTerversi(proyekA.id, h.db)).versi;
      await putState(
        tulisA("PUT", "/api/state", state, {
          "x-state-version": String(versiAwal),
        }),
      );

      const basi = await kosongkan(
        tulisA("POST", "/api/data/kosongkan", undefined, {
          "x-state-version": String(versiAwal),
        }),
      );
      expect(basi.status).toBe(409);
      const bodyBasi = await basi.json();
      expect(bodyBasi.error.kode).toBe("KONFLIK");
      expect(bodyBasi.versi).toBe(versiAwal + 1);
      expect(await bacaState(proyekA.id, h.db)).toEqual(state);

      const ok = await kosongkan(
        tulisA("POST", "/api/data/kosongkan", undefined, {
          "x-state-version": String(versiAwal + 1),
        }),
      );
      expect(ok.status).toBe(200);
      expect(await ok.json()).toEqual({ ok: true, versi: versiAwal + 2 });
      expect(await bacaState(proyekA.id, h.db)).toEqual({
        kriteria: [],
        alternatif: [],
      });
    });
  });
});
