"use client";

import { useData } from "./DataProvider";

export function KpiCards() {
  const { state, hasil } = useData();
  const roundedW = Math.round(hasil.totalBobot * 100) / 100;
  const isWeightOk = roundedW === 100;
  const top = hasil.peringkat[0];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
      <div className="card-obsidian rounded-2xl p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-body-sm font-medium text-on-surface-variant">
              Total Alternatif
            </p>
            <div className="flex items-baseline gap-2.5 mt-2">
              <h3 className="font-display text-3xl font-bold text-white tabular-nums">
                {state.alternatif.length}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/20 text-primary-soft border border-primary/30">
                Kandidat
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant mt-1.5">
              Kandidat terinput
            </p>
          </div>
          <div className="w-10 h-10 rounded-md bg-surface-container-high text-primary-soft flex items-center justify-center border border-outline">
            <i className="fa-solid fa-users text-base"></i>
          </div>
        </div>
      </div>

      <div className="card-obsidian rounded-2xl p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-body-sm font-medium text-on-surface-variant">
              Total Kriteria
            </p>
            <div className="flex items-baseline gap-2.5 mt-2">
              <h3 className="font-display text-3xl font-bold text-white tabular-nums">
                {state.kriteria.length}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/20 text-primary-soft border border-primary/30">
                Aktif
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant mt-1.5">
              Parameter penilaian
            </p>
          </div>
          <div className="w-10 h-10 rounded-md bg-surface-container-high text-primary-soft flex items-center justify-center border border-outline">
            <i className="fa-solid fa-sliders text-base"></i>
          </div>
        </div>
      </div>

      <div className="card-obsidian rounded-2xl p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-body-sm font-medium text-on-surface-variant">
              Total Bobot
            </p>
            <h3
              className={`font-display text-3xl font-bold mt-2 tabular-nums ${
                isWeightOk ? "text-success" : "text-warning"
              }`}
            >
              {roundedW}%
            </h3>
            <p
              className={`text-body-sm font-medium mt-1.5 ${
                isWeightOk ? "text-success" : "text-warning"
              }`}
            >
              {isWeightOk ? (
                <>
                  <i className="fa-solid fa-check-circle mr-1"></i>Ideal (100%)
                </>
              ) : (
                <>
                  <i className="fa-solid fa-triangle-exclamation mr-1"></i>
                  Belum 100%
                </>
              )}
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-md flex items-center justify-center border ${
              isWeightOk
                ? "bg-success/15 text-success border-success/30"
                : "bg-warning/15 text-warning border-warning/30"
            }`}
          >
            <i className="fa-solid fa-scale-balanced text-base"></i>
          </div>
        </div>
      </div>

      <div className="card-obsidian-accent rounded-2xl p-5 text-white">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-label-sm uppercase tracking-wider text-primary-soft">
              Peringkat #1
            </p>
            <h3 className="font-display text-2xl font-bold text-white mt-2 truncate max-w-[140px]">
              {top ? top.nama : "-"}
            </h3>
            <p className="text-body-sm text-success font-medium mt-1.5">
              Vi:{" "}
              <span className="font-mono font-bold tabular-nums">
                {top ? top.vi.toFixed(4) : "0.0000"}
              </span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-md bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/40">
            <i className="fa-solid fa-trophy text-base"></i>
          </div>
        </div>
      </div>
    </div>
  );
}
