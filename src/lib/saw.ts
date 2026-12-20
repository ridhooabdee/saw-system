export type TipeKriteria = "benefit" | "cost";

export interface KriteriaInput {
  id: string;
  kode: string;
  nama: string;
  bobot: number;
  tipe: TipeKriteria;
}

export interface AlternatifInput {
  id: string;
  nama: string;
  nilai: Record<string, number>;
}

export interface HasilAlternatif {
  id: string;
  nama: string;
  vi: number;
  peringkat: number;
  r: Record<string, number>;
  w: Record<string, number>;
}

export interface KolomStatistik {
  max: number;
  min: number;
}

export interface HasilSAW {
  totalBobot: number;
  kolom: Record<string, KolomStatistik>;
  hasil: HasilAlternatif[];
  peringkat: HasilAlternatif[];
}

function angka(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function hitungSAW(
  kriteria: KriteriaInput[],
  alternatif: AlternatifInput[],
): HasilSAW {
  const totalBobot = kriteria.reduce((sum, c) => sum + angka(c.bobot), 0);

  const kolom: Record<string, KolomStatistik> = {};
  for (const c of kriteria) {
    const colVals = alternatif.map((a) => angka(a.nilai[c.id]));
    const nonZeroVals = colVals.filter((v) => v > 0);
    kolom[c.id] = {
      max: colVals.length ? Math.max(...colVals) : 0,
      min: nonZeroVals.length ? Math.min(...nonZeroVals) : 0,
    };
  }

  const hasil: HasilAlternatif[] = alternatif.map((alt) => {
    const r: Record<string, number> = {};
    const w: Record<string, number> = {};
    let vi = 0;

    for (const c of kriteria) {
      const x = angka(alt.nilai[c.id]);
      const bobot = angka(c.bobot) / 100;
      const stat = kolom[c.id];
      let nilaiR = 0;

      if (c.tipe === "benefit") {
        nilaiR = stat.max > 0 ? x / stat.max : 0;
      } else {
        nilaiR = x > 0 && stat.min > 0 ? stat.min / x : 0;
      }

      const weighted = nilaiR * bobot;
      r[c.id] = nilaiR;
      w[c.id] = weighted;
      vi += weighted;
    }

    return { id: alt.id, nama: alt.nama, vi, peringkat: 0, r, w };
  });

  const peringkat = [...hasil].sort((a, b) => b.vi - a.vi);
  peringkat.forEach((item, idx) => {
    item.peringkat = idx + 1;
  });

  return { totalBobot, kolom, hasil, peringkat };
}
