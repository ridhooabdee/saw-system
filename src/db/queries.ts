import type { BatchItem } from "drizzle-orm/batch";
import { and, asc, desc, eq, max, notInArray, sql } from "drizzle-orm";
import type { HasilAudit } from "@/lib/audit";
import type { AlternatifInput, HasilSAW, KriteriaInput, TipeKriteria } from "@/lib/saw";
import { getDb, type Db } from "./client";
import {
  alternatif,
  kriteria,
  nilai,
  perhitungan,
  perhitunganDetail,
  stateVersi,
} from "./schema";

type Query = BatchItem<"sqlite">;
type DbTransaksi = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Eksekutor = Db | DbTransaksi;

export interface StateData {
  kriteria: KriteriaInput[];
  alternatif: AlternatifInput[];
}

export interface StateTerversi {
  state: StateData;
  versi: number;
}

export type HasilSimpanState =
  | { konflik: false; versi: number; perhitunganId: string }
  | { konflik: true; versi: number };

export type HasilKosongkan =
  | { konflik: false; versi: number }
  | { konflik: true; versi: number };

export interface RingkasanPerhitungan {
  id: string;
  dibuatPada: number;
  totalBobot: number;
  jumlahAlternatif: number;
  jumlahKriteria: number;
  valid: boolean;
  peringatan: string;
}

export interface DetailPerhitungan {
  id: string;
  perhitunganId: string;
  alternatifId: string;
  nama: string;
  skorVi: number;
  peringkat: number;
  r: Record<string, number>;
  w: Record<string, number>;
}

export interface HasilPerhitunganLengkap {
  ringkasan: RingkasanPerhitungan;
  detail: DetailPerhitungan[];
}

export interface KriteriaBaru {
  kode: string;
  nama: string;
  bobot: number;
  tipe: TipeKriteria;
}

async function jalankanBatch(db: Db, queries: Query[]): Promise<void> {
  await db.batch(queries as [Query, ...Query[]]);
}

async function pastikanBarisVersi(db: Eksekutor): Promise<void> {
  await db
    .insert(stateVersi)
    .values({ id: 1, versi: 0 })
    .onConflictDoNothing();
}

async function bacaVersi(db: Eksekutor): Promise<number> {
  const [row] = await db
    .select({ versi: stateVersi.versi })
    .from(stateVersi)
    .where(eq(stateVersi.id, 1))
    .limit(1);
  return row?.versi ?? 0;
}

async function naikkanVersi(db: Eksekutor): Promise<number> {
  const [row] = await db
    .insert(stateVersi)
    .values({ id: 1, versi: 1 })
    .onConflictDoUpdate({
      target: stateVersi.id,
      set: { versi: sql`${stateVersi.versi} + 1` },
    })
    .returning({ versi: stateVersi.versi });
  return row?.versi ?? 1;
}

async function klaimVersi(
  db: Eksekutor,
  versiKlien: number | undefined,
): Promise<{ ok: true; versi: number } | { ok: false; versi: number }> {
  await pastikanBarisVersi(db);
  if (versiKlien === undefined) {
    return { ok: true, versi: await naikkanVersi(db) };
  }

  const [row] = await db
    .update(stateVersi)
    .set({ versi: sql`${stateVersi.versi} + 1` })
    .where(and(eq(stateVersi.id, 1), eq(stateVersi.versi, versiKlien)))
    .returning({ versi: stateVersi.versi });
  if (row) return { ok: true, versi: row.versi };
  return { ok: false, versi: await bacaVersi(db) };
}

function queryNaikkanVersi(db: Db): Query {
  return db
    .insert(stateVersi)
    .values({ id: 1, versi: 1 })
    .onConflictDoUpdate({
      target: stateVersi.id,
      set: { versi: sql`${stateVersi.versi} + 1` },
    });
}

export async function bacaState(db: Db = getDb()): Promise<StateData> {
  const barisKriteria = await db
    .select()
    .from(kriteria)
    .orderBy(asc(kriteria.urutan));
  const barisAlternatif = await db
    .select()
    .from(alternatif)
    .orderBy(asc(alternatif.urutan));
  const barisNilai = await db.select().from(nilai);

  const idKriteria = new Set(barisKriteria.map((k) => k.id));
  const nilaiPerAlternatif = new Map<string, Record<string, number>>();
  for (const n of barisNilai) {
    if (!idKriteria.has(n.kriteriaId)) continue;
    const rec = nilaiPerAlternatif.get(n.alternatifId) ?? {};
    rec[n.kriteriaId] = n.nilai;
    nilaiPerAlternatif.set(n.alternatifId, rec);
  }

  return {
    kriteria: barisKriteria.map((k) => ({
      id: k.id,
      kode: k.kode,
      nama: k.nama,
      bobot: k.bobot,
      tipe: k.tipe as TipeKriteria,
    })),
    alternatif: barisAlternatif.map((a) => ({
      id: a.id,
      nama: a.nama,
      nilai: nilaiPerAlternatif.get(a.id) ?? {},
    })),
  };
}

