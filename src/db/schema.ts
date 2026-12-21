import {
  foreignKey,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  username: text("username").unique(),
  displayUsername: text("display_username"),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const rateLimit = sqliteTable("rate_limit", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: integer("last_request").notNull(),
});

export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    nama: text("nama").notNull(),
    dibuatPada: integer("dibuat_pada").notNull(),
    diperbaruiPada: integer("diperbarui_pada").notNull(),
  },
  (t) => [index("projects_user_id_idx").on(t.userId)],
);

export const userSettings = sqliteTable("user_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  activeProjectId: text("active_project_id").references(() => projects.id, {
    onDelete: "set null",
  }),
});

export const projectStateVersi = sqliteTable("project_state_versi", {
  projectId: text("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  versi: integer("versi").notNull().default(0),
});

export const kriteria = sqliteTable(
  "kriteria",
  {
    id: text("id").notNull(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    kode: text("kode").notNull(),
    nama: text("nama").notNull(),
    bobot: real("bobot").notNull(),
    tipe: text("tipe").notNull(),
    urutan: integer("urutan").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.id] }),
    index("kriteria_project_id_idx").on(t.projectId),
  ],
);

export const alternatif = sqliteTable(
  "alternatif",
  {
    id: text("id").notNull(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    nama: text("nama").notNull(),
    deskripsi: text("deskripsi"),
    urutan: integer("urutan").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.id] }),
    index("alternatif_project_id_idx").on(t.projectId),
  ],
);

export const nilai = sqliteTable(
  "nilai",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    alternatifId: text("alternatif_id").notNull(),
    kriteriaId: text("kriteria_id").notNull(),
    nilai: real("nilai").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.alternatifId, t.kriteriaId] }),
    foreignKey({
      columns: [t.projectId, t.alternatifId],
      foreignColumns: [alternatif.projectId, alternatif.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.projectId, t.kriteriaId],
      foreignColumns: [kriteria.projectId, kriteria.id],
    }).onDelete("cascade"),
    index("nilai_project_id_idx").on(t.projectId),
  ],
);

export const perhitungan = sqliteTable(
  "perhitungan",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    dibuatPada: integer("dibuat_pada").notNull(),
    totalBobot: real("total_bobot").notNull(),
    jumlahAlternatif: integer("jumlah_alternatif").notNull(),
    jumlahKriteria: integer("jumlah_kriteria").notNull(),
    valid: integer("valid", { mode: "boolean" }).notNull(),
    peringatan: text("peringatan").notNull(),
  },
  (t) => [index("perhitungan_project_id_idx").on(t.projectId)],
);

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
