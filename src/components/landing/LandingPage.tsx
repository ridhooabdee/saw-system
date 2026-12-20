import Link from "next/link";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col view-fade relative overflow-hidden">
      <div className="absolute top-0 left-0 w-[680px] h-[520px] ambient-indigo-glow pointer-events-none"></div>

      <nav
        className="sticky top-0 z-30 bg-surface-container-low/85 backdrop-blur-md border-b border-outline"
        aria-label="Navigasi utama"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md btn-indigo flex items-center justify-center">
              <i className="fa-solid fa-layer-group text-white text-sm"></i>
            </div>
            <div>
              <span className="font-display font-bold text-base tracking-tight text-white">
                SPK<span className="text-primary-soft">SAW</span>
              </span>
              <span className="hidden sm:inline-block ml-2 text-body-sm text-on-surface-variant font-medium border-l border-outline pl-2">
                Simple Additive Weighting
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="#cara-kerja"
              className="hidden md:inline-block text-body-md text-on-surface-variant hover:text-white transition-colors px-3 py-1.5"
            >
              Cara Kerja
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-container hover:bg-surface-container-high border border-outline text-on-surface text-label-lg transition-colors"
            >
              <i className="fa-solid fa-shield-halved text-xs text-primary-soft"></i>
              <span>Halaman Login</span>
            </Link>
            <Link
              href="/app"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full btn-indigo text-on-primary text-label-lg"
            >
              <i className="fa-solid fa-right-to-bracket text-xs"></i>
              <span>Masuk</span>
            </Link>
          </div>
        </div>
      </nav>

      <section className="relative flex-1 flex items-center hero-grid overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-primary/20 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-primary-soft/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 relative z-10 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container-high border border-outline text-primary-soft text-label-sm">
                <span className="w-2 h-2 rounded-full bg-primary-soft animate-pulse"></span>
                Platform Sistem Pendukung Keputusan Dinamis
              </div>
              <h1 className="font-display font-extrabold text-display-lg-mobile sm:text-display-lg tracking-tight text-white text-balance">
                Pengambilan Keputusan Lebih Cerdas dengan Metode{" "}
                <span className="text-primary-soft">SAW</span>
              </h1>
              <p className="text-on-surface-variant text-base sm:text-lg leading-relaxed max-w-2xl text-pretty">
                Kelola kriteria, atur bobot Benefit/Cost, masukkan alternatif dan
                nilai matriks keputusan secara bebas. Sistem menghitung
                normalisasi (R), nilai preferensi (Vi), peringkat akhir, hingga
                audit konsistensi data secara otomatis dan real-time.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/app"
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full btn-indigo text-on-primary font-semibold text-sm sm:text-base transform hover:-translate-y-0.5"
                >
                  <span>Mulai Sekarang</span>
                  <i className="fa-solid fa-arrow-right"></i>
                </Link>
                <a
                  href="#cara-kerja"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-surface-container hover:bg-surface-container-high border border-outline text-on-surface font-semibold text-sm sm:text-base transition-all"
                >
                  <i className="fa-regular fa-circle-play text-primary-soft"></i>
                  <span>Pelajari Langkah SAW</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-outline max-w-lg">
                <div>
                  <p className="font-display font-bold text-xl sm:text-2xl text-white tabular-nums">
                    100%
                  </p>
                  <p className="text-body-sm text-on-surface-variant">
                    Dinamis &amp; Interaktif
                  </p>
                </div>
                <div>
                  <p className="font-display font-bold text-xl sm:text-2xl text-primary-soft">
                    Real-time
                  </p>
                  <p className="text-body-sm text-on-surface-variant">
                    Kalkulasi Otomatis
                  </p>
                </div>
                <div>
                  <p className="font-display font-bold text-xl sm:text-2xl text-success">
                    Audit
                  </p>
                  <p className="text-body-sm text-on-surface-variant">
                    Cek Konsistensi Data
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="card-obsidian rounded-2xl p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-outline pb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-error"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-warning"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-success"></div>
                  </div>
                  <span className="text-body-sm font-mono text-on-surface-variant">
                    saw_calculator.app
                  </span>
                </div>
                <div className="space-y-2">
                  <p className="text-label-sm uppercase tracking-wider text-primary-soft">
                    Contoh Kasus Bawaan
                  </p>
                  <h3 className="font-display font-bold text-headline-md text-white">
                    Beasiswa 1000 Anak Negeri
                  </h3>
                  <p className="text-body-sm text-on-surface-variant leading-relaxed">
                    Dilengkapi data awal 8 kriteria &amp; 5 alternatif yang bisa
                    langsung Anda ubah, tambah, hapus, atau reset kapan saja.
                  </p>
                </div>
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between bg-primary/15 px-4 py-3 rounded-lg border border-primary-soft/40">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-md bg-primary text-white font-bold text-xs flex items-center justify-center">
                        #1
                      </span>
                      <span className="font-semibold text-sm text-white">
                        Alternatif A2
                      </span>
                    </div>
                    <span className="font-mono font-bold text-sm text-primary-soft tabular-nums">
                      Vi = 0.6833
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-surface-container-high px-4 py-3 rounded-lg border border-outline">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-md bg-surface-container text-on-surface-variant font-bold text-xs flex items-center justify-center">
                        #2
                      </span>
                      <span className="font-semibold text-sm text-on-surface">
                        Alternatif A5
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-sm text-on-surface-variant tabular-nums">
                      Vi = 0.6642
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-surface-container-high px-4 py-3 rounded-lg border border-outline">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-md bg-surface-container text-on-surface-variant font-bold text-xs flex items-center justify-center">
                        #3
                      </span>
                      <span className="font-semibold text-sm text-on-surface">
                        Alternatif A1
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-sm text-on-surface-variant tabular-nums">
                      Vi = 0.6183
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="cara-kerja"
        className="bg-surface-container-low border-t border-outline py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-label-sm uppercase tracking-widest text-primary-soft">
              Metodologi
            </span>
            <h2 className="font-display font-bold text-headline-lg text-white mt-2">
              4 Langkah Perhitungan SAW
            </h2>
            <p className="text-body-md text-on-surface-variant mt-2">
              Simple Additive Weighting mencari penjumlahan terbobot dari rating
              kinerja pada setiap alternatif di semua atribut.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="card-obsidian rounded-2xl p-6 hover:border-primary-soft/40 transition-colors">
              <div className="w-11 h-11 rounded-md bg-primary/20 text-primary-soft border border-primary/40 flex items-center justify-center mb-4 font-display font-bold">
                01
              </div>
              <h3 className="font-display font-bold text-white text-title-md mb-2">
                Kriteria &amp; Bobot (W)
              </h3>
              <p className="text-body-sm text-on-surface-variant leading-relaxed">
                Tentukan kriteria penilaian, persentase bobot (total 100%),
                serta sifat atribut Benefit atau Cost.
              </p>
            </div>
            <div className="card-obsidian rounded-2xl p-6 hover:border-primary-soft/40 transition-colors">
              <div className="w-11 h-11 rounded-md bg-primary/20 text-primary-soft border border-primary/40 flex items-center justify-center mb-4 font-display font-bold">
                02
              </div>
              <h3 className="font-display font-bold text-white text-title-md mb-2">
                Matriks Keputusan (X)
              </h3>
              <p className="text-body-sm text-on-surface-variant leading-relaxed">
                Susun alternatif (A1, A2, ...) dan masukkan nilai skor kecocokan
                untuk setiap kriteria.
              </p>
            </div>
            <div className="card-obsidian rounded-2xl p-6 hover:border-primary-soft/40 transition-colors">
              <div className="w-11 h-11 rounded-md bg-primary/20 text-primary-soft border border-primary/40 flex items-center justify-center mb-4 font-display font-bold">
                03
              </div>
              <h3 className="font-display font-bold text-white text-title-md mb-2">
                Normalisasi (R)
              </h3>
              <p className="text-body-sm text-on-surface-variant leading-relaxed">
                Benefit:{" "}
                <code className="text-primary-soft font-mono">
                  xij / max(xj)
                </code>
                <br />
                Cost:{" "}
                <code className="text-warning font-mono">min(xj) / xij</code>
              </p>
            </div>
            <div className="card-obsidian rounded-2xl p-6 hover:border-success/40 transition-colors">
              <div className="w-11 h-11 rounded-md bg-success/15 text-success border border-success/30 flex items-center justify-center mb-4 font-display font-bold">
                04
              </div>
              <h3 className="font-display font-bold text-white text-title-md mb-2">
                Perankingan (Vi)
              </h3>
              <p className="text-body-sm text-on-surface-variant leading-relaxed text-balance">
                Hitung{" "}
                <code className="text-success font-mono">
                  Vi = Σ(wj × rij)
                </code>
                . Nilai Vi tertinggi menjadi alternatif terbaik (Rank #1).
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="py-6 border-t border-outline text-center text-body-sm text-on-surface-variant">
        SPK Metode SAW (Simple Additive Weighting) • Obsidian Indigo Dashboard
      </footer>
    </div>
  );
}
