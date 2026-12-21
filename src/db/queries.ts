import type { BatchItem } from "drizzle-orm/batch";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  max,
  notInArray,
  sql,
} from "drizzle-orm";
import type { HasilAudit } from "@/lib/audit";
import type {
  AlternatifInput,
  HasilSAW,
  KriteriaInput,
  TipeKriteria,
} from "@/lib/saw";
import { getDb, type Db } from "./client";
import {
  alternatif,
  kriteria,
  nilai,
  perhitungan,
  perhitunganDetail,
  projects,
  projectStateVersi,
  userSettings,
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

export interface Proyek {
  id: string;
  userId: string;
  nama: string;
  dibuatPada: number;
  diperbaruiPada: number;
}

export type HasilHapusProyek =
  | { ok: true; proyekAktif: Proyek }
  | { ok: false; alasan: "TIDAK_DITEMUKAN" | "TERAKHIR" };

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

async function pastikanBarisVersi(
  db: Eksekutor,
  projectId: string,
): Promise<void> {
  await db
    .insert(projectStateVersi)
    .values({ projectId, versi: 0 })
    .onConflictDoNothing();
}

async function bacaVersi(db: Eksekutor, projectId: string): Promise<number> {
  const [row] = await db
    .select({ versi: projectStateVersi.versi })
    .from(projectStateVersi)
    .where(eq(projectStateVersi.projectId, projectId))
    .limit(1);
  return row?.versi ?? 0;
}

async function naikkanVersi(
  db: Eksekutor,
  projectId: string,
): Promise<number> {
  const [row] = await db
    .insert(projectStateVersi)
    .values({ projectId, versi: 1 })
    .onConflictDoUpdate({
      target: projectStateVersi.projectId,
      set: { versi: sql`${projectStateVersi.versi} + 1` },
    })
    .returning({ versi: projectStateVersi.versi });
  return row?.versi ?? 1;
}

async function klaimVersi(
  db: Eksekutor,
  projectId: string,
  versiKlien: number | undefined,
): Promise<{ ok: true; versi: number } | { ok: false; versi: number }> {
  await pastikanBarisVersi(db, projectId);
  if (versiKlien === undefined) {
    return { ok: true, versi: await naikkanVersi(db, projectId) };
  }

  const [row] = await db
    .update(projectStateVersi)
    .set({ versi: sql`${projectStateVersi.versi} + 1` })
    .where(
      and(
        eq(projectStateVersi.projectId, projectId),
        eq(projectStateVersi.versi, versiKlien),
      ),
    )
    .returning({ versi: projectStateVersi.versi });
  if (row) return { ok: true, versi: row.versi };
  return { ok: false, versi: await bacaVersi(db, projectId) };
}

function queryNaikkanVersi(db: Db, projectId: string): Query {
  return db
    .insert(projectStateVersi)
    .values({ projectId, versi: 1 })
    .onConflictDoUpdate({
      target: projectStateVersi.projectId,
      set: { versi: sql`${projectStateVersi.versi} + 1` },
    });
}

export async function daftarProyek(
  userId: string,
  db: Eksekutor = getDb(),
): Promise<Proyek[]> {
  return db
    .select()
    .from(projects)
    .where(eq(projects.userId, userId))
    .orderBy(asc(projects.dibuatPada), asc(projects.id));
}

export async function bacaProyekMilik(
  userId: string,
  projectId: string,
  db: Eksekutor = getDb(),
): Promise<Proyek | null> {
  const [row] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);
  return row ?? null;
}

async function simpanProyekAktif(
  db: Eksekutor,
  userId: string,
  projectId: string,
): Promise<void> {
  await db
    .insert(userSettings)
    .values({ userId, activeProjectId: projectId })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { activeProjectId: projectId },
    });
}

export async function buatProyek(
  userId: string,
  nama: string,
  db: Db = getDb(),
): Promise<Proyek> {
  const sekarang = Date.now();
  const row: Proyek = {
    id: crypto.randomUUID(),
    userId,
    nama,
    dibuatPada: sekarang,
    diperbaruiPada: sekarang,
  };
  await db.insert(projects).values(row);
  return row;
}

