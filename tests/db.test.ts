import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { user } from "@/db/schema";
import { auditData } from "@/lib/audit";
import { hitungSAW, type AlternatifInput, type KriteriaInput } from "@/lib/saw";
import {
  bacaHasil,
  bacaHasilById,
  bacaHasilTerbaru,
  bacaProyekMilik,
  bacaState,
  bacaStateTerversi,
  buatProyek,
  daftarProyek,
  gantiNilaiAlternatif,
  hapusAlternatif,
  hapusKriteria,
  hapusProyek,
  kosongkanData,
  kosongkanDataTerversi,
  pangkasRiwayat,
  pastikanProyekAktif,
  pilihProyek,
  simpanPerhitungan,
  simpanStateTerversi,
  tambahAlternatif,
  tambahKriteria,
  tulisState,
  ubahAlternatif,
  ubahKriteria,
  ubahNamaProyek,
} from "@/db/queries";
import { ALTERNATIF_BEASISWA, KRITERIA_BEASISWA } from "./fixtures/beasiswa";
import { buatDbUji, type DbUji } from "./db-helper";

const jeda = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

async function buatPengguna(
  h: DbUji,
  id: string,
  email = `${id}@uji.local`,
): Promise<string> {
  const sekarang = new Date();
  await h.db.insert(user).values({
    id,
    name: id,
    email,
    emailVerified: true,
    createdAt: sekarang,
    updatedAt: sekarang,
    username: id,
    displayUsername: id,
  });
  return id;
}

async function siapkanProyek(h: DbUji, idPengguna = "u1"): Promise<string> {
  const proyek = await pastikanProyekAktif(idPengguna, h.db);
  return proyek.id;
}