export async function bacaStateTerversi(
  db: Db = getDb(),
): Promise<StateTerversi> {
  const versi = await bacaVersi(db);
  const state = await bacaState(db);
  return { state, versi };
}

async function tulisStateIsi(db: Eksekutor, state: StateData): Promise<void> {
  await db.delete(nilai);
  await db.delete(alternatif);
  await db.delete(kriteria);

  if (state.kriteria.length > 0) {
    await db.insert(kriteria).values(
      state.kriteria.map((k, urutan) => ({
        id: k.id,
        kode: k.kode,
        nama: k.nama,
        bobot: k.bobot,
        tipe: k.tipe,
        urutan,
      })),
    );
  }

  if (state.alternatif.length > 0) {
    await db.insert(alternatif).values(
      state.alternatif.map((a, urutan) => ({
        id: a.id,
        nama: a.nama,
        deskripsi: null,
        urutan,
      })),
    );
  }

  const barisNilai = state.alternatif.flatMap((a) =>
    state.kriteria.map((k) => ({
      alternatifId: a.id,
      kriteriaId: k.id,
      nilai: a.nilai[k.id] ?? 0,
    })),
  );
  if (barisNilai.length > 0) {
    await db.insert(nilai).values(barisNilai);
  }
}

export async function tulisState(
  state: StateData,
  db: Db = getDb(),
): Promise<void> {
  await db.transaction(async (tx) => {
    await naikkanVersi(tx);
    await tulisStateIsi(tx, state);
  });
}

async function kosongkanIsi(db: Eksekutor): Promise<void> {
  await db.delete(perhitunganDetail);
  await db.delete(perhitungan);
  await db.delete(nilai);
  await db.delete(alternatif);
  await db.delete(kriteria);
}

export async function kosongkanDataTerversi(
  versiKlien: number | undefined,
  db: Db = getDb(),
): Promise<HasilKosongkan> {
  return db.transaction(async (tx) => {
    const klaim = await klaimVersi(tx, versiKlien);
    if (!klaim.ok) return { konflik: true as const, versi: klaim.versi };
    await kosongkanIsi(tx);
    return { konflik: false as const, versi: klaim.versi };
  });
}

export async function kosongkanData(db: Db = getDb()): Promise<void> {
  await db.transaction(async (tx) => {
    await naikkanVersi(tx);
    await kosongkanIsi(tx);
  });
}

export async function simpanStateTerversi(
  state: StateData,
  hasil: HasilSAW,
  audit: HasilAudit,
  versiKlien: number | undefined,
  db: Db = getDb(),
): Promise<HasilSimpanState> {
  return db.transaction(async (tx) => {
    const klaim = await klaimVersi(tx, versiKlien);
    if (!klaim.ok) return { konflik: true as const, versi: klaim.versi };
    await tulisStateIsi(tx, state);
    const perhitunganId = await simpanPerhitunganIsi(tx, hasil, audit);
    await pangkasRiwayatIsi(tx, 50);
    return { konflik: false as const, versi: klaim.versi, perhitunganId };
  });
}

export async function tambahKriteria(
  input: KriteriaBaru,
  db: Db = getDb(),
): Promise<KriteriaInput> {
  const id = crypto.randomUUID();
  const [stat] = await db
    .select({ urutan: max(kriteria.urutan) })
    .from(kriteria);
  const urutan = (stat?.urutan ?? -1) + 1;
  const semuaAlternatif = await db
    .select({ id: alternatif.id })
    .from(alternatif);

  const queries: Query[] = [
    db.insert(kriteria).values({ id, ...input, urutan }),
  ];
  if (semuaAlternatif.length > 0) {
    queries.push(
      db.insert(nilai).values(
        semuaAlternatif.map((a) => ({
          alternatifId: a.id,
          kriteriaId: id,
          nilai: 1,
        })),
      ),
    );
  }
  queries.push(queryNaikkanVersi(db));
  await jalankanBatch(db, queries);

  return { id, ...input };
}

