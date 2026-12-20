import { describe, expect, it } from "vitest";
import { skemaState } from "@/lib/validasi";

const ID = {
  c1: "11111111-1111-4111-8111-111111111111",
  c2: "22222222-2222-4222-8222-222222222222",
  a1: "33333333-3333-4333-8333-333333333333",
  a2: "44444444-4444-4444-8444-444444444444",
};

function stateValid() {
  return {
    kriteria: [
      { id: ID.c1, kode: "C1", nama: "Kriteria 1", bobot: 60, tipe: "benefit" },
      { id: ID.c2, kode: "C2", nama: "Kriteria 2", bobot: 40, tipe: "cost" },
    ],
    alternatif: [
      { id: ID.a1, nama: "A1", nilai: { [ID.c1]: 3, [ID.c2]: 4 } },
      { id: ID.a2, nama: "A2", nilai: { [ID.c1]: 5, [ID.c2]: 2 } },
    ],
  };
}

describe("skemaState", () => {
  it("menerima state valid", () => {
    const state = stateValid();
    const hasil = skemaState.safeParse(state);

    expect(hasil.success).toBe(true);
    if (hasil.success) {
      expect(hasil.data).toEqual(state);
    }
  });

  it("menerima state kosong", () => {
    expect(skemaState.safeParse({ kriteria: [], alternatif: [] }).success).toBe(true);
  });

  it("menerima alternatif tanpa kriteria dengan nilai kosong", () => {
    const hasil = skemaState.safeParse({
      kriteria: [],
      alternatif: [{ id: ID.a1, nama: "A1", nilai: {} }],
    });

    expect(hasil.success).toBe(true);
  });

  it("menolak bobot di atas 100 atau negatif", () => {
    const atas = stateValid();
    atas.kriteria[0].bobot = 101;
    expect(skemaState.safeParse(atas).success).toBe(false);

    const bawah = stateValid();
    bawah.kriteria[0].bobot = -1;
    expect(skemaState.safeParse(bawah).success).toBe(false);
  });

  it("menolak tipe dengan huruf besar", () => {
    const state = stateValid();
    (state.kriteria[0] as { tipe: string }).tipe = "Benefit";

    expect(skemaState.safeParse(state).success).toBe(false);
  });

  it("menolak id kriteria duplikat", () => {
    const state = stateValid();
    state.kriteria[1].id = ID.c1;

    expect(skemaState.safeParse(state).success).toBe(false);
  });

  it("menolak id alternatif duplikat", () => {
    const state = stateValid();
    state.alternatif[1].id = ID.a1;

    expect(skemaState.safeParse(state).success).toBe(false);
  });

  it("menolak id yang bukan uuid", () => {
    const state = stateValid();
    state.kriteria[0].id = "c1";

    expect(skemaState.safeParse(state).success).toBe(false);
  });

  it("menolak nilai yang kehilangan salah satu key kriteria", () => {
    const state = stateValid();
    delete (state.alternatif[0].nilai as Record<string, number>)[ID.c2];

    expect(skemaState.safeParse(state).success).toBe(false);
  });

  it("menolak nilai dengan key kriteria yang tidak dikenal", () => {
    const state = stateValid();
    (state.alternatif[0].nilai as Record<string, number>)[ID.c1 + "x"] = 1;

    expect(skemaState.safeParse(state).success).toBe(false);
  });

  it("menolak nilai NaN dan Infinity", () => {
    const nan = stateValid();
    nan.alternatif[0].nilai[ID.c1] = Number.NaN;
    expect(skemaState.safeParse(nan).success).toBe(false);

    const inf = stateValid();
    inf.alternatif[0].nilai[ID.c1] = Number.POSITIVE_INFINITY;
    expect(skemaState.safeParse(inf).success).toBe(false);
  });

  it("menolak kode kosong atau terlalu panjang dan nama terlalu panjang", () => {
    const kodeKosong = stateValid();
    kodeKosong.kriteria[0].kode = "";
    expect(skemaState.safeParse(kodeKosong).success).toBe(false);

    const kodePanjang = stateValid();
    kodePanjang.kriteria[0].kode = "C".repeat(21);
    expect(skemaState.safeParse(kodePanjang).success).toBe(false);

    const namaPanjang = stateValid();
    namaPanjang.kriteria[0].nama = "N".repeat(121);
    expect(skemaState.safeParse(namaPanjang).success).toBe(false);

    const namaAltPanjang = stateValid();
    namaAltPanjang.alternatif[0].nama = "A".repeat(121);
    expect(skemaState.safeParse(namaAltPanjang).success).toBe(false);
  });

  it("menolak lebih dari 100 kriteria dan lebih dari 500 alternatif", () => {
    const kriteria = Array.from({ length: 101 }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      kode: `C${i + 1}`,
      nama: `Kriteria ${i + 1}`,
      bobot: 1,
      tipe: "benefit",
    }));
    expect(skemaState.safeParse({ kriteria, alternatif: [] }).success).toBe(false);

    const alternatif = Array.from({ length: 501 }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      nama: `A${i + 1}`,
      nilai: {},
    }));
    expect(skemaState.safeParse({ kriteria: [], alternatif }).success).toBe(false);
  });

  it("menerima batas 100 kriteria", () => {
    const kriteria = Array.from({ length: 100 }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      kode: `C${i + 1}`,
      nama: `Kriteria ${i + 1}`,
      bobot: 1,
      tipe: "benefit",
    }));

    expect(skemaState.safeParse({ kriteria, alternatif: [] }).success).toBe(true);
  });

  it("menerima batas 500 alternatif", () => {
    const alternatif = Array.from({ length: 500 }, (_, i) => ({
      id: `10000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      nama: `A${i + 1}`,
      nilai: {},
    }));

    expect(skemaState.safeParse({ kriteria: [], alternatif }).success).toBe(true);
  });
});
