import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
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
  kosongkanData,
  tulisState,
  type StateData,
} from "@/db/queries";
import { ALTERNATIF_BEASISWA, KRITERIA_BEASISWA } from "./fixtures/beasiswa";
import { buatDbUji, type DbUji } from "./db-helper";

function req(
  method: string,
  url: string,
  body?: unknown,
  headers?: Record<string, string>,
): Request {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { "content-type": "application/json", ...headers };
    init.body = JSON.stringify(body);
  } else if (headers) {
    init.headers = headers;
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

describe("API SPK SAW", () => {
  let h: DbUji;

  beforeAll(async () => {
    h = await buatDbUji();
    process.env.TURSO_DATABASE_URL = h.url;
  });

  afterAll(async () => {
    await h.tutup();
  });

  beforeEach(async () => {
    await kosongkanData(h.db);
  });

  describe("kriteria", () => {
    it("POST menambah kriteria dan mengisi nilai 1 untuk semua alternatif", async () => {
      const resAlt = await postAlternatif(
        req("POST", "/api/alternatif", { nama: "A1" }),
      );
      expect(resAlt.status).toBe(201);
      const alt = (await resAlt.json()).alternatif;
      expect(alt.nama).toBe("A1");
      expect(alt.nilai).toEqual({});

      const resK1 = await postKriteria(
        req("POST", "/api/kriteria", {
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
        req("POST", "/api/kriteria", {
          kode: "C2",
          nama: "Kriteria 2",
          bobot: 50,
          tipe: "cost",
        }),
      );
      expect(resK2.status).toBe(201);
      const k2 = (await resK2.json()).kriteria;

      const resGet = await getKriteria();
      expect(resGet.status).toBe(200);
      const daftar = (await resGet.json()).kriteria;
      expect(daftar.map((k: { kode: string }) => k.kode)).toEqual(["C1", "C2"]);

      const state = await bacaState(h.db);
      expect(state.alternatif).toHaveLength(1);
      expect(state.alternatif[0].nilai).toEqual({ [k1.id]: 1, [k2.id]: 1 });

      const resAlt2 = await postAlternatif(
        req("POST", "/api/alternatif", { nama: "A2" }),
      );
      expect(resAlt2.status).toBe(201);
      const alt2 = (await resAlt2.json()).alternatif;
      expect(alt2.nilai).toEqual({ [k1.id]: 1, [k2.id]: 1 });

      const urutanK = await h.client.execute(
        "select urutan from kriteria order by urutan",
      );
      expect(urutanK.rows.map((r) => Number(r.urutan))).toEqual([0, 1]);
      const urutanA = await h.client.execute(
        "select urutan from alternatif order by urutan",
      );
      expect(urutanA.rows.map((r) => Number(r.urutan))).toEqual([0, 1]);
    });

    it("POST menolak payload tidak valid dengan 400", async () => {
      const res = await postKriteria(
        req("POST", "/api/kriteria", {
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
            req("POST", "/api/kriteria", {
              kode: "C1",
              nama: "Lama",
              bobot: 40,
              tipe: "benefit",
            }),
          )
        ).json()
      ).kriteria;

      const res = await ubahKriteria(
        req("PATCH", `/api/kriteria/${dibuat.id}`, {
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

      const state = await bacaState(h.db);
      expect(state.kriteria[0]).toMatchObject({ nama: "Baru", tipe: "cost" });

      const tidakAda = await ubahKriteria(
        req("PATCH", `/api/kriteria/${idK(99)}`, { nama: "X" }),
        params(idK(99)),
      );
      expect(tidakAda.status).toBe(404);
    });

    it("DELETE menghapus kriteria beserta baris nilainya dan 404 bila tidak ada", async () => {
      const k1 = (
        await (
          await postKriteria(
            req("POST", "/api/kriteria", {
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
            req("POST", "/api/kriteria", {
              kode: "C2",
              nama: "K2",
              bobot: 50,
              tipe: "cost",
            }),
          )
        ).json()
      ).kriteria;
      await postAlternatif(req("POST", "/api/alternatif", { nama: "A1" }));

      expect(await jumlahBaris(h, "nilai")).toBe(2);

      const res = await hapusKriteria(
        req("DELETE", `/api/kriteria/${k1.id}`),
        params(k1.id),
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });

      expect(await jumlahBaris(h, "nilai")).toBe(1);
      const sisa = await h.client.execute(
        `select count(*) as n from nilai where kriteria_id = '${k1.id}'`,
      );
      expect(Number(sisa.rows[0].n)).toBe(0);

      const state = await bacaState(h.db);
      expect(state.kriteria.map((k) => k.id)).toEqual([k2.id]);
      expect(state.alternatif[0].nilai).toEqual({ [k2.id]: 1 });

      const lagi = await hapusKriteria(
        req("DELETE", `/api/kriteria/${k1.id}`),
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
            req("POST", "/api/kriteria", {
              kode: "C1",
              nama: "K1",
              bobot: 100,
              tipe: "benefit",
            }),
          )
        ).json()
      ).kriteria;

      const resPost = await postAlternatif(
        req("POST", "/api/alternatif", { nama: "A1" }),
      );
      expect(resPost.status).toBe(201);
      const alt = (await resPost.json()).alternatif;
      expect(alt.nilai).toEqual({ [k1.id]: 1 });

      const resGet = await getAlternatif();
      expect(resGet.status).toBe(200);
      expect((await resGet.json()).alternatif).toHaveLength(1);

      const resPatch = await ubahAlternatif(
        req("PATCH", `/api/alternatif/${alt.id}`, { nama: "A1 Baru" }),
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
        req("DELETE", `/api/alternatif/${alt.id}`),
        params(alt.id),
      );
      expect(resDelete.status).toBe(200);
      expect(await resDelete.json()).toEqual({ ok: true });
      expect(await jumlahBaris(h, "nilai")).toBe(0);
      expect((await bacaState(h.db)).alternatif).toEqual([]);

      const lagi = await hapusAlternatif(
        req("DELETE", `/api/alternatif/${alt.id}`),
        params(alt.id),
      );
      expect(lagi.status).toBe(404);

      const patchHilang = await ubahAlternatif(
        req("PATCH", `/api/alternatif/${alt.id}`, { nama: "X" }),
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
            req("POST", "/api/kriteria", {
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
            req("POST", "/api/kriteria", {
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
          await postAlternatif(req("POST", "/api/alternatif", { nama: "A1" }))
        ).json()
      ).alternatif;

      const res = await putNilai(
        req("PUT", "/api/nilai", {
          alternatifId: alt.id,
          nilai: { [k1.id]: 4, [k2.id]: 2 },
        }),
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });

      const state = await bacaState(h.db);
      expect(state.alternatif[0].nilai).toEqual({ [k1.id]: 4, [k2.id]: 2 });
      expect(await jumlahBaris(h, "nilai")).toBe(2);
    });

    it("PUT menolak key yang kurang, key asing, dan alternatif tak dikenal", async () => {
      const k1 = (
        await (
          await postKriteria(
            req("POST", "/api/kriteria", {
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
          await postAlternatif(req("POST", "/api/alternatif", { nama: "A1" }))
        ).json()
      ).alternatif;

      const kurang = await putNilai(
        req("PUT", "/api/nilai", { alternatifId: alt.id, nilai: {} }),
      );
      expect(kurang.status).toBe(400);
      expect((await kurang.json()).error.kode).toBe("VALIDASI");

      const asing = await putNilai(
        req("PUT", "/api/nilai", {
          alternatifId: alt.id,
          nilai: { [k1.id]: 2, [idK(77)]: 3 },
        }),
      );
      expect(asing.status).toBe(400);

      const tidakAda = await putNilai(
        req("PUT", "/api/nilai", {
          alternatifId: idA(77),
          nilai: { [k1.id]: 2 },
        }),
      );
      expect(tidakAda.status).toBe(404);

      const state = await bacaState(h.db);
      expect(state.alternatif[0].nilai).toEqual({ [k1.id]: 1 });
    });
  });

  describe("state dan perhitungan", () => {
    it("PUT /api/state menyimpan state golden dan mengembalikan hasil SAW", async () => {
      const state = stateGolden();

      const res = await putState(
        req("PUT", "/api/state", state),
      );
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

      expect(await bacaState(h.db)).toEqual(state);

      const resHasil = await getHasil();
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
        req("GET", `/api/hasil/${body.perhitunganId}`),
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
        req("GET", `/api/hasil/${idK(99)}`),
        params(idK(99)),
      );
      expect(tidakAda.status).toBe(404);
    });

    it("PUT /api/state menolak data tidak valid dengan 400 tanpa menyimpan apa pun", async () => {
      const state = stateGolden();
      state.kriteria[0].bobot = 101;

      const res = await putState(req("PUT", "/api/state", state));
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
          headers: { "content-type": "application/json" },
          body: "{bukan json",
        }),
      );
      expect(resRusak.status).toBe(400);
      expect((await resRusak.json()).error.kode).toBe("FORMAT");
    });

    it("POST /api/hitung-saw menghitung, menyimpan snapshot, dan mendukung simpan:false", async () => {
      const state = stateGolden();
      await tulisState(state, h.db);

      const res = await hitungSaw(req("POST", "/api/hitung-saw", {}));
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

      const tanpaBody = await hitungSaw(req("POST", "/api/hitung-saw"));
      expect(tanpaBody.status).toBe(200);
      expect(typeof (await tanpaBody.json()).perhitunganId).toBe("string");
      expect(await jumlahBaris(h, "perhitungan")).toBe(2);

      const tanpaSimpan = await hitungSaw(
        req("POST", "/api/hitung-saw", { simpan: false }),
      );
      expect(tanpaSimpan.status).toBe(200);
      const bodyTanpaSimpan = await tanpaSimpan.json();
      expect(bodyTanpaSimpan.perhitunganId).toBeNull();
      expect(bodyTanpaSimpan.hasil.peringkat[0].nama).toBe("A2");
      expect(await jumlahBaris(h, "perhitungan")).toBe(2);

      const bodySalah = await hitungSaw(
        req("POST", "/api/hitung-saw", { simpan: "ya" }),
      );
      expect(bodySalah.status).toBe(400);
    });

    it("POST /api/hitung-saw tetap 200 untuk state kosong", async () => {
      const res = await hitungSaw(req("POST", "/api/hitung-saw", {}));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.hasil.peringkat).toEqual([]);
      expect(body.hasil.totalBobot).toBe(0);
      expect(body.audit.warnCount).toBeGreaterThan(0);
      expect(typeof body.perhitunganId).toBe("string");
    });

    it("POST /api/data/kosongkan mengosongkan seluruh tabel", async () => {
      await putState(req("PUT", "/api/state", stateGolden()));
      expect(await jumlahBaris(h, "perhitungan")).toBe(1);
      const versiAwal = (await bacaStateTerversi(h.db)).versi;

      const res = await kosongkan(req("POST", "/api/data/kosongkan"));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, versi: versiAwal + 1 });

      for (const tabel of [
        "kriteria",
        "alternatif",
        "nilai",
        "perhitungan",
        "perhitungan_detail",
      ]) {
        expect(await jumlahBaris(h, tabel), tabel).toBe(0);
      }
      expect((await (await getKriteria()).json()).kriteria).toEqual([]);
      expect((await (await getAlternatif()).json()).alternatif).toEqual([]);
      expect((await (await getHasil()).json()).hasil).toEqual([]);
    });

    it("PUT /api/state menolak versi basi dengan 409 lalu menerima versi terbaru", async () => {
      const state1 = stateGolden();
      const versiAwal = (await bacaStateTerversi(h.db)).versi;

      const res1 = await putState(
        req("PUT", "/api/state", state1, {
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
        req("PUT", "/api/state", state2, {
          "x-state-version": String(versiAwal),
        }),
      );
      expect(basi.status).toBe(409);
      const bodyBasi = await basi.json();
      expect(bodyBasi.error.kode).toBe("KONFLIK");
      expect(bodyBasi.versi).toBe(versiAwal + 1);
      expect(await bacaState(h.db)).toEqual(state1);
      expect((await (await getHasil()).json()).hasil).toHaveLength(1);

      const res2 = await putState(
        req("PUT", "/api/state", state2, {
          "x-state-version": String(versiAwal + 1),
        }),
      );
      expect(res2.status).toBe(200);
      const body2 = await res2.json();
      expect(body2.versi).toBe(versiAwal + 2);
      expect(await bacaState(h.db)).toEqual(state2);
      expect((await (await getHasil()).json()).hasil).toHaveLength(2);

      const headerSalah = await putState(
        req("PUT", "/api/state", state2, { "x-state-version": "abc" }),
      );
      expect(headerSalah.status).toBe(400);
      expect((await headerSalah.json()).error.kode).toBe("VALIDASI");
    });

    it("POST /api/data/kosongkan menolak versi basi dengan 409 tanpa menghapus data", async () => {
      const state = stateGolden();
      const versiAwal = (await bacaStateTerversi(h.db)).versi;
      await putState(
        req("PUT", "/api/state", state, {
          "x-state-version": String(versiAwal),
        }),
      );

      const basi = await kosongkan(
        req("POST", "/api/data/kosongkan", undefined, {
          "x-state-version": String(versiAwal),
        }),
      );
      expect(basi.status).toBe(409);
      const bodyBasi = await basi.json();
      expect(bodyBasi.error.kode).toBe("KONFLIK");
      expect(bodyBasi.versi).toBe(versiAwal + 1);
      expect(await bacaState(h.db)).toEqual(state);

      const ok = await kosongkan(
        req("POST", "/api/data/kosongkan", undefined, {
          "x-state-version": String(versiAwal + 1),
        }),
      );
      expect(ok.status).toBe(200);
      expect(await ok.json()).toEqual({ ok: true, versi: versiAwal + 2 });
      expect(await bacaState(h.db)).toEqual({ kriteria: [], alternatif: [] });
    });
  });
});