export async function pilihProyek(
  userId: string,
  projectId: string,
  db: Db = getDb(),
): Promise<Proyek | null> {
  const proyek = await bacaProyekMilik(userId, projectId, db);
  if (!proyek) return null;
  await simpanProyekAktif(db, userId, projectId);
  return proyek;
}

export async function pastikanProyekAktif(
  userId: string,
  db: Db = getDb(),
): Promise<Proyek> {
  const [pengaturan] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);

  if (pengaturan?.activeProjectId) {
    const aktif = await bacaProyekMilik(userId, pengaturan.activeProjectId, db);
    if (aktif) return aktif;
  }

  const semua = await daftarProyek(userId, db);
  let aktif = semua[0];
  if (!aktif) {
    aktif = await buatProyek(userId, "Proyek Pertama", db);
  }
  await simpanProyekAktif(db, userId, aktif.id);
  return aktif;
}

export async function ubahNamaProyek(
  userId: string,
  projectId: string,
  nama: string,
  db: Db = getDb(),
): Promise<Proyek | null> {
  const [row] = await db
    .update(projects)
    .set({ nama, diperbaruiPada: Date.now() })
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .returning();
  return row ?? null;
}

export async function hapusProyek(
  userId: string,
  projectId: string,
  db: Db = getDb(),
): Promise<HasilHapusProyek> {
  return db.transaction(async (tx) => {
    const target = await bacaProyekMilik(userId, projectId, tx);
    if (!target) return { ok: false as const, alasan: "TIDAK_DITEMUKAN" as const };

    const semua = await daftarProyek(userId, tx);
    if (semua.length <= 1) {
      return { ok: false as const, alasan: "TERAKHIR" as const };
    }

    const sisa = semua.filter((p) => p.id !== projectId);
    const [pengaturan] = await tx
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);
    const aktifLama = pengaturan?.activeProjectId ?? null;
    const aktifTetap = sisa.some((p) => p.id === aktifLama)
      ? aktifLama
      : null;
    const proyekAktif = sisa.find((p) => p.id === aktifTetap) ?? sisa[0];

    await tx
      .delete(perhitunganDetail)
      .where(
        inArray(
          perhitunganDetail.perhitunganId,
          tx
            .select({ id: perhitungan.id })
            .from(perhitungan)
            .where(eq(perhitungan.projectId, projectId)),
        ),
      );
    await tx.delete(perhitungan).where(eq(perhitungan.projectId, projectId));
    await tx.delete(nilai).where(eq(nilai.projectId, projectId));
    await tx.delete(alternatif).where(eq(alternatif.projectId, projectId));
    await tx.delete(kriteria).where(eq(kriteria.projectId, projectId));
    await tx
      .delete(projectStateVersi)
      .where(eq(projectStateVersi.projectId, projectId));
    await tx
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)));

    if (proyekAktif.id !== aktifLama) {
      await simpanProyekAktif(tx, userId, proyekAktif.id);
    }

    return { ok: true as const, proyekAktif };
  });
}

