"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useData } from "./DataProvider";
import { SaveIndicator } from "./SaveIndicator";
import { useToast } from "./Toast";

interface MetaHalaman {
  judul: string;
  subjudul: string;
}

const META_HALAMAN: Record<string, MetaHalaman> = {
  "/app": {
    judul: "Dashboard & Hasil",
    subjudul:
      "Ringkasan perhitungan SPK Metode Simple Additive Weighting (SAW)",
  },
  "/app/kriteria": {
    judul: "Kriteria & Bobot",
    subjudul:
      "Tambah, edit, atau hapus kriteria beserta bobot (%) dan sifat Benefit/Cost",
  },
  "/app/matriks": {
    judul: "Matriks Keputusan (X)",
    subjudul: "Kelola daftar alternatif dan masukkan nilai skor setiap kriteria",
  },
  "/app/normalisasi": {
    judul: "Normalisasi (R) & Vi",
    subjudul:
      "Perhitungan real-time matriks normalisasi, pembobotan, dan peringkat akhir",
  },
  "/app/konsistensi": {
    judul: "Cek Konsistensi Data",
    subjudul:
      "Audit kelayakan bobot, nilai kosong/nol pada Cost, dan kelengkapan matriks",
  },
};

const MENU_UTAMA = [
  {
    href: "/app",
    label: "Dashboard & Hasil",
    ikon: "fa-chart-pie",
    badge: null,
  },
  {
    href: "/app/kriteria",
    label: "Kriteria & Bobot",
    ikon: "fa-sliders",
    badge: "kriteria",
  },
  {
    href: "/app/matriks",
    label: "Matriks Keputusan (X)",
    ikon: "fa-table-cells",
    badge: null,
  },
  {
    href: "/app/normalisasi",
    label: "Normalisasi (R) & Vi",
    ikon: "fa-calculator",
    badge: null,
  },
] as const;

