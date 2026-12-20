import type { AlternatifInput, KriteriaInput } from "@/lib/saw";

export const KRITERIA_BEASISWA: KriteriaInput[] = [
  { id: "c1", kode: "C1", nama: "Keterangan kemiskinan", bobot: 20, tipe: "benefit" },
  { id: "c2", kode: "C2", nama: "Pekerjaan orang tua", bobot: 10, tipe: "benefit" },
  { id: "c3", kode: "C3", nama: "Penghasilan orang tua", bobot: 15, tipe: "benefit" },
  { id: "c4", kode: "C4", nama: "Jumlah tanggungan", bobot: 10, tipe: "benefit" },
  { id: "c5", kode: "C5", nama: "Status orang tua", bobot: 5, tipe: "benefit" },
  { id: "c6", kode: "C6", nama: "Prestasi akademik", bobot: 20, tipe: "benefit" },
  { id: "c7", kode: "C7", nama: "Prestasi non-akademik", bobot: 10, tipe: "benefit" },
  { id: "c8", kode: "C8", nama: "Kemampuan membaca Al-Qur'an", bobot: 10, tipe: "benefit" },
];

export const ALTERNATIF_BEASISWA: AlternatifInput[] = [
  { id: "a1", nama: "A1", nilai: { c1: 1, c2: 4, c3: 2, c4: 4, c5: 4, c6: 3, c7: 1, c8: 4 } },
  { id: "a2", nama: "A2", nilai: { c1: 4, c2: 5, c3: 4, c4: 5, c5: 2, c6: 1, c7: 1, c8: 1 } },
  { id: "a3", nama: "A3", nilai: { c1: 2, c2: 3, c3: 2, c4: 2, c5: 1, c6: 3, c7: 1, c8: 4 } },
  { id: "a4", nama: "A4", nilai: { c1: 1, c2: 3, c3: 1, c4: 2, c5: 3, c6: 4, c7: 3, c8: 2 } },
  { id: "a5", nama: "A5", nilai: { c1: 3, c2: 5, c3: 4, c4: 3, c5: 1, c6: 2, c7: 2, c8: 1 } },
];