describe("query database", () => {
  let h: DbUji;

  beforeEach(async () => {
    h = await buatDbUji();
    await buatPengguna(h, "u1");
    await buatPengguna(h, "u2");
  });

  afterEach(async () => {
    await h.tutup();
  });

  it("membuat proyek default 'Proyek Pertama' sekali saja dan menyimpannya sebagai proyek aktif", async () => {
    const proyek = await pastikanProyekAktif("u1", h.db);
    expect(proyek.nama).toBe("Proyek Pertama");
    expect(proyek.userId).toBe("u1");

    const lagi = await pastikanProyekAktif("u1", h.db);
    expect(lagi.id).toBe(proyek.id);
    expect(await daftarProyek("u1", h.db)).toHaveLength(1);
    expect(await daftarProyek("u2", h.db)).toHaveLength(0);
  });

  it("mengembalikan state kosong dan versi 0 pada proyek baru", async () => {
    const projectId = await siapkanProyek(h);

    expect(await bacaState(projectId, h.db)).toEqual({
      kriteria: [],
      alternatif: [],
    });
    expect(await bacaStateTerversi(projectId, h.db)).toEqual({
      state: { kriteria: [], alternatif: [] },
      versi: 0,
    });
  });

  it("menaikkan versi state proyek pada tulisState dan kosongkanData", async () => {
    const projectId = await siapkanProyek(h);
    const state = {
      kriteria: [
        { id: "c1", kode: "C1", nama: "K1", bobot: 100, tipe: "benefit" as const },
      ],
      alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 2 } }],
    };
    await tulisState(projectId, state, h.db);
    expect((await bacaStateTerversi(projectId, h.db)).versi).toBe(1);

    await kosongkanData(projectId, h.db);
    expect(await bacaStateTerversi(projectId, h.db)).toEqual({
      state: { kriteria: [], alternatif: [] },
      versi: 2,
    });
  });

  it("mengisolasi state dan versi antar proyek serta antar pengguna", async () => {
    const proyekA = await siapkanProyek(h, "u1");
    const proyekB = await siapkanProyek(h, "u2");
    const stateA = {
      kriteria: [
        { id: "c1", kode: "C1", nama: "K1", bobot: 100, tipe: "benefit" as const },
      ],
      alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 2 } }],
    };
    const stateB = {
      kriteria: [
        { id: "c2", kode: "C2", nama: "K2", bobot: 100, tipe: "cost" as const },
      ],
      alternatif: [{ id: "a2", nama: "A2", nilai: { c2: 7 } }],
    };

    await tulisState(proyekA, stateA, h.db);
    await tulisState(proyekA, stateA, h.db);
    await tulisState(proyekB, stateB, h.db);

    expect(await bacaState(proyekA, h.db)).toEqual(stateA);
    expect(await bacaState(proyekB, h.db)).toEqual(stateB);
    expect((await bacaStateTerversi(proyekA, h.db)).versi).toBe(2);
    expect((await bacaStateTerversi(proyekB, h.db)).versi).toBe(1);
    expect(await bacaProyekMilik("u1", proyekA, h.db)).not.toBeNull();
    expect(await bacaProyekMilik("u2", proyekA, h.db)).toBeNull();
  });

  it("simpanStateTerversi menolak versi basi tanpa mengubah state atau riwayat", async () => {
    const projectId = await siapkanProyek(h);
    const state1 = {
      kriteria: [
        { id: "c1", kode: "C1", nama: "K1", bobot: 100, tipe: "benefit" as const },
      ],
      alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 2 } }],
    };
    const state2 = {
      kriteria: [
        { id: "c1", kode: "C1", nama: "K1", bobot: 100, tipe: "benefit" as const },
      ],
      alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 5 } }],
    };
    const hasil1 = hitungSAW(state1.kriteria, state1.alternatif);
    const audit1 = auditData(state1.kriteria, state1.alternatif, hasil1.totalBobot);
    const hasil2 = hitungSAW(state2.kriteria, state2.alternatif);
    const audit2 = auditData(state2.kriteria, state2.alternatif, hasil2.totalBobot);

    const pertama = await simpanStateTerversi(
      projectId,
      state1,
      hasil1,
      audit1,
      0,
      h.db,
    );
    expect(pertama).toMatchObject({ konflik: false, versi: 1 });
    if (pertama.konflik) throw new Error("tidak diharapkan konflik");
    expect(typeof pertama.perhitunganId).toBe("string");
    expect(await bacaStateTerversi(projectId, h.db)).toEqual({
      state: state1,
      versi: 1,
    });
    expect(await bacaHasil(projectId, h.db)).toHaveLength(1);

    const basi = await simpanStateTerversi(
      projectId,
      state2,
      hasil2,
      audit2,
      0,
      h.db,
    );
    expect(basi).toEqual({ konflik: true, versi: 1 });
    expect(await bacaState(projectId, h.db)).toEqual(state1);
    expect(await bacaHasil(projectId, h.db)).toHaveLength(1);

    const kedua = await simpanStateTerversi(
      projectId,
      state2,
      hasil2,
      audit2,
      1,
      h.db,
    );
    expect(kedua).toMatchObject({ konflik: false, versi: 2 });
    expect(await bacaState(projectId, h.db)).toEqual(state2);
    expect(await bacaHasil(projectId, h.db)).toHaveLength(2);
  });

  it("kosongkanDataTerversi menolak versi basi lalu mengosongkan proyek itu saja", async () => {
    const proyekA = await siapkanProyek(h, "u1");
    const proyekB = await siapkanProyek(h, "u2");
    const stateA = {
      kriteria: [
        { id: "c1", kode: "C1", nama: "K1", bobot: 100, tipe: "benefit" as const },
      ],
      alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 2 } }],
    };
    const stateB = {
      kriteria: [
        { id: "c2", kode: "C2", nama: "K2", bobot: 100, tipe: "benefit" as const },
      ],
      alternatif: [{ id: "a2", nama: "A2", nilai: { c2: 3 } }],
    };
    await tulisState(proyekA, stateA, h.db);
    await tulisState(proyekB, stateB, h.db);
    const hasilA = hitungSAW(stateA.kriteria, stateA.alternatif);
    const auditA = auditData(stateA.kriteria, stateA.alternatif, hasilA.totalBobot);
    const hasilB = hitungSAW(stateB.kriteria, stateB.alternatif);
    const auditB = auditData(stateB.kriteria, stateB.alternatif, hasilB.totalBobot);
    await simpanPerhitungan(proyekA, hasilA, auditA, h.db);
    await simpanPerhitungan(proyekB, hasilB, auditB, h.db);

    expect(await kosongkanDataTerversi(proyekA, 0, h.db)).toEqual({
      konflik: true,
      versi: 1,
    });
    expect(await bacaState(proyekA, h.db)).toEqual(stateA);

    expect(await kosongkanDataTerversi(proyekA, 1, h.db)).toEqual({
      konflik: false,
      versi: 2,
    });
    expect(await bacaState(proyekA, h.db)).toEqual({
      kriteria: [],
      alternatif: [],
    });
    expect(await bacaHasil(proyekA, h.db)).toEqual([]);
    expect(await bacaState(proyekB, h.db)).toEqual(stateB);
    expect(await bacaHasil(proyekB, h.db)).toHaveLength(1);

    const detailB = await h.client.execute(
      "select count(*) as n from perhitungan_detail",
    );
    expect(Number(detailB.rows[0].n)).toBe(1);
  });

  it("operasi CRUD kriteria, alternatif, dan nilai hanya memengaruhi proyeknya", async () => {
    const proyekA = await siapkanProyek(h, "u1");
    const proyekB = await siapkanProyek(h, "u2");

    const k = await tambahKriteria(
      proyekA,
      { kode: "C1", nama: "K1", bobot: 100, tipe: "benefit" },
      h.db,
    );
    expect((await bacaStateTerversi(proyekA, h.db)).versi).toBe(1);
    expect((await bacaStateTerversi(proyekB, h.db)).versi).toBe(0);

    await ubahKriteria(proyekA, k.id, { nama: "K1 Baru" }, h.db);
    expect((await bacaStateTerversi(proyekA, h.db)).versi).toBe(2);
    expect(await ubahKriteria(proyekB, k.id, { nama: "Bocor" }, h.db)).toBeNull();

    const a = await tambahAlternatif(proyekA, { nama: "A1" }, h.db);
    expect(a.nilai).toEqual({ [k.id]: 1 });
    expect((await bacaStateTerversi(proyekA, h.db)).versi).toBe(3);

    expect(await ubahAlternatif(proyekB, a.id, { nama: "Bocor" }, h.db)).toBeNull();
    await ubahAlternatif(proyekA, a.id, { nama: "A1 Baru" }, h.db);
    expect((await bacaStateTerversi(proyekA, h.db)).versi).toBe(4);

    expect(
      await gantiNilaiAlternatif(proyekB, a.id, { [k.id]: 99 }, h.db),
    ).toBe(false);
    await gantiNilaiAlternatif(proyekA, a.id, { [k.id]: 3 }, h.db);
    expect((await bacaStateTerversi(proyekA, h.db)).versi).toBe(5);
    expect(await bacaState(proyekB, h.db)).toEqual({
      kriteria: [],
      alternatif: [],
    });

    expect(await hapusAlternatif(proyekB, a.id, h.db)).toBe(false);
    await hapusAlternatif(proyekA, a.id, h.db);
    expect((await bacaStateTerversi(proyekA, h.db)).versi).toBe(6);

    expect(await hapusKriteria(proyekB, k.id, h.db)).toBe(false);
    await hapusKriteria(proyekA, k.id, h.db);
    expect((await bacaStateTerversi(proyekA, h.db)).versi).toBe(7);
  });

  it("tambah kriteria mengisi nilai satu untuk alternatif pada proyek yang sama saja", async () => {
    const proyekA = await siapkanProyek(h, "u1");
    const proyekB = await siapkanProyek(h, "u2");
    const altA = await tambahAlternatif(proyekA, { nama: "A1" }, h.db);
    const altB = await tambahAlternatif(proyekB, { nama: "B1" }, h.db);

    const k = await tambahKriteria(
      proyekA,
      { kode: "C1", nama: "K1", bobot: 100, tipe: "benefit" },
      h.db,
    );

    expect(await bacaState(proyekA, h.db)).toEqual({
      kriteria: [{ ...k }],
      alternatif: [{ id: altA.id, nama: "A1", nilai: { [k.id]: 1 } }],
    });
    expect(await bacaState(proyekB, h.db)).toEqual({
      kriteria: [],
      alternatif: [{ id: altB.id, nama: "B1", nilai: {} }],
    });
  });

  it("menyimpan lalu membaca kembali state sesuai urutan pada proyek", async () => {
    const projectId = await siapkanProyek(h);
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Kriteria 1", bobot: 40, tipe: "benefit" },
      { id: "c2", kode: "C2", nama: "Kriteria 2", bobot: 60, tipe: "cost" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: 3, c2: 4 } },
      { id: "a2", nama: "A2", nilai: { c1: 5, c2: 2 } },
    ];

    await tulisState(projectId, { kriteria, alternatif }, h.db);

    expect(await bacaState(projectId, h.db)).toEqual({ kriteria, alternatif });
  });

  it("menimpa seluruh state proyek pada penulisan kedua tanpa duplikat", async () => {
    const projectId = await siapkanProyek(h);
    await tulisState(
      projectId,
      {
        kriteria: [
          { id: "c1", kode: "C1", nama: "Lama", bobot: 100, tipe: "benefit" },
        ],
        alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 1 } }],
      },
      h.db,
    );

    const baru = {
      kriteria: [
        { id: "c9", kode: "C9", nama: "Baru", bobot: 100, tipe: "cost" as const },
      ],
      alternatif: [
        { id: "a8", nama: "A8", nilai: { c9: 2 } },
        { id: "a9", nama: "A9", nilai: { c9: 3 } },
      ],
    };
    await tulisState(projectId, baru, h.db);

    expect(await bacaState(projectId, h.db)).toEqual(baru);
    const hitungK = await h.client.execute("select count(*) as n from kriteria");
    const hitungA = await h.client.execute("select count(*) as n from alternatif");
    const hitungN = await h.client.execute("select count(*) as n from nilai");
    expect(Number(hitungK.rows[0].n)).toBe(1);
    expect(Number(hitungA.rows[0].n)).toBe(2);
    expect(Number(hitungN.rows[0].n)).toBe(2);
  });

  it("menghapus baris nilai milik kriteria yang dihapus lewat tulisState", async () => {
    const projectId = await siapkanProyek(h);
    await tulisState(
      projectId,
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
      projectId,
      {
        kriteria: [
          { id: "c1", kode: "C1", nama: "Tetap", bobot: 100, tipe: "benefit" },
        ],
        alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 1 } }],
      },
      h.db,
    );

    const sisa = await h.client.execute(
      "select count(*) as n from nilai where kriteria_id = 'c2'",
    );
    expect(Number(sisa.rows[0].n)).toBe(0);
    expect(await bacaState(projectId, h.db)).toEqual({
      kriteria: [
        { id: "c1", kode: "C1", nama: "Tetap", bobot: 100, tipe: "benefit" },
      ],
      alternatif: [{ id: "a1", nama: "A1", nilai: { c1: 1 } }],
    });
  });

  it("menyimpan snapshot perhitungan lalu membacanya kembali per proyek", async () => {
    const projectId = await siapkanProyek(h);
    const hasil = hitungSAW(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA);
    const audit = auditData(
      KRITERIA_BEASISWA,
      ALTERNATIF_BEASISWA,
      hasil.totalBobot,
    );

    const id = await simpanPerhitungan(projectId, hasil, audit, h.db);
    expect(typeof id).toBe("string");
    expect(id.length).toBeGreaterThan(0);

    const daftar = await bacaHasil(projectId, h.db);
    expect(daftar).toHaveLength(1);
    expect(daftar[0]).toMatchObject({
      id,
      totalBobot: 100,
      jumlahAlternatif: 5,
      jumlahKriteria: 8,
      valid: true,
      peringatan: "[]",
    });

    const lengkap = await bacaHasilById(projectId, id, h.db);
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

    expect(await bacaHasilById(projectId, "tidak-ada", h.db)).toBeNull();

    const terbaru = await bacaHasilTerbaru(projectId, h.db);
    expect(terbaru?.ringkasan.id).toBe(id);
    expect(terbaru?.detail).toHaveLength(5);
  });

  it("mencatat peringatan audit pada snapshot", async () => {
    const projectId = await siapkanProyek(h);
    const kriteria: KriteriaInput[] = [
      { id: "c1", kode: "C1", nama: "Bobot kurang", bobot: 80, tipe: "benefit" },
    ];
    const alternatif: AlternatifInput[] = [
      { id: "a1", nama: "A1", nilai: { c1: 1 } },
      { id: "a2", nama: "A2", nilai: { c1: 2 } },
    ];
    const hasil = hitungSAW(kriteria, alternatif);
    const audit = auditData(kriteria, alternatif, hasil.totalBobot);

    const id = await simpanPerhitungan(projectId, hasil, audit, h.db);
    const lengkap = await bacaHasilById(projectId, id, h.db);

    expect(lengkap?.ringkasan.valid).toBe(false);
    const peringatan = JSON.parse(lengkap!.ringkasan.peringatan) as Array<{
      status: string;
      title: string;
    }>;
    expect(peringatan.length).toBe(audit.warnCount);
    expect(
      peringatan.some((p) => p.title === "Total Bobot Tidak 100% (80%)"),
    ).toBe(true);
  });

  it("mengembalikan null dari bacaHasilTerbaru saat belum ada snapshot", async () => {
    const projectId = await siapkanProyek(h);
    expect(await bacaHasilTerbaru(projectId, h.db)).toBeNull();
    expect(await bacaHasil(projectId, h.db)).toEqual([]);
  });

  it("memangkas riwayat proyek tanpa menghapus riwayat proyek lain", async () => {
    const proyekA = await siapkanProyek(h, "u1");
    const proyekB = await siapkanProyek(h, "u2");
    const hasil = hitungSAW(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA);
    const audit = auditData(
      KRITERIA_BEASISWA,
      ALTERNATIF_BEASISWA,
      hasil.totalBobot,
    );

    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      ids.push(await simpanPerhitungan(proyekA, hasil, audit, h.db));
      await jeda();
    }
    const idB = await simpanPerhitungan(proyekB, hasil, audit, h.db);

    await pangkasRiwayat(proyekA, 2, h.db);

    const daftar = await bacaHasil(proyekA, h.db);
    expect(daftar).toHaveLength(2);
    expect(daftar.map((d) => d.id).sort()).toEqual([ids[2], ids[3]].sort());

    const detailA = await h.client.execute(
      `select count(*) as n from perhitungan_detail
       where perhitungan_id in (select id from perhitungan where project_id = ?)`,
      [proyekA],
    );
    expect(Number(detailA.rows[0].n)).toBe(10);

    expect(await bacaHasil(proyekB, h.db)).toHaveLength(1);
    expect(await bacaHasilById(proyekB, idB, h.db)).not.toBeNull();
    const detailB = await h.client.execute(
      "select count(*) as n from perhitungan_detail where perhitungan_id = ?",
      [idB],
    );
    expect(Number(detailB.rows[0].n)).toBe(5);
  });

  it("mengosongkan seluruh tabel data dan riwayat proyek tanpa menyentuh proyek lain", async () => {
    const proyekA = await siapkanProyek(h, "u1");
    const proyekB = await siapkanProyek(h, "u2");
    await tulisState(
      proyekA,
      { kriteria: KRITERIA_BEASISWA, alternatif: ALTERNATIF_BEASISWA },
      h.db,
    );
    await tulisState(
      proyekB,
      { kriteria: KRITERIA_BEASISWA, alternatif: ALTERNATIF_BEASISWA },
      h.db,
    );
    const hasil = hitungSAW(KRITERIA_BEASISWA, ALTERNATIF_BEASISWA);
    const audit = auditData(
      KRITERIA_BEASISWA,
      ALTERNATIF_BEASISWA,
      hasil.totalBobot,
    );
    await simpanPerhitungan(proyekA, hasil, audit, h.db);
    await simpanPerhitungan(proyekB, hasil, audit, h.db);

    await kosongkanData(proyekA, h.db);

    for (const tabel of [
      "kriteria",
      "alternatif",
      "nilai",
      "perhitungan",
    ]) {
      const r = await h.client.execute(
        `select count(*) as n from ${tabel} where project_id = ?`,
        [proyekA],
      );
      expect(Number(r.rows[0].n), tabel).toBe(0);
    }
    const detailA = await h.client.execute(
      `select count(*) as n from perhitungan_detail
       where perhitungan_id not in (select id from perhitungan where project_id = ?)`,
      [proyekB],
    );
    expect(Number(detailA.rows[0].n)).toBe(0);

    expect(await bacaState(proyekA, h.db)).toEqual({
      kriteria: [],
      alternatif: [],
    });
    expect(await bacaHasil(proyekA, h.db)).toEqual([]);
    expect(await bacaState(proyekB, h.db)).toEqual({
      kriteria: KRITERIA_BEASISWA,
      alternatif: ALTERNATIF_BEASISWA,
    });
    expect(await bacaHasil(proyekB, h.db)).toHaveLength(1);
  });
});

