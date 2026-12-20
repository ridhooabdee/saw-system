"use client";

import { useEffect, useState } from "react";
import type { TipeKriteria } from "@/lib/saw";
import { useData } from "./DataProvider";
import { NilaiInput } from "./NilaiInput";
import { useToast } from "./Toast";

function TeksInput({
  value,
  onCommit,
  className,
  ariaLabel,
  maxLength,
}: {
  value: string;
  onCommit: (nilai: string) => void;
  className?: string;
  ariaLabel?: string;
  maxLength?: number;
}) {
  const [raw, setRaw] = useState(value);
  const [fokus, setFokus] = useState(false);

  useEffect(() => {
    if (!fokus) setRaw(value);
  }, [value, fokus]);

  function commit(next: string) {
    const bersih = next.trim();
    if (!bersih) {
      setRaw(value);
      return;
    }
    if (bersih !== value) onCommit(bersih);
    setRaw(bersih);
  }

  return (
    <input
      type="text"
      value={raw}
      maxLength={maxLength}
      aria-label={ariaLabel}
      className={className}
      onChange={(e) => setRaw(e.target.value)}
      onFocus={() => setFokus(true)}
      onBlur={(e) => {
        setFokus(false);
        commit(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export function CriteriaTable() {
  const { state, hasil, ubahKriteria, hapusKriteria } = useData();
  const { showToast } = useToast();
  const roundedW = Math.round(hasil.totalBobot * 100) / 100;
  const isWeightOk = roundedW === 100;

  return (
    <div className="card-obsidian rounded-2xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-white text-title-md sm:text-headline-md">
            Daftar Kriteria &amp; Bobot (Editable)
          </h3>
          <p className="text-body-sm text-on-surface-variant">
            Edit langsung pada kolom kode, nama, bobot (%), atau jenis
            Benefit/Cost
          </p>
        </div>
        <div
          id="weightTotalBadge"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-body-sm font-bold border ${
            isWeightOk
              ? "bg-success/15 text-success border-success/30"
              : "bg-warning/15 text-warning border-warning/30"
          }`}
        >
          Total Bobot: {roundedW}%
        </div>
      </div>
      <div className="table-wrap">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-high text-on-surface-variant text-label-sm uppercase tracking-wider border-b border-outline">
              <th className="py-3.5 px-4 font-semibold w-24">Kode</th>
              <th className="py-3.5 px-4 font-semibold">Nama Kriteria</th>
              <th className="py-3.5 px-4 font-semibold w-32 text-center">
                Bobot (%)
              </th>
              <th className="py-3.5 px-4 font-semibold w-36 text-center">
                Jenis Atribut
              </th>
              <th className="py-3.5 px-4 font-semibold w-20 text-center">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant text-body-md">
            {state.kriteria.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-8 text-center text-on-surface-variant text-body-md"
                >
                  Belum ada kriteria. Silakan tambahkan di atas.
                </td>
              </tr>
            ) : (
              state.kriteria.map((c) => (
                <tr
                  key={c.id}
                  className="hover:bg-surface-container-high/50 transition-colors"
                >
                  <td className="py-2.5 px-4">
                    <TeksInput
                      value={c.kode}
                      onCommit={(nilai) => ubahKriteria(c.id, { kode: nilai })}
                      ariaLabel={`Kode kriteria ${c.kode}`}
                      maxLength={20}
                      className="w-16 px-2 py-1.5 rounded-sm bg-surface-container-high border border-outline focus:border-primary-soft outline-none font-bold text-primary-soft text-xs text-center"
                    />
                  </td>
                  <td className="py-2.5 px-4">
                    <TeksInput
                      value={c.nama}
                      onCommit={(nilai) => ubahKriteria(c.id, { nama: nilai })}
                      ariaLabel={`Nama kriteria ${c.kode}`}
                      maxLength={120}
                      className="w-full px-2.5 py-1.5 rounded-sm bg-surface-container-high border border-outline focus:border-primary-soft outline-none text-body-md text-white"
                    />
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <NilaiInput
                      value={c.bobot}
                      min={0}
                      max={100}
                      onCommit={(n) => ubahKriteria(c.id, { bobot: n })}
                      ariaLabel={`Bobot kriteria ${c.kode}`}
                      className="w-20 px-2 py-1.5 rounded-sm bg-surface-container-high border border-outline focus:border-primary-soft outline-none font-mono font-semibold text-body-md text-white text-center tabular-nums"
                    />
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <select
                      value={c.tipe}
                      onChange={(e) =>
                        ubahKriteria(c.id, {
                          tipe: e.target.value as TipeKriteria,
                        })
                      }
                      aria-label={`Jenis atribut ${c.kode}`}
                      className={`px-2.5 py-1.5 rounded-sm border text-xs font-bold outline-none cursor-pointer ${
                        c.tipe === "benefit"
                          ? "bg-success/15 text-success border-success/30"
                          : "bg-warning/15 text-warning border-warning/30"
                      }`}
                    >
                      <option value="benefit">Benefit</option>
                      <option value="cost">Cost</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        hapusKriteria(c.id);
                        showToast(`Kriteria ${c.kode} dihapus`, true);
                      }}
                      className="p-2 rounded-sm text-on-surface-variant hover:text-error hover:bg-error/15 transition-colors"
                      title="Hapus Kriteria"
                      aria-label={`Hapus kriteria ${c.kode}`}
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