export async function bacaState(
  projectId: string,
  db: Db = getDb(),
): Promise<StateData> {
  const barisKriteria = await db
    .select()
    .from(kriteria)
    .where(eq(kriteria.projectId, projectId))
    .orderBy(asc(kriteria.urutan));
  const barisAlternatif = await db
    .select()
    .from(alternatif)
    .where(eq(alternatif.projectId, projectId))
    .orderBy(asc(alternatif.urutan));
  const barisNilai = await db
    .select()
    .from(nilai)
    .where(eq(nilai.projectId, projectId));

  const idKriteria = new Set(barisKriteria.map((k) => k.id));
  const idAlternatif = new Set(barisAlternatif.map((a) => a.id));
  const nilaiPerAlternatif = new Map<string, Record<string, number>>();
  for (const n of barisNilai) {
    if (!idKriteria.has(n.kriteriaId)) continue;
    if (!idAlternatif.has(n.alternatifId)) continue;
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
  projectId: string,
  db: Db = getDb(),
): Promise<StateTerversi> {
  const versi = await bacaVersi(db, projectId);
  const state = await bacaState(projectId, db);
  return { state, versi };
}

async function tulisStateIsi(
  db: Eksekutor,
  projectId: string,
  state: StateData,
): Promise<void> {
  await db.delete(nilai).where(eq(nilai.projectId, projectId));
  await db.delete(alternatif).where(eq(alternatif.projectId, projectId));
  await db.delete(kriteria).where(eq(kriteria.projectId, projectId));

  if (state.kriteria.length > 0) {
    await db.insert(kriteria).values(
      state.kriteria.map((k, urutan) => ({
        id: k.id,
        projectId,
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
        projectId,
        nama: a.nama,
        deskripsi: null,
        urutan,
      })),
    );
  }

  const barisNilai = state.alternatif.flatMap((a) =>
    state.kriteria.map((k) => ({
      projectId,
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
  projectId: string,
  state: StateData,
  db: Db = getDb(),
): Promise<void> {
  await db.transaction(async (tx) => {
    await naikkanVersi(tx, projectId);
    await tulisStateIsi(tx, projectId, state);
  });
}

async function kosongkanIsi(db: Eksekutor, projectId: string): Promise<void> {
  await db
    .delete(perhitunganDetail)
    .where(
      inArray(
        perhitunganDetail.perhitunganId,
        db
          .select({ id: perhitungan.id })
          .from(perhitungan)
          .where(eq(perhitungan.projectId, projectId)),
      ),
    );
  await db.delete(perhitungan).where(eq(perhitungan.projectId, projectId));
  await db.delete(nilai).where(eq(nilai.projectId, projectId));
  await db.delete(alternatif).where(eq(alternatif.projectId, projectId));
  await db.delete(kriteria).where(eq(kriteria.projectId, projectId));
}

export async function kosongkanDataTerversi(
  projectId: string,
  versiKlien: number | undefined,
  db: Db = getDb(),
): Promise<HasilKosongkan> {
  return db.transaction(async (tx) => {
    const klaim = await klaimVersi(tx, projectId, versiKlien);
    if (!klaim.ok) return { konflik: true as const, versi: klaim.versi };
    await kosongkanIsi(tx, projectId);
    return { konflik: false as const, versi: klaim.versi };
  });
}

export async function kosongkanData(
  projectId: string,
  db: Db = getDb(),
): Promise<void> {
  await db.transaction(async (tx) => {
    await naikkanVersi(tx, projectId);
    await kosongkanIsi(tx, projectId);
  });
}

export async function simpanStateTerversi(
  projectId: string,
  state: StateData,
  hasil: HasilSAW,
  audit: HasilAudit,
  versiKlien: number | undefined,
  db: Db = getDb(),
): Promise<HasilSimpanState> {
  return db.transaction(async (tx) => {
    const klaim = await klaimVersi(tx, projectId, versiKlien);
    if (!klaim.ok) return { konflik: true as const, versi: klaim.versi };
    await tulisStateIsi(tx, projectId, state);
    const perhitunganId = await simpanPerhitunganIsi(
      tx,
      projectId,
      hasil,
      audit,
    );
    await pangkasRiwayatIsi(tx, projectId, 50);
    return {
      konflik: false as const,
      versi: klaim.versi,
      perhitunganId,
    };
  });
}

export async function tambahKriteria(
  projectId: string,
  input: KriteriaBaru,
  db: Db = getDb(),
): Promise<KriteriaInput> {
  const id = crypto.randomUUID();
  const [stat] = await db
    .select({ urutan: max(kriteria.urutan) })
    .from(kriteria)
    .where(eq(kriteria.projectId, projectId));
  const urutan = (stat?.urutan ?? -1) + 1;
  const semuaAlternatif = await db
    .select({ id: alternatif.id })
    .from(alternatif)
    .where(eq(alternatif.projectId, projectId));

  const queries: Query[] = [
    db.insert(kriteria).values({ id, projectId, ...input, urutan }),
  ];
  if (semuaAlternatif.length > 0) {
    queries.push(
      db.insert(nilai).values(
        semuaAlternatif.map((a) => ({
          projectId,
          alternatifId: a.id,
          kriteriaId: id,
          nilai: 1,
        })),
      ),
    );
  }
  queries.push(queryNaikkanVersi(db, projectId));
  await jalankanBatch(db, queries);

  return { id, ...input };
}

export async function ubahKriteria(
  projectId: string,
  id: string,
  input: Partial<KriteriaBaru>,
  db: Db = getDb(),
): Promise<KriteriaInput | null> {
  const [row] = await db
    .select()
    .from(kriteria)
    .where(and(eq(kriteria.id, id), eq(kriteria.projectId, projectId)))
    .limit(1);
  if (!row) return null;

  const patch: Partial<typeof kriteria.$inferInsert> = {};
  if (input.kode !== undefined) patch.kode = input.kode;
  if (input.nama !== undefined) patch.nama = input.nama;
  if (input.bobot !== undefined) patch.bobot = input.bobot;
  if (input.tipe !== undefined) patch.tipe = input.tipe;

  if (Object.keys(patch).length > 0) {
    await jalankanBatch(db, [
      db
        .update(kriteria)
        .set(patch)
        .where(and(eq(kriteria.id, id), eq(kriteria.projectId, projectId))),
      queryNaikkanVersi(db, projectId),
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
  projectId: string,
  id: string,
  db: Db = getDb(),
): Promise<boolean> {
  const [row] = await db
    .select({ id: kriteria.id })
    .from(kriteria)
    .where(and(eq(kriteria.id, id), eq(kriteria.projectId, projectId)))
    .limit(1);
  if (!row) return false;

  await jalankanBatch(db, [
    db
      .delete(nilai)
      .where(and(eq(nilai.kriteriaId, id), eq(nilai.projectId, projectId))),
    db
      .delete(kriteria)
      .where(and(eq(kriteria.id, id), eq(kriteria.projectId, projectId))),
    queryNaikkanVersi(db, projectId),
  ]);
  return true;
}

export async function tambahAlternatif(
  projectId: string,
  input: { nama: string },
  db: Db = getDb(),
): Promise<AlternatifInput> {
  const id = crypto.randomUUID();
  const [stat] = await db
    .select({ urutan: max(alternatif.urutan) })
    .from(alternatif)
    .where(eq(alternatif.projectId, projectId));
  const urutan = (stat?.urutan ?? -1) + 1;
  const barisKriteria = await db
    .select({ id: kriteria.id })
    .from(kriteria)
    .where(eq(kriteria.projectId, projectId))
    .orderBy(asc(kriteria.urutan));

  const queries: Query[] = [
    db
      .insert(alternatif)
      .values({ id, projectId, nama: input.nama, deskripsi: null, urutan }),
  ];
  if (barisKriteria.length > 0) {
    queries.push(
      db.insert(nilai).values(
        barisKriteria.map((k) => ({
          projectId,
          alternatifId: id,
          kriteriaId: k.id,
          nilai: 1,
        })),
      ),
    );
  }
  queries.push(queryNaikkanVersi(db, projectId));
  await jalankanBatch(db, queries);

  return {
    id,
    nama: input.nama,
    nilai: Object.fromEntries(barisKriteria.map((k) => [k.id, 1])),
  };
}

export async function ubahAlternatif(
  projectId: string,
  id: string,
  input: { nama?: string },
  db: Db = getDb(),
): Promise<AlternatifInput | null> {
  const [row] = await db
    .select()
    .from(alternatif)
    .where(and(eq(alternatif.id, id), eq(alternatif.projectId, projectId)))
    .limit(1);
  if (!row) return null;

  const nama = input.nama ?? row.nama;
  if (input.nama !== undefined) {
    await jalankanBatch(db, [
      db
        .update(alternatif)
        .set({ nama })
        .where(and(eq(alternatif.id, id), eq(alternatif.projectId, projectId))),
      queryNaikkanVersi(db, projectId),
    ]);
  }

  const barisNilai = await db
    .select()
    .from(nilai)
    .where(and(eq(nilai.alternatifId, id), eq(nilai.projectId, projectId)));

  return {
    id: row.id,
    nama,
    nilai: Object.fromEntries(
      barisNilai.map((n) => [n.kriteriaId, n.nilai]),
    ),
  };
}

export async function hapusAlternatif(
  projectId: string,
  id: string,
  db: Db = getDb(),
): Promise<boolean> {
  const [row] = await db
    .select({ id: alternatif.id })
    .from(alternatif)
    .where(and(eq(alternatif.id, id), eq(alternatif.projectId, projectId)))
    .limit(1);
  if (!row) return false;

  await jalankanBatch(db, [
    db
      .delete(nilai)
      .where(
        and(eq(nilai.alternatifId, id), eq(nilai.projectId, projectId)),
      ),
    db
      .delete(alternatif)
      .where(and(eq(alternatif.id, id), eq(alternatif.projectId, projectId))),
    queryNaikkanVersi(db, projectId),
  ]);
  return true;
}

export async function gantiNilaiAlternatif(
  projectId: string,
  alternatifId: string,
  nilaiBaru: Record<string, number>,
  db: Db = getDb(),
): Promise<boolean> {
  const [row] = await db
    .select({ id: alternatif.id })
    .from(alternatif)
    .where(
      and(eq(alternatif.id, alternatifId), eq(alternatif.projectId, projectId)),
    )
    .limit(1);
  if (!row) return false;

  const barisKriteria = await db
    .select({ id: kriteria.id })
    .from(kriteria)
    .where(eq(kriteria.projectId, projectId));
  const idKriteria = new Set(barisKriteria.map((k) => k.id));
  const entries = Object.entries(nilaiBaru).filter(([kriteriaId]) =>
    idKriteria.has(kriteriaId),
  );

  const queries: Query[] = [
    db
      .delete(nilai)
      .where(
        and(eq(nilai.alternatifId, alternatifId), eq(nilai.projectId, projectId)),
      ),
  ];
  if (entries.length > 0) {
    queries.push(
      db.insert(nilai).values(
        entries.map(([kriteriaId, value]) => ({
          projectId,
          alternatifId,
          kriteriaId,
          nilai: value,
        })),
      ),
    );
  }
  queries.push(queryNaikkanVersi(db, projectId));
  await jalankanBatch(db, queries);
  return true;
}

async function simpanPerhitunganIsi(
  db: Eksekutor,
  projectId: string,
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
    projectId,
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
  projectId: string,
  hasil: HasilSAW,
  audit: HasilAudit,
  db: Db = getDb(),
): Promise<string> {
  return db.transaction((tx) =>
    simpanPerhitunganIsi(tx, projectId, hasil, audit),
  );
}

async function pangkasRiwayatIsi(
  db: Eksekutor,
  projectId: string,
  maks: number,
): Promise<void> {
  const semua = await db
    .select({ id: perhitungan.id })
    .from(perhitungan)
    .where(eq(perhitungan.projectId, projectId))
    .orderBy(desc(perhitungan.dibuatPada), desc(perhitungan.id));
  const dihapus =
    maks > 0
      ? semua.slice(maks).map((row) => row.id)
      : semua.map((row) => row.id);
  if (dihapus.length === 0) return;

  await db
    .delete(perhitunganDetail)
    .where(inArray(perhitunganDetail.perhitunganId, dihapus));
  await db
    .delete(perhitungan)
    .where(
      and(
        eq(perhitungan.projectId, projectId),
        inArray(perhitungan.id, dihapus),
      ),
    );
}

export async function pangkasRiwayat(
  projectId: string,
  maks = 50,
  db: Db = getDb(),
): Promise<void> {
  await db.transaction((tx) => pangkasRiwayatIsi(tx, projectId, maks));
}

function petakanRingkasan(
  row: typeof perhitungan.$inferSelect,
): RingkasanPerhitungan {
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

export async function bacaHasil(
  projectId: string,
  db: Db = getDb(),
): Promise<RingkasanPerhitungan[]> {
  const rows = await db
    .select()
    .from(perhitungan)
    .where(eq(perhitungan.projectId, projectId))
    .orderBy(desc(perhitungan.dibuatPada), desc(perhitungan.id));
  return rows.map(petakanRingkasan);
}

export async function bacaHasilById(
  projectId: string,
  id: string,
  db: Db = getDb(),
): Promise<HasilPerhitunganLengkap | null> {
  const [row] = await db
    .select()
    .from(perhitungan)
    .where(and(eq(perhitungan.id, id), eq(perhitungan.projectId, projectId)))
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
  projectId: string,
  db: Db = getDb(),
): Promise<HasilPerhitunganLengkap | null> {
  const [row] = await db
    .select()
    .from(perhitungan)
    .where(eq(perhitungan.projectId, projectId))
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
