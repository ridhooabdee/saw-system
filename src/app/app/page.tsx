import Link from "next/link";
import { KpiCards } from "@/components/app/KpiCards";
import { RankingTable } from "@/components/app/RankingTable";
import { ViChart } from "@/components/app/ViChart";

export default function DashboardPage() {
  return (
    <section className="space-y-6 view-fade">
      <KpiCards />

      <div className="card-obsidian rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-md bg-primary/20 text-primary-soft border border-primary/35 flex items-center justify-center shrink-0">
            <i className="fa-solid fa-wand-magic-sparkles"></i>
          </div>
          <div>
            <h4 className="font-display font-bold text-white text-body-md">
              Aksi Cepat Input Data
            </h4>
            <p className="text-body-sm text-on-surface-variant">
              Ubah kriteria, bobot, atau tambah alternatif baru untuk melihat
              hasil SAW berubah instan.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/app/kriteria"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container-high hover:bg-outline text-white border border-outline transition-colors"
          >
            <i className="fa-solid fa-plus text-primary-soft"></i> Kelola
            Kriteria
          </Link>
          <Link
            href="/app/matriks"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-body-sm font-semibold btn-indigo text-on-primary"
          >
            <i className="fa-solid fa-table-cells"></i> Input Matriks (X)
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ViChart />
        <RankingTable />
      </div>
    </section>
  );
}