describe("manajemen proyek", () => {
  let h: DbUji;

  beforeEach(async () => {
    h = await buatDbUji();
    await buatPengguna(h, "u1");
    await buatPengguna(h, "u2");
  });

  afterEach(async () => {
    await h.tutup();
  });

  it("membuat, memilih, mengubah nama, dan mendaftar proyek milik pengguna", async () => {
    const awal = await pastikanProyekAktif("u1", h.db);
    const baru = await buatProyek("u1", "Analisis Karyawan", h.db);
    expect(baru.nama).toBe("Analisis Karyawan");
    expect((await pastikanProyekAktif("u1", h.db)).id).toBe(awal.id);

    const dipilih = await pilihProyek("u1", baru.id, h.db);
    expect(dipilih?.id).toBe(baru.id);
    expect((await pastikanProyekAktif("u1", h.db)).id).toBe(baru.id);

    expect(await pilihProyek("u2", baru.id, h.db)).toBeNull();
    expect(await daftarProyek("u1", h.db)).toHaveLength(2);
    expect(await daftarProyek("u2", h.db)).toHaveLength(0);

    const diubah = await ubahNamaProyek(
      "u1",
      baru.id,
      "Seleksi Karyawan",
      h.db,
    );
    expect(diubah?.nama).toBe("Seleksi Karyawan");
    expect(await ubahNamaProyek("u2", baru.id, "Bocor", h.db)).toBeNull();
  });

  it("tidak mengizinkan menghapus proyek terakhir dan mengalihkan proyek aktif saat proyek aktif dihapus", async () => {
    const pertama = await pastikanProyekAktif("u1", h.db);
    expect(await hapusProyek("u1", pertama.id, h.db)).toEqual({
      ok: false,
      alasan: "TERAKHIR",
    });

    const kedua = await buatProyek("u1", "Proyek Kedua", h.db);
    await pilihProyek("u1", kedua.id, h.db);
    const stateKedua = {
      kriteria: [
        { id: "c2", kode: "C2", nama: "K2", bobot: 100, tipe: "benefit" as const },
      ],
      alternatif: [{ id: "a2", nama: "A2", nilai: { c2: 4 } }],
    };
    await tulisState(kedua.id, stateKedua, h.db);

    expect(await hapusProyek("u2", kedua.id, h.db)).toEqual({
      ok: false,
      alasan: "TIDAK_DITEMUKAN",
    });

    const hasil = await hapusProyek("u1", kedua.id, h.db);
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) throw new Error("seharusnya berhasil");
    expect(hasil.proyekAktif.id).toBe(pertama.id);
    expect((await pastikanProyekAktif("u1", h.db)).id).toBe(pertama.id);
    expect(await daftarProyek("u1", h.db)).toHaveLength(1);

    const sisa = await h.client.execute(
      "select count(*) as n from kriteria where project_id = ?",
      [kedua.id],
    );
    expect(Number(sisa.rows[0].n)).toBe(0);
  });
});