export async function ubahKriteria(
  id: string,
  input: Partial<KriteriaBaru>,
  db: Db = getDb(),
): Promise<KriteriaInput | null> {
  const [row] = await db
    .select()
    .from(kriteria)
    .where(eq(kriteria.id, id))
    .limit(1);
  if (!row) return null;

  const patch: Partial<typeof kriteria.$inferInsert> = {};
  if (input.kode !== undefined) patch.kode = input.kode;
  if (input.nama !== undefined) patch.nama = input.nama;
  if (input.bobot !== undefined) patch.bobot = input.bobot;
  if (input.tipe !== undefined) patch.tipe = input.tipe;

  if (Object.keys(patch).length > 0) {
    await jalankanBatch(db, [
      db.update(kriteria).set(patch).where(eq(kriteria.id, id)),
      queryNaikkanVersi(db),
    ]);
  }

  return {
    id: row.id,
    kode: patch.kode ?? row.kode,
    nama: patch.nama ?? row.nama,
    bobot: patch.bobot ?? row.bobot,
    tipe: (patch.tipe ?? row.tipe) as TipeKriteria,
  };
}

export async function hapusKriteria(
  id: string,
  db: Db = getDb(),
): Promise<boolean> {
  const [row] = await db
    .select({ id: kriteria.id })
    .from(kriteria)
    .where(eq(kriteria.id, id))
    .limit(1);
  if (!row) return false;

  await jalankanBatch(db, [
    db.delete(nilai).where(eq(nilai.kriteriaId, id)),
    db.delete(kriteria).where(eq(kriteria.id, id)),
    queryNaikkanVersi(db),
  ]);
  return true;
}

export async function tambahAlternatif(
  input: { nama: string },
  db: Db = getDb(),
): Promise<AlternatifInput> {
  const id = crypto.randomUUID();
  const [stat] = await db
    .select({ urutan: max(alternatif.urutan) })
    .from(alternatif);
  const urutan = (stat?.urutan ?? -1) + 1;
  const barisKriteria = await db
    .select({ id: kriteria.id })
    .from(kriteria)
    .orderBy(asc(kriteria.urutan));

  const queries: Query[] = [
    db
      .insert(alternatif)
      .values({ id, nama: input.nama, deskripsi: null, urutan }),
  ];
  if (barisKriteria.length > 0) {
    queries.push(
      db.insert(nilai).values(
        barisKriteria.map((k) => ({
          alternatifId: id,
          kriteriaId: k.id,
          nilai: 1,
        })),
      ),
    );
  }
  queries.push(queryNaikkanVersi(db));
  await jalankanBatch(db, queries);

  return {
    id,
    nama: input.nama,
    nilai: Object.fromEntries(barisKriteria.map((k) => [k.id, 1])),
  };
}

export async function ubahAlternatif(
  id: string,
  input: { nama?: string },
  db: Db = getDb(),
): Promise<AlternatifInput | null> {
  const [row] = await db
    .select()
    .from(alternatif)
    .where(eq(alternatif.id, id))
    .limit(1);
  if (!row) return null;

  const nama = input.nama ?? row.nama;
  if (input.nama !== undefined) {
    await jalankanBatch(db, [
      db.update(alternatif).set({ nama }).where(eq(alternatif.id, id)),
      queryNaikkanVersi(db),
    ]);
  }

  const barisNilai = await db
    .select()
    .from(nilai)
    .where(eq(nilai.alternatifId, id));

  return {
    id: row.id,
    nama,
    nilai: Object.fromEntries(
      barisNilai.map((n) => [n.kriteriaId, n.nilai]),
    ),
  };
}

export async function hapusAlternatif(
  id: string,
  db: Db = getDb(),
): Promise<boolean> {
  const [row] = await db
    .select({ id: alternatif.id })
    .from(alternatif)
    .where(eq(alternatif.id, id))
    .limit(1);
  if (!row) return false;

  await jalankanBatch(db, [
    db.delete(nilai).where(eq(nilai.alternatifId, id)),
    db.delete(alternatif).where(eq(alternatif.id, id)),
    queryNaikkanVersi(db),
  ]);
  return true;
}

export async function gantiNilaiAlternatif(
  alternatifId: string,
  nilaiBaru: Record<string, number>,
  db: Db = getDb(),
): Promise<boolean> {
  const [row] = await db
    .select({ id: alternatif.id })
    .from(alternatif)
    .where(eq(alternatif.id, alternatifId))
    .limit(1);
  if (!row) return false;

  const entries = Object.entries(nilaiBaru);
  const queries: Query[] = [
    db.delete(nilai).where(eq(nilai.alternatifId, alternatifId)),
  ];
  if (entries.length > 0) {
    queries.push(
      db.insert(nilai).values(
        entries.map(([kriteriaId, value]) => ({
          alternatifId,
          kriteriaId,
          nilai: value,
        })),
      ),
    );
  }
  queries.push(queryNaikkanVersi(db));
  await jalankanBatch(db, queries);
  return true;
}

