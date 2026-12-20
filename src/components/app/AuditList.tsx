"use client";

import { useData } from "./DataProvider";

export function AuditList() {
  const { audit } = useData();

  return (
    <div className="card-obsidian rounded-2xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-outline">
        <h3 className="font-display font-bold text-white text-title-md sm:text-headline-md">
          Laporan Audit Konsistensi Data Input
        </h3>
        <p className="text-body-sm text-on-surface-variant mt-0.5">
          Pemeriksaan otomatis terhadap kelengkapan bobot, nilai kosong/nol
          pada kriteria Cost, dan kelengkapan matriks
        </p>
      </div>
      <div className="divide-y divide-outline-variant">
        {audit.items.map((it, idx) => (
          <div
            key={`${idx}-${it.title}`}
            className={`p-4 sm:p-5 flex items-start gap-3.5 ${
              it.status === "warn" ? "bg-warning/5" : ""
            }`}
          >
            <div
              className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                it.status === "ok"
                  ? "bg-success/15 text-success border border-success/30"
                  : "bg-warning/15 text-warning border border-warning/30"
              }`}
            >
              <i
                className={`fa-solid ${
                  it.status === "ok"
                    ? "fa-circle-check"
                    : "fa-triangle-exclamation"
                }`}
              ></i>
            </div>
            <div>
              <h4 className="text-body-md font-bold text-white">{it.title}</h4>
              <p className="text-body-sm text-on-surface-variant mt-0.5 leading-relaxed">
                {it.desc}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
