import { NormalizationTables } from "@/components/app/NormalizationTables";

export default function NormalisasiPage() {
  return (
    <section className="space-y-6 view-fade">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card-obsidian rounded-2xl p-4 border border-success/30 flex items-center gap-4">
          <div className="w-11 h-11 rounded-md bg-success/15 text-success border border-success/30 flex items-center justify-center shrink-0 font-bold text-xs">
            MAX
          </div>
          <div>
            <p className="text-label-sm text-success uppercase tracking-wider">
              Rumus Kriteria Benefit
            </p>
            <p className="font-mono text-body-md text-white mt-0.5">
              r<sub>ij</sub> = x<sub>ij</sub> / MAX(x<sub>j</sub>)
            </p>
          </div>
        </div>
        <div className="card-obsidian rounded-2xl p-4 border border-warning/30 flex items-center gap-4">
          <div className="w-11 h-11 rounded-md bg-warning/15 text-warning border border-warning/30 flex items-center justify-center shrink-0 font-bold text-xs">
            MIN
          </div>
          <div>
            <p className="text-label-sm text-warning uppercase tracking-wider">
              Rumus Kriteria Cost
            </p>
            <p className="font-mono text-body-md text-white mt-0.5">
              r<sub>ij</sub> = MIN(x<sub>j</sub>) / x<sub>ij</sub>
            </p>
          </div>
        </div>
      </div>

      <NormalizationTables />
    </section>
  );
}
