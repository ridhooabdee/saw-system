"use client";

import { AuditList } from "@/components/app/AuditList";
import { useData } from "@/components/app/DataProvider";

export default function KonsistensiPage() {
  const { audit } = useData();

  return (
    <section className="space-y-6 view-fade">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-obsidian rounded-2xl p-5 flex items-center gap-4">
          <div
            id="auditTotalChecks"
            className="w-12 h-12 rounded-md bg-surface-container-high border border-outline text-white flex items-center justify-center font-display font-bold text-lg tabular-nums"
          >
            {audit.items.length}
          </div>
          <div>
            <p className="text-body-sm text-on-surface-variant font-medium">
              Total Pemeriksaan
            </p>
            <p className="text-body-md font-bold text-white">
              Aturan Validasi SAW
            </p>
          </div>
        </div>
        <div className="card-obsidian rounded-2xl p-5 border border-success/30 flex items-center gap-4">
          <div
            id="auditOkCount"
            className="w-12 h-12 rounded-md bg-success/15 border border-success/30 text-success flex items-center justify-center font-display font-bold text-lg tabular-nums"
          >
            {audit.okCount}
          </div>
          <div>
            <p className="text-body-sm text-on-surface-variant font-medium">
              Lolos / Valid
            </p>
            <p className="text-body-md font-bold text-success">
              Data Siap Hitung
            </p>
          </div>
        </div>
        <div className="card-obsidian rounded-2xl p-5 border border-warning/30 flex items-center gap-4">
          <div
            id="auditWarnCount"
            className="w-12 h-12 rounded-md bg-warning/15 border border-warning/30 text-warning flex items-center justify-center font-display font-bold text-lg tabular-nums"
          >
            {audit.warnCount}
          </div>
          <div>
            <p className="text-body-sm text-on-surface-variant font-medium">
              Temuan / Peringatan
            </p>
            <p className="text-body-md font-bold text-warning">
              Perlu Diperhatikan
            </p>
          </div>
        </div>
      </div>

      <AuditList />
    </section>
  );
}
