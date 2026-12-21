import { z } from "zod";

export const skemaKriteria = z.object({
  id: z.uuid(),
  kode: z.string().min(1).max(20),
  nama: z.string().min(1).max(120),
  bobot: z.number().min(0).max(100),
  tipe: z.enum(["benefit", "cost"]),
});

export const skemaAlternatif = z.object({
  id: z.uuid(),
  nama: z.string().min(1).max(120),
  nilai: z.record(z.string(), z.number()),
});

export const skemaKriteriaBaru = skemaKriteria.omit({ id: true });
export const skemaKriteriaUbah = skemaKriteriaBaru.partial();
export const skemaAlternatifBaru = skemaAlternatif.pick({ nama: true });
export const skemaAlternatifUbah = skemaAlternatifBaru.partial();
export const skemaNilaiMasuk = z.object({
  alternatifId: z.uuid(),
  nilai: z.record(z.string(), z.number()),
});
export const skemaHitungSAW = z.object({
  simpan: z.boolean().optional(),
});
export const skemaProyek = z.object({
  nama: z.string().trim().min(1).max(100),
});

export const skemaState = z
  .object({
    kriteria: z.array(skemaKriteria).max(100),
    alternatif: z.array(skemaAlternatif).max(500),
  })
  .superRefine((state, ctx) => {
    const idKriteria = new Set<string>();
    state.kriteria.forEach((k, i) => {
      if (idKriteria.has(k.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["kriteria", i, "id"],
          message: "ID kriteria duplikat.",
        });
      }
      idKriteria.add(k.id);
    });

    const idAlternatif = new Set<string>();
    state.alternatif.forEach((a, i) => {
      if (idAlternatif.has(a.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["alternatif", i, "id"],
          message: "ID alternatif duplikat.",
        });
      }
      idAlternatif.add(a.id);

      for (const id of idKriteria) {
        if (!(id in a.nilai)) {
          ctx.addIssue({
            code: "custom",
            path: ["alternatif", i, "nilai", id],
            message: `Nilai untuk kriteria ${id} belum diisi.`,
          });
        }
      }
      for (const key of Object.keys(a.nilai)) {
        if (!idKriteria.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: ["alternatif", i, "nilai", key],
            message: `Kriteria ${key} tidak dikenal.`,
          });
        }
      }
    });
  });

export type StateValid = z.infer<typeof skemaState>;
