import {
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const kriteria = sqliteTable("kriteria", {
  id: text("id").primaryKey(),
  kode: text("kode").notNull(),
  nama: text("nama").notNull(),
  bobot: real("bobot").notNull(),
  tipe: text("tipe").notNull(),
  urutan: integer("urutan").notNull(),
});

export const alternatif = sqliteTable("alternatif", {
  id: text("id").primaryKey(),
  nama: text("nama").notNull(),
  deskripsi: text("deskripsi"),
  urutan: integer("urutan").notNull(),
});

export const nilai = sqliteTable(
  "nilai",
  {
    alternatifId: text("alternatif_id")
      .notNull()
      .references(() => alternatif.id, { onDelete: "cascade" }),
    kriteriaId: text("kriteria_id")
      .notNull()
      .references(() => kriteria.id, { onDelete: "cascade" }),
    nilai: real("nilai").notNull(),
  },
  (t) => [primaryKey({ columns: [t.alternatifId, t.kriteriaId] })],
);

export const perhitungan = sqliteTable("perhitungan", {
  id: text("id").primaryKey(),
  dibuatPada: integer("dibuat_pada").notNull(),
  totalBobot: real("total_bobot").notNull(),
  jumlahAlternatif: integer("jumlah_alternatif").notNull(),
  jumlahKriteria: integer("jumlah_kriteria").notNull(),
  valid: integer("valid", { mode: "boolean" }).notNull(),
  peringatan: text("peringatan").notNull(),
});

export const perhitunganDetail = sqliteTable("perhitungan_detail", {
  id: text("id").primaryKey(),
  perhitunganId: text("perhitungan_id")
    .notNull()
    .references(() => perhitungan.id, { onDelete: "cascade" }),
  alternatifId: text("alternatif_id").notNull(),
  nama: text("nama").notNull(),
  skorVi: real("skor_vi").notNull(),
  peringkat: integer("peringkat").notNull(),
  r: text("r").notNull(),
  w: text("w").notNull(),
});

export const stateVersi = sqliteTable("state_versi", {
  id: integer("id").primaryKey(),
  versi: integer("versi").notNull(),
});
