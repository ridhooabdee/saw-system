import type { BatchItem } from "drizzle-orm/batch";
import { asc, desc, eq, notInArray } from "drizzle-orm";
import type { HasilAudit } from "@/lib/audit";
import type { AlternatifInput, HasilSAW, KriteriaInput, TipeKriteria } from "@/lib/saw";
import { getDb, type Db } from "./client";
import {
  alternatif,
  kriteria,
  nilai,
  perhitungan,
  perhitunganDetail,
} from "./schema";

type Query = BatchItem<"sqlite">;

export interface StateData {
  kriteria: KriteriaInput[];
  alternatif: AlternatifInput[];
}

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

async function jalankanBatch(db: Db, queries: Query[]): Promise<void> {
  await db.batch(queries as [Query, ...Query[]]);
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

export async function tulisState(
  state: StateData,
  db: Db = getDb(),
): Promise<void> {
  const queries: Query[] = [
    db.delete(nilai),
    db.delete(alternatif),
    db.delete(kriteria),
  ];

  if (state.kriteria.length > 0) {
    queries.push(
      db.insert(kriteria).values(
        state.kriteria.map((k, urutan) => ({
          id: k.id,
          kode: k.kode,
          nama: k.nama,
          bobot: k.bobot,
          tipe: k.tipe,
          urutan,
        })),
      ),
    );
  }

  if (state.alternatif.length > 0) {
    queries.push(
      db.insert(alternatif).values(
        state.alternatif.map((a, urutan) => ({
          id: a.id,
          nama: a.nama,
          deskripsi: null,
          urutan,
        })),
      ),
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
    queries.push(db.insert(nilai).values(barisNilai));
  }

  await jalankanBatch(db, queries);
}

export async function kosongkanData(db: Db = getDb()): Promise<void> {
  await jalankanBatch(db, [
    db.delete(perhitunganDetail),
    db.delete(perhitungan),
    db.delete(nilai),
    db.delete(alternatif),
    db.delete(kriteria),
  ]);
}

export async function simpanPerhitungan(
  hasil: HasilSAW,
  audit: HasilAudit,
  db: Db = getDb(),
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

  const queries: Query[] = [
    db.insert(perhitungan).values({
      id,
      dibuatPada: Date.now(),
      totalBobot: hasil.totalBobot,
      jumlahAlternatif: hasil.hasil.length,
      jumlahKriteria: Object.keys(hasil.kolom).length,
      valid: audit.warnCount === 0,
      peringatan,
    }),
  ];
  if (detailRows.length > 0) {
    queries.push(db.insert(perhitunganDetail).values(detailRows));
  }

  await jalankanBatch(db, queries);
  return id;
}

export async function pangkasRiwayat(
  maks = 50,
  db: Db = getDb(),
): Promise<void> {
  if (maks <= 0) {
    await jalankanBatch(db, [
      db.delete(perhitunganDetail),
      db.delete(perhitungan),
    ]);
    return;
  }

  const dipertahankan = await db
    .select({ id: perhitungan.id })
    .from(perhitungan)
    .orderBy(desc(perhitungan.dibuatPada), desc(perhitungan.id))
    .limit(maks);
  const ids = dipertahankan.map((row) => row.id);

  if (ids.length === 0) {
    await jalankanBatch(db, [
      db.delete(perhitunganDetail),
      db.delete(perhitungan),
    ]);
    return;
  }

  await jalankanBatch(db, [
    db
      .delete(perhitunganDetail)
      .where(notInArray(perhitunganDetail.perhitunganId, ids)),
    db.delete(perhitungan).where(notInArray(perhitungan.id, ids)),
  ]);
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
