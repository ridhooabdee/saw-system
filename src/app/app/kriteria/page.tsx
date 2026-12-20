"use client";

import { CriteriaForm } from "@/components/app/CriteriaForm";
import { CriteriaTable } from "@/components/app/CriteriaTable";
import { useData } from "@/components/app/DataProvider";

export default function KriteriaPage() {
  const { hasil } = useData();
  const roundedW = Math.round(hasil.totalBobot * 100) / 100;
  const isWeightOk = roundedW === 100;

  return (
    <section className="space-y-6 view-fade">
      {!isWeightOk && (
        <div
          id="weightAlertBox"
          role="status"
          className="rounded-2xl bg-warning/10 border border-warning/30 p-4 flex items-center gap-3 text-body-sm sm:text-body-md text-amber-200"
        >
          <i className="fa-solid fa-triangle-exclamation text-warning text-lg"></i>
          <span>
            Total bobot saat ini adalah {roundedW}%. Idealnya total bobot
            seluruh kriteria berjumlah tepat 100%.
          </span>
        </div>
      )}

      <CriteriaForm />
      <CriteriaTable />
    </section>
  );
}
