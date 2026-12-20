"use client";

import Link from "next/link";
import { useData } from "./DataProvider";

export function RankingTable() {
  const { hasil } = useData();
  const sorted = hasil.peringkat;

  return (
    <div className="lg:col-span-5 card-obsidian rounded-2xl p-5 sm:p-6 flex flex-col">
      <div className="mb-4">
        <h3 className="font-display font-bold text-white text-title-md sm:text-headline-md">
          Ringkasan Peringkat
        </h3>
        <p className="text-body-sm text-on-surface-variant mt-0.5">
          Diurutkan dari nilai Vi tertinggi ke terendah
        </p>
      </div>
      <div className="table-wrap flex-1">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-outline text-label-sm uppercase tracking-wider text-on-surface-variant">
              <th className="py-2.5 px-2 font-semibold">Rank</th>
              <th className="py-2.5 px-2 font-semibold">Alternatif</th>
              <th className="py-2.5 px-2 font-semibold text-right">Nilai Vi</th>
              <th className="py-2.5 px-2 font-semibold text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant text-body-md">
            {sorted.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-8 text-center text-on-surface-variant text-body-md"
                >
                  Belum ada alternatif untuk diranking.
                </td>
              </tr>
            ) : (
              sorted.map((item, idx) => {
                const isFirst = idx === 0;
                return (
                  <tr
                    key={item.id}
                    className={`hover:bg-surface-container-high/50 transition-colors ${
                      isFirst ? "bg-primary/15" : ""
                    }`}
                  >
                    <td
                      className={`py-3 px-2 font-bold tabular-nums ${
                        isFirst
                          ? "text-primary-soft"
                          : "text-on-surface-variant"
                      }`}
                    >
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-2 font-display font-bold text-white">
                      {item.nama}
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-semibold text-white tabular-nums">
                      {item.vi.toFixed(4)}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          isFirst
                            ? "bg-primary/30 text-on-primary-container border-primary-soft/40"
                            : "bg-surface-container-high text-on-surface-variant border-outline"
                        }`}
                      >
                        {isFirst ? (
                          <>
                            <i className="fa-solid fa-crown mr-1 text-primary-soft"></i>
                            Terbaik
                          </>
                        ) : (
                          "Kandidat"
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-4 pt-3 border-t border-outline text-right">
        <Link
          href="/app/normalisasi"
          className="text-body-sm font-semibold text-primary-soft hover:text-white transition-colors"
        >
          Lihat detail normalisasi &amp; perhitungan →
        </Link>
      </div>
    </div>
  );
}
