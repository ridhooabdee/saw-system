import { describe, expect, it } from "vitest";
import { auditData } from "@/lib/audit";
import type { AlternatifInput, KriteriaInput } from "@/lib/saw";

function kriteria(partial: Partial<KriteriaInput> = {}): KriteriaInput {
  return { id: "c1", kode: "C1", nama: "Kriteria 1", bobot: 100, tipe: "benefit", ...partial };
}

function alternatif(id: string, nama: string, nilai: Record<string, number>): AlternatifInput {
  return { id, nama, nilai };
}

describe("auditData", () => {
  it("memberi peringatan saat belum ada kriteria", () => {
    const hasil = auditData([], [alternatif("a1", "A1", {}), alternatif("a2", "A2", {})], 0);

    expect(hasil.items[0]).toEqual({
      status: "warn",
      title: "Belum ada kriteria",
      desc: "Tambahkan minimal 1 kriteria di menu Kriteria & Bobot.",
    });
    expect(hasil.warnCount).toBe(1);
    expect(hasil.okCount).toBe(1);
  });

  it("menandai total bobot 100% sebagai valid", () => {
    const hasil = auditData(
      [kriteria({ bobot: 60 }), kriteria({ id: "c2", kode: "C2", bobot: 40 })],
      [alternatif("a1", "A1", { c1: 1, c2: 1 }), alternatif("a2", "A2", { c1: 2, c2: 2 })],
      100,
    );

    expect(hasil.items).toContainEqual({
      status: "ok",
      title: "Total Bobot Valid (100%)",
      desc: "Jumlah seluruh bobot kriteria sudah tepat 100%.",
    });
  });

  it("memberi peringatan saat total bobot bukan 100%", () => {
    const hasil = auditData(
      [kriteria({ bobot: 80 })],
      [alternatif("a1", "A1", { c1: 1 }), alternatif("a2", "A2", { c1: 2 })],
      80,
    );

    expect(hasil.items).toContainEqual({
      status: "warn",
      title: "Total Bobot Tidak 100% (80%)",
      desc: "Selisih 20.0% dari nilai ideal 100%. Sesuaikan di menu Kriteria & Bobot.",
    });
  });

  it("membulatkan total bobot ke 2 desimal sebelum memeriksa 100%", () => {
    const hasil = auditData(
      [kriteria({ bobot: 99.999 })],
      [alternatif("a1", "A1", { c1: 1 }), alternatif("a2", "A2", { c1: 2 })],
      99.999,
    );

    expect(hasil.items.some((i) => i.title === "Total Bobot Valid (100%)")).toBe(true);
  });

  it("memperingatkan jumlah alternatif kurang dari 2", () => {
    const hasil = auditData([kriteria()], [alternatif("a1", "A1", { c1: 1 })], 100);

    expect(hasil.items).toContainEqual({
      status: "warn",
      title: "Jumlah Alternatif Kurang",
      desc: "Minimal diperlukan 2 alternatif untuk melakukan perbandingan peringkat SAW.",
    });
  });

  it("menandai jumlah alternatif memadai", () => {
    const hasil = auditData(
      [kriteria()],
      [alternatif("a1", "A1", { c1: 1 }), alternatif("a2", "A2", { c1: 2 })],
      100,
    );

    expect(hasil.items).toContainEqual({
      status: "ok",
      title: "Jumlah Alternatif Memadai (2)",
      desc: "Alternatif siap dibandingkan dan diranking.",
    });
  });

  it("memperingatkan nilai nol atau kosong pada kriteria cost", () => {
    const hasil = auditData(
      [kriteria({ tipe: "cost" })],
      [alternatif("a1", "A1", { c1: 0 }), alternatif("a2", "A2", {})],
      100,
    );

    expect(hasil.items).toContainEqual({
      status: "warn",
      title: "Nilai Nol/Kosong pada Kriteria Cost (C1 - A1)",
      desc: "Rumus Cost (min/x) tidak dapat membagi dengan 0. Nilai normalisasi sementara dianggap 0.",
    });
    expect(hasil.items).toContainEqual({
      status: "warn",
      title: "Nilai Nol/Kosong pada Kriteria Cost (C1 - A2)",
      desc: "Rumus Cost (min/x) tidak dapat membagi dengan 0. Nilai normalisasi sementara dianggap 0.",
    });
    expect(hasil.warnCount).toBe(2);
  });

  it("menandai nilai kriteria cost valid bila semuanya positif", () => {
    const hasil = auditData(
      [kriteria({ tipe: "cost" })],
      [alternatif("a1", "A1", { c1: 1 }), alternatif("a2", "A2", { c1: 2 })],
      100,
    );

    expect(hasil.items).toContainEqual({
      status: "ok",
      title: "Semua Nilai Kriteria Cost Valid",
      desc: "Tidak ditemukan nilai nol atau kosong pada kriteria Cost.",
    });
  });

  it("tidak menambahkan item cost valid bila tidak ada kriteria cost", () => {
    const hasil = auditData(
      [kriteria({ tipe: "benefit" })],
      [alternatif("a1", "A1", { c1: 1 }), alternatif("a2", "A2", { c1: 2 })],
      100,
    );

    expect(hasil.items.some((i) => i.title === "Semua Nilai Kriteria Cost Valid")).toBe(false);
  });

  it("memperingatkan nilai negatif", () => {
    const hasil = auditData(
      [kriteria()],
      [alternatif("a1", "A1", { c1: -1 }), alternatif("a2", "A2", { c1: 2 })],
      100,
    );

    expect(hasil.items).toContainEqual({
      status: "warn",
      title: "Nilai Negatif (C1 - A1)",
      desc: "Skor SAW sebaiknya bernilai positif.",
    });
  });

  it("memperingatkan kode kriteria duplikat tanpa memandang huruf besar dan spasi", () => {
    const hasil = auditData(
      [
        kriteria({ kode: "C1", bobot: 50 }),
        kriteria({ id: "c2", kode: " c1 ", bobot: 50 }),
      ],
      [alternatif("a1", "A1", { c1: 1, c2: 1 }), alternatif("a2", "A2", { c1: 2, c2: 2 })],
      100,
    );

    expect(hasil.items).toContainEqual({
      status: "warn",
      title: "Kode Kriteria Duplikat",
      desc: "Terdapat kode kriteria yang sama. Gunakan kode unik (C1, C2, dst.).",
    });
  });

  it("menandai kode kriteria unik", () => {
    const hasil = auditData(
      [kriteria({ kode: "C1", bobot: 50 }), kriteria({ id: "c2", kode: "C2", bobot: 50 })],
      [alternatif("a1", "A1", { c1: 1, c2: 1 }), alternatif("a2", "A2", { c1: 2, c2: 2 })],
      100,
    );

    expect(hasil.items).toContainEqual({
      status: "ok",
      title: "Kode Kriteria Unik",
      desc: "Seluruh kode kriteria tidak ada yang duplikat.",
    });
  });

  it("menghitung okCount dan warnCount sesuai daftar item", () => {
    const hasil = auditData(
      [kriteria({ bobot: 80 })],
      [alternatif("a1", "A1", { c1: 1 })],
      80,
    );

    expect(hasil.okCount).toBe(hasil.items.filter((i) => i.status === "ok").length);
    expect(hasil.warnCount).toBe(hasil.items.filter((i) => i.status === "warn").length);
    expect(hasil.okCount + hasil.warnCount).toBe(hasil.items.length);
  });
});
