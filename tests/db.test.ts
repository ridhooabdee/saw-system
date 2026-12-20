import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auditData } from "@/lib/audit";
import { hitungSAW, type AlternatifInput, type KriteriaInput } from "@/lib/saw";
import {
  bacaHasil,
  bacaHasilById,
  bacaHasilTerbaru,
  bacaState,
  kosongkanData,
  pangkasRiwayat,
  simpanPerhitungan,
  tulisState,
} from "@/db/queries";
import { ALTERNATIF_BEASISWA, KRITERIA_BEASISWA } from "./fixtures/beasiswa";
import { buatDbUji, type DbUji } from "./db-helper";

const jeda = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

describe("query database", () => {
  let h: DbUji;

  beforeEach(async () => {
    h = await buatDbUji();
  });

  afterEach(async () => {
    await h.tutup();
  });

  it("mengembalikan state kosong pada database baru", async () => {
    expect(await bacaState(h.db)).toEqual({ kriteria: [], alternatif: [] });
  });

  it("menyimpan lalu membaca kembali state sesuai urutan", async () => {
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Kriteria 1", bobot: 40, tipe: "benefit" },
      { id: "c2", kode: "C2", nama: "Kriteria 2", bobot: 60, tipe: "cost" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: 3, c2: 4 } },
      { id: "a2", nama: "A2", nilai: { c1: 5, c2: 2 } },
    ];

    await tulisState({ kriteria, alternatif }, h.db);

    expect(await bacaState(h.db)).toEqual({ kriteria, alternatif });
  });

  it("menimpa seluruh state pada penulisan kedua tanpa duplikat", async () => {
    await tulisState(
      {
        kriteria: [{ id: "c1", kode: "C1", nama: "Lama", bobot: 100, tipe: "benefit" }],
        alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 1 } }],
      },
      h.db,
    );

    const baru = {
      kriteria: [{ id: "c9", kode: "C9", nama: "Baru", bobot: 100, tipe: "cost" as const }],
      alternatif: [
        { id: "a8", nama: "A8", nilai: { c9: 2 } },
        { id: "a9", nama: "A9", nilai: { c9: 3 } },
      ],
    };
    await tulisState(baru, h.db);

    expect(await bacaState(h.db)).toEqual(baru);
    const hitungK = await h.client.execute("select count(*) as n from kriteria");
    const hitungA = await h.client.execute("select count(*) as n from alternatif");
    const hitungN = await h.client.execute("select count(*) as n from nilai");
    expect(Number(hitungK.rows[0].n)).toBe(1);
    expect(Number(hitungA.rows[0].n)).toBe(2);
    expect(Number(hitungN.rows[0].n)).toBe(2);
  });

  it("menghapus baris nilai milik kriteria yang dihapus lewat tulisState", async () => {
    await tulisState(
      {
        kriteria: [
          { id: "c1", kode: "C1", nama: "Tetap", bobot: 50, tipe: "benefit" },
          { id: "c2", kode: "C2", nama: "Dihapus", bobot: 50, tipe: "cost" },
        ],
        alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 1, c2: 2 } }],
      },
      h.db,
    );

    await tulisState(
      {
        kriteria: [{ id: "c1", kode: "C1", nama: "Tetap", bobot: 100, tipe: "benefit" }],
        alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 1 } }],
      },
      h.db,
    );

    const sisa = await h.client.execute(
      "select count(*) as n from nilai where kriteria_id = 'c2'",
    );
    expect(Number(sisa.rows[0].n)).toBe(0);
    expect(await bacaState(h.db)).toEqual({
      kriteria: [{ id: "c1", kode: "C1", nama: "Tetap", bobot: 100, tipe: "benefit" }],
      alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 1 } }],
    });
  });

  it("menyimpan snapshot perhitungan lalu membacanya kembali", async () => {
    const hasil = hitungSAW(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA);
    const audit = auditData(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA, hasil.totalBobot);

    const id = await simpanPerhitungan(hasil, audit, h.db);
    expect(typeof id).toBe("string");
    expect(id.length).toBeGreaterThan(0);

    const daftar = await bacaHasil(h.db);
    expect(daftar).toHaveLength(1);
    expect(daftar[0]).toMatchObject({
      id,
      totalBobot: 100,
      jumlahAlternatif: 5,
      jumlahKriteria: 8,
      valid: true,
      peringatan: "[]",
    });

    const lengkap = await bacaHasilById(id, h.db);
    expect(lengkap).not.toBeNull();
    expect(lengkap!.ringkasan.id).toBe(id);
    expect(lengkap!.detail).toHaveLength(5);
    expect(lengkap!.detail.map((d) => d.peringkat)).toEqual([1, 2, 3, 4, 5]);
    expect(lengkap!.detail[0]).toMatchObject({
      alternatifId: "a2",
      nama: "A2",
      peringkat: 1,
    });
    expect(lengkap!.detail[0].skorVi).toBeCloseTo(0.6833, 4);
    expect(lengkap!.detail[0].r.c1).toBeCloseTo(1, 6);
    expect(lengkap!.detail[0].w.c1).toBeCloseTo(0.2, 6);

    expect(await bacaHasilById("tidak-ada", h.db)).toBeNull();

    const terbaru = await bacaHasilTerbaru(h.db);
    expect(terbaru?.ringkasan.id).toBe(id);
    expect(terbaru?.detail).toHaveLength(5);
  });

  it("mencatat peringatan audit pada snapshot", async () => {
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Bobot kurang", bobot: 80, tipe: "benefit" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: 1 } },
      { id: "a2", nama: "A2", nilai: { c1: 2 } },
    ];
    const hasil = hitungSAW(kriteria, alternatif);
    const audit = auditData(kriteria, alternatif, hasil.totalBobot);

    const id = await simpanPerhitungan(hasil, audit, h.db);
    const lengkap = await bacaHasilById(id, h.db);

    expect(lengkap?.ringkasan.valid).toBe(false);
    const peringatan = JSON.parse(lengkap!.ringkasan.peringatan) as Array<{
      status: string;
      title: string;
    }>;
    expect(peringatan.length).toBe(audit.warnCount);
    expect(peringatan.some((p) => p.title === "Total Bobot Tidak 100% (80%)")).toBe(true);
  });

  it("mengembalikan null dari bacaHasilTerbaru saat belum ada snapshot", async () => {
    expect(await bacaHasilTerbaru(h.db)).toBeNull();
    expect(await bacaHasil(h.db)).toEqual([]);
  });

  it("memangkas riwayat menyisakan sejumlah snapshot terbaru beserta detailnya", async () => {
    const hasil = hitungSAW(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA);
    const audit = auditData(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA, hasil.totalBobot);

    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      ids.push(await simpanPerhitungan(hasil, audit, h.db));
      await jeda();
    }

    await pangkasRiwayat(2, h.db);

    const daftar = await bacaHasil(h.db);
    expect(daftar).toHaveLength(2);
    expect(daftar.map((d) => d.id).sort()).toEqual([ids[2], ids[3]].sort());

    const detail = await h.client.execute("select count(*) as n from perhitungan_detail");
    expect(Number(detail.rows[0].n)).toBe(10);
  });

  it("mengosongkan seluruh tabel data dan riwayat", async () => {
    await tulisState(
      { kriteria: KRITERIA_BEASISWA, alternatif: ALTERNATIF_BEASISWA },
      h.db,
    );
    const hasil = hitungSAW(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA);
    const audit = auditData(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA, hasil.totalBobot);
    await simpanPerhitungan(hasil, audit, h.db);

    await kosongkanData(h.db);

    for (const tabel of [
      "kriteria",
      "alternatif",
      "nilai",
      "perhitungan",
      "perhitungan_detail",
    ]) {
      const r = await h.client.execute(`select count(*) as n from ${tabel}`);
      expect(Number(r.rows[0].n), tabel).toBe(0);
    }
    expect(await bacaState(h.db)).toEqual({ kriteria: [], alternatif: [] });
    expect(await bacaHasil(h.db)).toEqual([]);
  });
});
