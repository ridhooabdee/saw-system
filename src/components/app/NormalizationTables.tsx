"use client";

import { useData } from "./DataProvider";

export function NormalizationTables() {
  const { state, hasil } = useData();
  const { kriteria } = state;

  return (
    <>
      <div className="card-obsidian rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-outline">
          <h3 className="font-display font-bold text-white text-title-md sm:text-headline-md">
            Matriks Ternormalisasi (R)
          </h3>
          <p className="text-body-sm text-on-surface-variant mt-0.5">
            Hasil normalisasi setiap nilai alternatif berdasarkan jenis
            Benefit/Cost
          </p>
        </div>
        <div className="table-wrap">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr className="bg-surface-container-high text-on-surface-variant text-label-sm uppercase tracking-wider border-b border-outline">
                <th className="py-3 px-4 text-left font-semibold text-white">
                  Alternatif
                </th>
                {kriteria.map((c) => (
                  <th
                    key={c.id}
                    className="py-3 px-3 font-semibold text-white"
                  >
                    {c.kode}
                    <div
                      className={`text-[10px] font-normal ${
                        c.tipe === "benefit" ? "text-success" : "text-warning"
                      }`}
                    >
                      {c.tipe === "benefit" ? "Benefit" : "Cost"}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant text-body-sm sm:text-body-md font-mono">
              {hasil.hasil.length === 0 ? (
                <tr>
                  <td
                    colSpan={kriteria.length + 1}
                    className="py-8 text-center text-on-surface-variant text-body-md font-sans"
                  >
                    Belum ada data untuk ditampilkan.
                  </td>
                </tr>
              ) : (
                hasil.hasil.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-surface-container-high/50 transition-colors"
                  >
                    <td className="py-3 px-4 text-left font-sans font-bold text-white">
                      {row.nama}
                    </td>
                    {kriteria.map((c) => (
                      <td
                        key={c.id}
                        className="py-3 px-3 text-on-surface-variant tabular-nums"
                      >
                        {(row.r[c.id] ?? 0).toFixed(4)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card-obsidian rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-outline">
          <h3 className="font-display font-bold text-white text-title-md sm:text-headline-md">
            Hasil Pembobotan (w<sub>j</sub> × r<sub>ij</sub>), Nilai Preferensi
            (V<sub>i</sub>) &amp; Peringkat
          </h3>
          <p className="text-body-sm text-on-surface-variant mt-0.5">
            Pemenang (Rank #1) disorot otomatis dengan aksen indigo &amp; hijau
            zamrud
          </p>
        </div>
        <div className="table-wrap">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr className="bg-surface-container-high border-b border-outline text-label-sm uppercase tracking-wider text-on-surface-variant">
                <th className="py-3 px-4 text-left font-semibold text-white">
                  Alternatif
                </th>
                {kriteria.map((c) => (
                  <th key={c.id} className="py-3 px-2.5 font-semibold">
                    {c.kode}×w
                  </th>
                ))}
                <th className="py-3 px-4 font-bold text-white bg-primary/20">
                  Nilai Vi
                </th>
                <th className="py-3 px-4 font-bold text-white bg-primary/20">
                  Rank
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant text-body-sm sm:text-body-md font-mono">
              {hasil.hasil.length === 0 ? (
                <tr>
                  <td
                    colSpan={kriteria.length + 3}
                    className="py-8 text-center text-on-surface-variant text-body-md font-sans"
                  >
                    Belum ada data untuk ditampilkan.
                  </td>
                </tr>
              ) : (
                hasil.hasil.map((row) => (
                  <tr
                    key={row.id}
                    className={`hover:bg-surface-container-high/50 transition-colors ${
                      row.peringkat === 1 ? "bg-primary/15" : ""
                    }`}
                  >
                    <td className="py-3 px-4 text-left font-sans font-bold text-white">
                      {row.nama}
                    </td>
                    {kriteria.map((c) => (
                      <td
                        key={c.id}
                        className="py-3 px-2.5 text-on-surface-variant tabular-nums"
                      >
                        {(row.w[c.id] ?? 0).toFixed(4)}
                      </td>
                    ))}
                    <td className="py-3 px-4 font-bold text-white bg-surface-container-high/60 tabular-nums">
                      {row.vi.toFixed(4)}
                    </td>
                    <td className="py-3 px-4 bg-surface-container-high/60">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold tabular-nums ${
                          row.peringkat === 1
                            ? "bg-primary text-white shadow-md shadow-primary/50"
                            : "bg-surface-container text-on-surface-variant border border-outline"
                        }`}
                      >
                        {row.peringkat}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