export function AppShell({
  username,
  children,
}: {
  username: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, audit, kosongkanData, flushSimpan } = useData();
  const { showToast } = useToast();
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false);
  const [keluar, setKeluar] = useState(false);

  const meta = META_HALAMAN[pathname] ?? META_HALAMAN["/app"];
  const namaTampil = username
    ? username.charAt(0).toUpperCase() + username.slice(1)
    : "";
  const inisial = username.slice(0, 2).toUpperCase();
  const warnCount = audit.warnCount;

  useEffect(() => {
    setSidebarTerbuka(false);
  }, [pathname]);

  useEffect(() => {
    const pesan = sessionStorage.getItem("spk-toast");
    if (pesan) {
      sessionStorage.removeItem("spk-toast");
      showToast(pesan);
    }
  }, [showToast]);

  async function handleDataBaru() {
    const yakin = window.confirm(
      "Kosongkan semua data kriteria, alternatif, nilai, dan riwayat perhitungan?",
    );
    if (!yakin) return;
    await kosongkanData();
  }

  async function handleLogout() {
    if (keluar) return;
    setKeluar(true);
    let tersimpan = false;
    try {
      tersimpan = await flushSimpan();
    } catch {
      tersimpan = false;
    }
    if (!tersimpan) {
      setKeluar(false);
      return;
    }
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Tetap arahkan ke halaman utama walau permintaan gagal.
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen w-full flex overflow-x-hidden bg-surface relative">
      <div className="fixed top-0 left-0 w-[520px] h-[360px] ambient-indigo-glow pointer-events-none z-0"></div>

      {sidebarTerbuka && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarTerbuka(false)}
          aria-hidden="true"
        ></div>
      )}

      <aside
        id="sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-72 sidebar-obsidian text-on-surface-variant transform transition-transform duration-300 ease-in-out flex flex-col ${
          sidebarTerbuka ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="p-6 border-b border-outline flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md btn-indigo flex items-center justify-center text-white">
              <i className="fa-solid fa-layer-group text-base"></i>
            </div>
            <div>
              <h1 className="font-display font-bold text-white text-title-md leading-tight">
                SPK Metode SAW
              </h1>
              <p className="text-label-sm text-primary-soft tracking-wide">
                DINAMIS &amp; REAL-TIME
              </p>
            </div>
          </div>
          <button
            type="button"
            className="lg:hidden text-on-surface-variant hover:text-white p-1"
            onClick={() => setSidebarTerbuka(false)}
            aria-label="Tutup menu navigasi"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>

        <nav
          className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto"
          aria-label="Navigasi utama"
        >
          <p className="px-4 pb-1.5 text-label-sm uppercase tracking-widest text-on-surface-variant/70">
            MAIN
          </p>

          {MENU_UTAMA.map((menu) => {
            const aktif = pathname === menu.href;
            return (
              <Link
                key={menu.href}
                href={menu.href}
                className={`nav-item ${
                  aktif ? "active" : ""
                } w-full flex items-center gap-3.5 px-4 py-3 rounded-md text-label-lg text-left`}
                aria-current={aktif ? "page" : undefined}
              >
                <i
                  className={`fa-solid ${menu.ikon} w-5 text-center text-base ${
                    aktif ? "text-primary-soft" : "text-on-surface-variant"
                  }`}
                ></i>
                <span>{menu.label}</span>
                {menu.badge === "kriteria" && (
                  <span className="ml-auto min-w-6 h-6 px-2 rounded-full bg-primary/25 text-primary-soft border border-primary-soft/30 text-xs font-bold flex items-center justify-center tabular-nums">
                    {state.kriteria.length}
                  </span>
                )}
              </Link>
            );
          })}

          <p className="px-4 pt-6 pb-1.5 text-label-sm uppercase tracking-widest text-on-surface-variant/70">
            AUDIT DATA
          </p>

          <Link
            href="/app/konsistensi"
            className={`nav-item ${
              pathname === "/app/konsistensi" ? "active" : ""
            } w-full flex items-center gap-3.5 px-4 py-3 rounded-md text-label-lg text-left`}
            aria-current={pathname === "/app/konsistensi" ? "page" : undefined}
          >
            <i
              className={`fa-solid fa-clipboard-check w-5 text-center text-base ${
                pathname === "/app/konsistensi"
                  ? "text-primary-soft"
                  : "text-on-surface-variant"
              }`}
            ></i>
            <span>Cek Konsistensi</span>
            <span
              className={`ml-auto min-w-6 h-6 px-2 rounded-full border text-xs font-bold flex items-center justify-center tabular-nums ${
                warnCount > 0
                  ? "bg-warning/15 text-warning border-warning/30"
                  : "bg-success/15 text-success border-success/30"
              }`}
            >
              {warnCount}
            </span>
          </Link>
        </nav>

        <div className="p-4 border-t border-outline space-y-3">
          <div className="flex items-center gap-3 px-2 py-1.5 rounded-lg bg-surface-container border border-outline">
            <div className="w-9 h-9 rounded-full bg-primary/25 border border-primary-soft/40 flex items-center justify-center text-primary-soft font-bold text-xs">
              {inisial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-body-sm font-semibold text-white truncate">
                {namaTampil}
              </p>
              <p className="text-body-sm text-on-surface-variant truncate">
                Pengelola SPK
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={keluar}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-surface-container hover:bg-error/15 text-on-surface-variant hover:text-rose-300 border border-outline hover:border-error/40 text-body-sm font-semibold transition-all disabled:opacity-60"
          >
            <i className="fa-solid fa-right-from-bracket"></i>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col lg:pl-72 min-w-0 relative z-10">
        <header className="sticky top-0 z-20 bg-surface-container-low/90 backdrop-blur-md border-b border-outline px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="lg:hidden p-2 rounded-md text-on-surface-variant hover:text-white hover:bg-surface-container-high border border-outline"
                onClick={() => setSidebarTerbuka((buka) => !buka)}
                aria-label="Buka menu navigasi"
                aria-expanded={sidebarTerbuka}
                aria-controls="sidebar"
              >
                <i className="fa-solid fa-bars"></i>
              </button>
              <div>
                <h2 className="font-display font-bold text-white text-headline-md leading-tight">
                  {meta.judul}
                </h2>
                <p className="text-body-sm text-on-surface-variant mt-0.5">
                  {meta.subjudul}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <SaveIndicator />
              <button
                type="button"
                onClick={handleDataBaru}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-body-sm font-semibold btn-indigo text-on-primary"
                title="Kosongkan untuk mulai input dari awal"
              >
                <i className="fa-solid fa-eraser"></i>
                <span>Data Baru</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>

        <footer className="px-6 py-4 text-center text-body-sm text-on-surface-variant border-t border-outline bg-surface-container-low/60">
          SPK Metode SAW (Simple Additive Weighting) • Obsidian Indigo
          Dashboard
        </footer>
      </div>
    </div>
  );
}
