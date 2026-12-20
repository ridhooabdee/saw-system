import type { AlternatifInput, KriteriaInput } from "./saw";

export type StatusAudit = "ok" | "warn";

export interface ItemAudit {
  status: StatusAudit;
  title: string;
  desc: string;
}

export interface HasilAudit {
  items: ItemAudit[];
  okCount: number;
  warnCount: number;
}

export function auditData(
  kriteria: KriteriaInput[],
  alternatif: AlternatifInput[],
  totalBobot: number,
): HasilAudit {
  const items: ItemAudit[] = [];
  const roundedWeight = Math.round(totalBobot * 100) / 100;

  if (kriteria.length === 0) {
    items.push({
      status: "warn",
      title: "Belum ada kriteria",
      desc: "Tambahkan minimal 1 kriteria di menu Kriteria & Bobot.",
    });
  } else if (roundedWeight === 100) {
    items.push({
      status: "ok",
      title: "Total Bobot Valid (100%)",
      desc: "Jumlah seluruh bobot kriteria sudah tepat 100%.",
    });
  } else {
    items.push({
      status: "warn",
      title: `Total Bobot Tidak 100% (${roundedWeight}%)`,
      desc: `Selisih ${(100 - roundedWeight).toFixed(1)}% dari nilai ideal 100%. Sesuaikan di menu Kriteria & Bobot.`,
    });
  }

  if (alternatif.length < 2) {
    items.push({
      status: "warn",
      title: "Jumlah Alternatif Kurang",
      desc: "Minimal diperlukan 2 alternatif untuk melakukan perbandingan peringkat SAW.",
    });
  } else {
    items.push({
      status: "ok",
      title: `Jumlah Alternatif Memadai (${alternatif.length})`,
      desc: "Alternatif siap dibandingkan dan diranking.",
    });
  }

  let costZeroIssues = 0;
  const costCriteria = kriteria.filter((c) => c.tipe === "cost");
  for (const c of costCriteria) {
    for (const a of alternatif) {
      const val = a.nilai[c.id];
      if (typeof val !== "number" || !Number.isFinite(val) || val <= 0) {
        costZeroIssues++;
        items.push({
          status: "warn",
          title: `Nilai Nol/Kosong pada Kriteria Cost (${c.kode} - ${a.nama})`,
          desc: "Rumus Cost (min/x) tidak dapat membagi dengan 0. Nilai normalisasi sementara dianggap 0.",
        });
      }
    }
  }
  if (costZeroIssues === 0 && costCriteria.length > 0) {
    items.push({
      status: "ok",
      title: "Semua Nilai Kriteria Cost Valid",
      desc: "Tidak ditemukan nilai nol atau kosong pada kriteria Cost.",
    });
  }

  for (const c of kriteria) {
    for (const a of alternatif) {
      const val = a.nilai[c.id];
      if (typeof val === "number" && val < 0) {
        items.push({
          status: "warn",
          title: `Nilai Negatif (${c.kode} - ${a.nama})`,
          desc: "Skor SAW sebaiknya bernilai positif.",
        });
      }
    }
  }

  const codes = kriteria.map((c) => c.kode.trim().toUpperCase());
  const hasDupCode = new Set(codes).size !== codes.length;
  if (hasDupCode) {
    items.push({
      status: "warn",
      title: "Kode Kriteria Duplikat",
      desc: "Terdapat kode kriteria yang sama. Gunakan kode unik (C1, C2, dst.).",
    });
  } else if (kriteria.length > 0) {
    items.push({
      status: "ok",
      title: "Kode Kriteria Unik",
      desc: "Seluruh kode kriteria tidak ada yang duplikat.",
    });
  }

  const warnCount = items.filter((i) => i.status === "warn").length;
  const okCount = items.filter((i) => i.status === "ok").length;
  return { items, okCount, warnCount };
}
