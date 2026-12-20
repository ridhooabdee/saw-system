import { describe, expect, it } from "vitest";
import { hitungSAW, type AlternatifInput, type KriteriaInput } from "@/lib/saw";
import { ALTERNATIF_BEASISWA, KRITERIA_BEASISWA } from "./fixtures/beasiswa";

describe("hitungSAW", () => {
  it("menghasilkan peringkat dan nilai Vi yang sama dengan data contoh desain", () => {
    const hasil = hitungSAW(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA);

    expect(hasil.totalBobot).toBe(100);
    expect(hasil.peringkat.map((h) => h.nama)).toEqual(["A2", "A5", "A1", "A4", "A3"]);
    expect(hasil.peringkat[0].vi).toBeCloseTo(0.6833, 4);
    expect(hasil.peringkat[1].vi).toBeCloseTo(0.6642, 4);
    expect(hasil.peringkat[2].vi).toBeCloseTo(0.6183, 4);
    expect(hasil.peringkat[3].vi).toBeCloseTo(0.575, 4);
    expect(hasil.peringkat[4].vi).toBeCloseTo(0.5708, 4);
  });

  it("memberi peringkat 1..n sesuai urutan Vi menurun pada daftar hasil", () => {
    const hasil = hitungSAW(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA);

    expect(hasil.hasil.map((h) => h.nama)).toEqual(["A1", "A2", "A3", "A4", "A5"]);
    expect(hasil.hasil.find((h) => h.nama === "A2")?.peringkat).toBe(1);
    expect(hasil.hasil.find((h) => h.nama === "A5")?.peringkat).toBe(2);
    expect(hasil.hasil.find((h) => h.nama === "A3")?.peringkat).toBe(5);
  });

  it("menyimpan statistik max dan min per kriteria", () => {
    const hasil = hitungSAW(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA);

    expect(hasil.kolom.c1).toEqual({ max: 4, min: 1 });
    expect(hasil.kolom.c7).toEqual({ max: 3, min: 1 });
  });

  it("menormalisasi kriteria cost dengan min dibagi nilai", () => {
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Biaya", bobot: 100, tipe: "cost" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: 10 } },
      { id: "a2", nama: "A2", nilai: { c1: 20 } },
      { id: "a3", nama: "A3", nilai: { c1: 40 } },
    ];

    const hasil = hitungSAW(kriteria, alternatif);

    expect(hasil.kolom.c1).toEqual({ max: 40, min: 10 });
    expect(hasil.hasil.map((h) => h.r.c1)).toEqual([1, 0.5, 0.25]);
    expect(hasil.hasil.map((h) => h.vi)).toEqual([1, 0.5, 0.25]);
    expect(hasil.peringkat.map((h) => h.nama)).toEqual(["A1", "A2", "A3"]);
  });

  it("mengabaikan nilai nol saat menghitung min kriteria cost", () => {
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Biaya", bobot: 100, tipe: "cost" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: 0 } },
      { id: "a2", nama: "A2", nilai: { c1: 10 } },
      { id: "a3", nama: "A3", nilai: { c1: 20 } },
    ];

    const hasil = hitungSAW(kriteria, alternatif);

    expect(hasil.kolom.c1).toEqual({ max: 20, min: 10 });
    expect(hasil.hasil.map((h) => h.r.c1)).toEqual([0, 1, 0.5]);
    expect(hasil.hasil[0].vi).toBe(0);
  });

  it("menghasilkan r = 0 tanpa NaN saat seluruh nilai cost nol", () => {
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Biaya", bobot: 100, tipe: "cost" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: 0 } },
      { id: "a2", nama: "A2", nilai: { c1: 0 } },
    ];

    const hasil = hitungSAW(kriteria, alternatif);

    expect(hasil.kolom.c1).toEqual({ max: 0, min: 0 });
    for (const h of hasil.hasil) {
      expect(h.r.c1).toBe(0);
      expect(h.vi).toBe(0);
      expect(Number.isNaN(h.vi)).toBe(false);
    }
  });

  it("menghasilkan r = 0 saat nilai maksimum benefit nol", () => {
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Nilai", bobot: 100, tipe: "benefit" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: 0 } },
      { id: "a2", nama: "A2", nilai: { c1: 0 } },
    ];

    const hasil = hitungSAW(kriteria, alternatif);

    expect(hasil.hasil.map((h) => h.r.c1)).toEqual([0, 0]);
  });

  it("tetap menghitung saat total bobot tidak 100", () => {
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Nilai", bobot: 50, tipe: "benefit" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: 10 } },
      { id: "a2", nama: "A2", nilai: { c1: 5 } },
    ];

    const hasil = hitungSAW(kriteria, alternatif);

    expect(hasil.totalBobot).toBe(50);
    expect(hasil.hasil.map((h) => h.vi)).toEqual([0.5, 0.25]);
  });

  it("menangani daftar kriteria kosong tanpa error", () => {
    const hasil = hitungSAW([], ALTERNATIF_BEASISWA);

    expect(hasil.totalBobot).toBe(0);
    expect(hasil.kolom).toEqual({});
    expect(hasil.hasil).toHaveLength(5);
    expect(hasil.hasil.every((h) => h.vi === 0)).toBe(true);
    expect(hasil.peringkat.map((h) => h.nama)).toEqual(["A1", "A2", "A3", "A4", "A5"]);
    expect(hasil.peringkat.map((h) => h.peringkat)).toEqual([1, 2, 3, 4, 5]);
  });

  it("menangani daftar alternatif kosong tanpa error", () => {
    const hasil = hitungSAW(KRITERIA_BEASISWA, []);

    expect(hasil.totalBobot).toBe(100);
    expect(hasil.hasil).toEqual([]);
    expect(hasil.peringkat).toEqual([]);
  });

  it("mempertahankan urutan input untuk nilai Vi yang seri", () => {
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Nilai", bobot: 100, tipe: "benefit" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "Pertama", nilai: { c1: 5 } },
      { id: "a2", nama: "Kedua", nilai: { c1: 5 } },
      { id: "a3", nama: "Ketiga", nilai: { c1: 5 } },
    ];

    const hasil = hitungSAW(kriteria, alternatif);

    expect(hasil.peringkat.map((h) => h.nama)).toEqual(["Pertama", "Kedua", "Ketiga"]);
    expect(hasil.peringkat.map((h) => h.peringkat)).toEqual([1, 2, 3]);
  });

  it("tidak menghasilkan NaN untuk nilai negatif", () => {
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Benefit", bobot: 50, tipe: "benefit" },
      { id: "c2", kode: "C2", nama: "Cost", bobot: 50, tipe: "cost" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: -5, c2: -2 } },
      { id: "a2", nama: "A2", nilai: { c1: 10, c2: 4 } },
    ];

    const hasil = hitungSAW(kriteria, alternatif);

    expect(hasil.hasil[0].r.c1).toBeCloseTo(-0.5, 4);
    expect(hasil.hasil[0].r.c2).toBe(0);
    for (const h of hasil.hasil) {
      expect(Number.isFinite(h.vi)).toBe(true);
    }
  });
});
