"use client";

import { useData } from "./DataProvider";
import { NilaiInput } from "./NilaiInput";
import { TeksInput } from "./TeksInput";
import { useToast } from "./Toast";

export function MatrixTable() {
  const { state, ubahAlternatif, hapusAlternatif, ubahNilai } = useData();
  const { showToast } = useToast();
  const { kriteria, alternatif } = state;

  return (
    <div className="card-obsidian rounded-2xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-outline">
        <h3 className="font-display font-bold text-white text-title-md sm:text-headline-md">
          Matriks Keputusan (X) — Input Nilai Skor
        </h3>
        <p className="text-body-sm text-on-surface-variant mt-0.5">
          Ubah nama alternatif atau nilai skor secara langsung. Seluruh
          perhitungan normalisasi dan peringkat akan diperbarui otomatis.
        </p>
      </div>
      <div className="table-wrap">
        <table className="w-full text-center border-collapse">
          <thead>
            <tr className="bg-surface-container-high text-on-surface-variant text-label-sm uppercase tracking-wider border-b border-outline">
              <th className="py-3.5 px-4 text-left font-semibold min-w-[150px]">
                Alternatif
              </th>
              {kriteria.map((c) => (
                <th
                  key={c.id}
                  className="py-3 px-2 font-semibold min-w-[88px] text-white"
                >
                  <div>{c.kode}</div>
                  <div
                    className={`text-[10px] font-normal ${
                      c.tipe === "benefit" ? "text-success" : "text-warning"
                    }`}
                  >
                    {c.tipe === "benefit" ? "Benefit" : "Cost"} • {c.bobot}%
                  </div>
                </th>
              ))}
              <th className="py-3.5 px-3 font-semibold w-16">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant text-body-md">
            {alternatif.length === 0 ? (
              <tr>
                <td
                  colSpan={kriteria.length + 2}
                  className="py-8 text-center text-on-surface-variant text-body-md"
                >
                  Belum ada alternatif. Tambahkan alternatif baru di atas.
                </td>
              </tr>
            ) : (
              alternatif.map((a) => (
                <tr
                  key={a.id}
                  className="hover:bg-surface-container-high/50 transition-colors"
                >
                  <td className="py-2.5 px-4 text-left">
                    <TeksInput
                      value={a.nama}
                      onCommit={(nama) => ubahAlternatif(a.id, nama)}
                      ariaLabel={`Nama alternatif ${a.nama}`}
                      maxLength={120}
                      className="w-full px-2.5 py-1.5 rounded-sm bg-surface-container-high border border-outline focus:border-primary-soft outline-none font-semibold text-white text-body-md"
                    />
                  </td>
                  {kriteria.map((c) => (
                    <td key={`${a.id}-${c.id}`} className="py-2.5 px-2">
                      <NilaiInput
                        value={a.nilai[c.id] ?? 0}
                        onCommit={(n) => ubahNilai(a.id, c.id, n)}
                        ariaLabel={`Nilai ${a.nama} untuk kriteria ${c.kode}`}
                        className="w-20 px-2 py-1.5 rounded-sm bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 outline-none text-center font-mono text-white text-body-md tabular-nums"
                      />
                    </td>
                  ))}
                  <td className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => {
                        hapusAlternatif(a.id);
                        showToast(`Alternatif ${a.nama} dihapus`, true);
                      }}
                      className="p-2 rounded-sm text-on-surface-variant hover:text-error hover:bg-error/15 transition-colors"
                      title="Hapus Alternatif"
                      aria-label={`Hapus alternatif ${a.nama}`}
                    >
                      <i className="fa-solid fa-trash-can"></i>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