async function simpanPerhitunganIsi(
  db: Eksekutor,
  hasil: HasilSAW,
  audit: HasilAudit,
): Promise<string> {
  const id = crypto.randomUUID();
  const peringatan = JSON.stringify(
    audit.items.filter((item) => item.status === "warn"),
  );
  const detailRows = hasil.peringkat.map((h) => ({
    id: crypto.randomUUID(),
    perhitunganId: id,
    alternatifId: h.id,
    nama: h.nama,
    skorVi: h.vi,
    peringkat: h.peringkat,
    r: JSON.stringify(h.r),
    w: JSON.stringify(h.w),
  }));

  await db.insert(perhitungan).values({
    id,
    dibuatPada: Date.now(),
    totalBobot: hasil.totalBobot,
    jumlahAlternatif: hasil.hasil.length,
    jumlahKriteria: Object.keys(hasil.kolom).length,
    valid: audit.warnCount === 0,
    peringatan,
  });
  if (detailRows.length > 0) {
    await db.insert(perhitunganDetail).values(detailRows);
  }
  return id;
}

export async function simpanPerhitungan(
  hasil: HasilSAW,
  audit: HasilAudit,
  db: Db = getDb(),
): Promise<string> {
  return db.transaction((tx) => simpanPerhitunganIsi(tx, hasil, audit));
}

async function pangkasRiwayatIsi(db: Eksekutor, maks: number): Promise<void> {
  if (maks <= 0) {
    await db.delete(perhitunganDetail);
    await db.delete(perhitungan);
    return;
  }

  const dipertahankan = await db
    .select({ id: perhitungan.id })
    .from(perhitungan)
    .orderBy(desc(perhitungan.dibuatPada), desc(perhitungan.id))
    .limit(maks);
  const ids = dipertahankan.map((row) => row.id);

  if (ids.length === 0) {
    await db.delete(perhitunganDetail);
    await db.delete(perhitungan);
    return;
  }

  await db
    .delete(perhitunganDetail)
    .where(notInArray(perhitunganDetail.perhitunganId, ids));
  await db.delete(perhitungan).where(notInArray(perhitungan.id, ids));
}

export async function pangkasRiwayat(
  maks = 50,
  db: Db = getDb(),
): Promise<void> {
  await db.transaction((tx) => pangkasRiwayatIsi(tx, maks));
}

function petakanRingkasan(row: typeof perhitungan.$inferSelect): RingkasanPerhitungan {
  return {
    id: row.id,
    dibuatPada: row.dibuatPada,
    totalBobot: row.totalBobot,
    jumlahAlternatif: row.jumlahAlternatif,
    jumlahKriteria: row.jumlahKriteria,
    valid: row.valid,
    peringatan: row.peringatan,
  };
}

function parseRecord(teks: string): Record<string, number> {
  try {
    const data = JSON.parse(teks) as unknown;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return data as Record<string, number>;
    }
  } catch {
    // Data rusak dianggap kosong.
  }
  return {};
}

function petakanDetail(
  row: typeof perhitunganDetail.$inferSelect,
): DetailPerhitungan {
  return {
    id: row.id,
    perhitunganId: row.perhitunganId,
    alternatifId: row.alternatifId,
    nama: row.nama,
    skorVi: row.skorVi,
    peringkat: row.peringkat,
    r: parseRecord(row.r),
    w: parseRecord(row.w),
  };
}

export async function bacaHasil(db: Db = getDb()): Promise<RingkasanPerhitungan[]> {
  const rows = await db
    .select()
    .from(perhitungan)
    .orderBy(desc(perhitungan.dibuatPada), desc(perhitungan.id));
  return rows.map(petakanRingkasan);
}

export async function bacaHasilById(
  id: string,
  db: Db = getDb(),
): Promise<HasilPerhitunganLengkap | null> {
  const [row] = await db
    .select()
    .from(perhitungan)
    .where(eq(perhitungan.id, id))
    .limit(1);
  if (!row) return null;

  const detailRows = await db
    .select()
    .from(perhitunganDetail)
    .where(eq(perhitunganDetail.perhitunganId, id))
    .orderBy(asc(perhitunganDetail.peringkat));

  return {
    ringkasan: petakanRingkasan(row),
    detail: detailRows.map(petakanDetail),
  };
}

export async function bacaHasilTerbaru(
  db: Db = getDb(),
): Promise<HasilPerhitunganLengkap | null> {
  const [row] = await db
    .select()
    .from(perhitungan)
    .orderBy(desc(perhitungan.dibuatPada), desc(perhitungan.id))
    .limit(1);
  if (!row) return null;

  const detailRows = await db
    .select()
    .from(perhitunganDetail)
    .where(eq(perhitunganDetail.perhitunganId, row.id))
    .orderBy(asc(perhitunganDetail.peringkat));

  return {
    ringkasan: petakanRingkasan(row),
    detail: detailRows.map(petakanDetail),
  };
}
