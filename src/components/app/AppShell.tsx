"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Proyek } from "@/db/queries";
import { authClient } from "@/lib/auth-client";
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
  "/app/profil": {
    judul: "Profil Akun",
    subjudul:
      "Kelola username, email, password, dan metode masuk akun Anda",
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

async function bacaPesanError(res: Response, fallback: string): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object") {
      const error = (data as { error?: { pesan?: unknown } }).error;
      if (typeof error?.pesan === "string" && error.pesan.trim() !== "") {
        return error.pesan;
      }
    }
  } catch {
    // Gunakan pesan cadangan bila body respons bukan JSON.
  }
  return fallback;
}

function bukaDialog(dialog: HTMLDialogElement | null): void {
  if (!dialog || dialog.hasAttribute("open")) return;
  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function tutupDialog(dialog: HTMLDialogElement | null): void {
  if (!dialog) return;
  if (typeof dialog.close === "function") {
    dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
}

export function AppShell({
  username,
  proyek,
  proyekAktifId,
  children,
}: {
  username: string;
  proyek: Proyek[];
  proyekAktifId: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, audit, kosongkanData, flushSimpan } = useData();
  const { showToast } = useToast();
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false);
  const [keluar, setKeluar] = useState(false);
  const [pilihanProyek, setPilihanProyek] = useState(proyekAktifId);
  const [sedangPindah, setSedangPindah] = useState(false);

  const kelolaDialogRef = useRef<HTMLDialogElement | null>(null);
  const hapusDialogRef = useRef<HTMLDialogElement | null>(null);
  const [namaBaru, setNamaBaru] = useState("");
  const [galatKelola, setGalatKelola] = useState<string | null>(null);
  const [sibukKelola, setSibukKelola] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editNama, setEditNama] = useState("");
  const [hapusTarget, setHapusTarget] = useState<Proyek | null>(null);
  const [galatHapus, setGalatHapus] = useState<string | null>(null);
  const [sibukHapus, setSibukHapus] = useState(false);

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
    setPilihanProyek(proyekAktifId);
  }, [proyekAktifId]);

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
      showToast("Gagal menyimpan perubahan. Logout dibatalkan.", true);
      setKeluar(false);
      return;
    }
    try {
      await authClient.signOut();
    } catch {
      // Tetap arahkan ke halaman login walau permintaan gagal.
    }
    router.replace("/login");
    router.refresh();
  }

  async function flushSebelumAksi(): Promise<boolean> {
    try {
      return await flushSimpan();
    } catch {
      return false;
    }
  }

  async function handlePilihProyek(e: React.ChangeEvent<HTMLSelectElement>) {
    const targetId = e.target.value;
    if (targetId === proyekAktifId || sedangPindah) {
      setPilihanProyek(proyekAktifId);
      return;
    }
    const target = proyek.find((p) => p.id === targetId);
    setPilihanProyek(targetId);
    setSedangPindah(true);

    const tersimpan = await flushSebelumAksi();
    if (!tersimpan) {
      setPilihanProyek(proyekAktifId);
      setSedangPindah(false);
      showToast("Gagal menyimpan perubahan. Proyek tidak dipindahkan.", true);
      return;
    }

    try {
      const res = await fetch(`/api/proyek/${targetId}/pilih`, {
        method: "POST",
      });
      if (!res.ok) {
        const pesan = await bacaPesanError(res, "Gagal berpindah proyek.");
        setPilihanProyek(proyekAktifId);
        showToast(pesan, true);
        return;
      }
      showToast(`Berpindah ke proyek ${target?.nama ?? "yang dipilih"}`);
      router.refresh();
    } catch {
      setPilihanProyek(proyekAktifId);
      showToast("Gagal berpindah proyek.", true);
    } finally {
      setSedangPindah(false);
    }
  }

  function bukaKelolaProyek() {
    const dialog = kelolaDialogRef.current;
    if (!dialog || dialog.hasAttribute("open")) return;
    setGalatKelola(null);
    setEditId(null);
    setEditNama("");
    bukaDialog(dialog);
  }

  function resetKelola() {
    setGalatKelola(null);
    setEditId(null);
    setEditNama("");
    setNamaBaru("");
  }

  async function handleTambahProyek(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sibukKelola) return;
    const nama = namaBaru.trim();
    if (!nama) {
      setGalatKelola("Nama proyek wajib diisi.");
      return;
    }
    setSibukKelola(true);
    setGalatKelola(null);

    const tersimpan = await flushSebelumAksi();
    if (!tersimpan) {
      setGalatKelola("Gagal menyimpan perubahan. Proyek tidak ditambahkan.");
      setSibukKelola(false);
      return;
    }

    try {
      const res = await fetch("/api/proyek", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nama }),
      });
      if (!res.ok) {
        setGalatKelola(await bacaPesanError(res, "Gagal menambah proyek."));
        return;
      }
      const data: unknown = await res.json();
      const namaProyek =
        (data as { proyek?: { nama?: unknown } })?.proyek?.nama ?? nama;
      setNamaBaru("");
      showToast(`Proyek ${String(namaProyek)} ditambahkan`);
      router.refresh();
    } catch {
      setGalatKelola("Gagal menambah proyek.");
    } finally {
      setSibukKelola(false);
    }
  }

  function mulaiUbahNama(p: Proyek) {
    setGalatKelola(null);
    setEditId(p.id);
    setEditNama(p.nama);
  }

  async function handleUbahNama(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editId || sibukKelola) return;
    const nama = editNama.trim();
    if (!nama) {
      setGalatKelola("Nama proyek wajib diisi.");
      return;
    }
    setSibukKelola(true);
    setGalatKelola(null);

    const tersimpan = await flushSebelumAksi();
    if (!tersimpan) {
      setGalatKelola("Gagal menyimpan perubahan. Nama proyek tidak diubah.");
      setSibukKelola(false);
      return;
    }

    try {
      const res = await fetch(`/api/proyek/${editId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nama }),
      });
      if (!res.ok) {
        setGalatKelola(await bacaPesanError(res, "Gagal mengubah nama proyek."));
        return;
      }
      const data: unknown = await res.json();
      const namaBaruProyek =
        (data as { proyek?: { nama?: unknown } })?.proyek?.nama ?? nama;
      setEditId(null);
      setEditNama("");
      showToast(`Nama proyek ${String(namaBaruProyek)} diperbarui`);
      router.refresh();
    } catch {
      setGalatKelola("Gagal mengubah nama proyek.");
    } finally {
      setSibukKelola(false);
    }
  }

  function mulaiHapusProyek(p: Proyek) {
    if (proyek.length <= 1) return;
    setGalatHapus(null);
    setHapusTarget(p);
    bukaDialog(hapusDialogRef.current);
  }

  function batalHapusProyek() {
    tutupDialog(hapusDialogRef.current);
    setHapusTarget(null);
    setGalatHapus(null);
  }

  async function handleKonfirmasiHapus() {
    if (!hapusTarget || sibukHapus) return;
    const target = hapusTarget;
    setSibukHapus(true);
    setGalatHapus(null);

    const tersimpan = await flushSebelumAksi();
    if (!tersimpan) {
      setGalatHapus("Gagal menyimpan perubahan. Proyek tidak dihapus.");
      setSibukHapus(false);
      return;
    }

    try {
      const res = await fetch(`/api/proyek/${target.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setGalatHapus(await bacaPesanError(res, "Gagal menghapus proyek."));
        return;
      }
      showToast(`Proyek ${target.nama} dihapus`);
      tutupDialog(hapusDialogRef.current);
      setHapusTarget(null);
      setGalatHapus(null);
      router.refresh();
    } catch {
      setGalatHapus("Gagal menghapus proyek.");
    } finally {
      setSibukHapus(false);
    }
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

        <div className="px-4 pt-4">
          <label
            htmlFor="pilih-proyek"
            className="block px-1 pb-1.5 text-label-sm uppercase tracking-widest text-on-surface-variant/70"
          >
            Proyek Aktif
          </label>
          <select
            id="pilih-proyek"
            value={pilihanProyek}
            onChange={handlePilihProyek}
            disabled={sedangPindah}
            className="w-full rounded-md border border-outline bg-surface-container px-3 py-2 text-body-sm font-semibold text-on-surface focus:border-primary-soft focus:ring-primary-soft/40 disabled:opacity-60"
          >
            {proyek.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={bukaKelolaProyek}
            aria-haspopup="dialog"
            className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-outline bg-surface-container hover:bg-surface-container-high text-body-sm font-semibold text-on-surface-variant hover:text-white transition-all"
          >
            <i className="fa-solid fa-folder-tree text-xs"></i>
            <span>Kelola Proyek</span>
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
          <Link
            href="/app/profil"
            aria-current={pathname === "/app/profil" ? "page" : undefined}
            className={`nav-item ${
              pathname === "/app/profil" ? "active" : ""
            } flex items-center gap-3 px-2 py-1.5 rounded-lg bg-surface-container border border-outline hover:border-primary-soft/60 transition-colors`}
          >
            <div className="w-9 h-9 rounded-full bg-primary/25 border border-primary-soft/40 flex items-center justify-center text-primary-soft font-bold text-xs">
              {inisial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-body-sm font-semibold text-white truncate">
                {namaTampil}
              </p>
              <p
                className={`text-body-sm truncate ${
                  pathname === "/app/profil"
                    ? "text-primary-soft"
                    : "text-on-surface-variant"
                }`}
              >
                Profil Akun
              </p>
            </div>
            <i className="fa-solid fa-chevron-right text-xs text-on-surface-variant"></i>
          </Link>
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

      <dialog
        ref={kelolaDialogRef}
        onClose={resetKelola}
        aria-labelledby="judul-kelola-proyek"
        className="fixed inset-0 m-auto w-[min(92vw,34rem)] max-h-[85vh] overflow-y-auto rounded-2xl border border-outline bg-surface-container p-0 text-on-surface shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="judul-kelola-proyek"
                className="font-display font-bold text-white text-headline-md"
              >
                Kelola Proyek
              </h2>
              <p className="text-body-sm text-on-surface-variant mt-0.5">
                Setiap proyek memiliki kriteria, alternatif, nilai, dan riwayat
                perhitungan sendiri.
              </p>
            </div>
            <button
              type="button"
              onClick={() => tutupDialog(kelolaDialogRef.current)}
              aria-label="Tutup dialog kelola proyek"
              className="p-2 rounded-md text-on-surface-variant hover:text-white hover:bg-surface-container-high border border-outline"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          {galatKelola && (
            <p
              role="alert"
              className="rounded-md border border-error/40 bg-error/10 px-3 py-2 text-body-sm text-rose-300"
            >
              {galatKelola}
            </p>
          )}

          <form onSubmit={handleTambahProyek} className="space-y-2">
            <label
              htmlFor="nama-proyek-baru"
              className="block text-body-sm font-semibold text-on-surface-variant"
            >
              Nama proyek baru
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="nama-proyek-baru"
                name="nama-proyek-baru"
                type="text"
                value={namaBaru}
                onChange={(e) => setNamaBaru(e.target.value)}
                maxLength={100}
                placeholder="Contoh: Seleksi Beasiswa 2026"
                className="flex-1 rounded-md border border-outline bg-surface-container-low px-3 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary-soft focus:ring-primary-soft/40"
              />
              <button
                type="submit"
                disabled={sibukKelola}
                className="px-4 py-2 rounded-md btn-indigo text-body-sm font-semibold text-on-primary disabled:opacity-60 whitespace-nowrap"
              >
                Tambah Proyek
              </button>
            </div>
          </form>

          <div>
            <p className="text-label-sm uppercase tracking-widest text-on-surface-variant/70 pb-2">
              Daftar Proyek
            </p>
            <ul className="space-y-2">
              {proyek.map((p) => {
                const sedangEdit = editId === p.id;
                const terakhir = proyek.length <= 1;
                return (
                  <li
                    key={p.id}
                    className="rounded-lg border border-outline bg-surface-container-low px-3 py-2.5 flex items-center gap-2"
                  >
                    {sedangEdit ? (
                      <form
                        onSubmit={handleUbahNama}
                        className="flex-1 flex flex-col sm:flex-row sm:items-end gap-2"
                      >
                        <div className="flex-1">
                          <label
                            htmlFor="edit-nama-proyek"
                            className="block text-body-sm font-semibold text-on-surface-variant pb-1"
                          >
                            Nama baru
                          </label>
                          <input
                            id="edit-nama-proyek"
                            name="edit-nama-proyek"
                            type="text"
                            value={editNama}
                            onChange={(e) => setEditNama(e.target.value)}
                            maxLength={100}
                            className="w-full rounded-md border border-outline bg-surface-container px-3 py-1.5 text-body-sm text-on-surface focus:border-primary-soft focus:ring-primary-soft/40"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={sibukKelola}
                            className="px-3 py-1.5 rounded-md btn-indigo text-body-sm font-semibold text-on-primary disabled:opacity-60 whitespace-nowrap"
                          >
                            Simpan Nama
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditId(null);
                              setEditNama("");
                              setGalatKelola(null);
                            }}
                            className="px-3 py-1.5 rounded-md border border-outline text-body-sm font-semibold text-on-surface-variant hover:text-white"
                          >
                            Batal
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <p className="text-body-md font-semibold text-white truncate">
                            {p.nama}
                          </p>
                          {p.id === proyekAktifId && (
                            <p className="text-body-sm text-primary-soft">
                              Sedang aktif
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => mulaiUbahNama(p)}
                          aria-label={`Ubah nama proyek ${p.nama}`}
                          className="p-2 rounded-md border border-outline text-on-surface-variant hover:text-white hover:bg-surface-container-high"
                        >
                          <i className="fa-solid fa-pen text-xs"></i>
                        </button>
                        <button
                          type="button"
                          onClick={() => mulaiHapusProyek(p)}
                          disabled={terakhir}
                          aria-label={`Hapus proyek ${p.nama}`}
                          className="p-2 rounded-md border border-outline text-on-surface-variant hover:text-rose-300 hover:border-error/40 hover:bg-error/10 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <i className="fa-solid fa-trash text-xs"></i>
                        </button>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            {proyek.length <= 1 && (
              <p className="mt-2 text-body-sm text-on-surface-variant">
                Proyek terakhir tidak dapat dihapus.
              </p>
            )}
          </div>
        </div>
      </dialog>

      <dialog
        ref={hapusDialogRef}
        onClose={() => {
          setHapusTarget(null);
          setGalatHapus(null);
        }}
        aria-labelledby="judul-hapus-proyek"
        className="fixed inset-0 m-auto w-[min(92vw,28rem)] max-h-[85vh] overflow-y-auto rounded-2xl border border-outline bg-surface-container p-0 text-on-surface shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        <div className="p-5 sm:p-6 space-y-4">
          <h2
            id="judul-hapus-proyek"
            className="font-display font-bold text-white text-headline-md"
          >
            Hapus Proyek?
          </h2>
          <p className="text-body-md text-on-surface-variant">
            Proyek{" "}
            <strong className="text-white">{hapusTarget?.nama ?? ""}</strong>{" "}
            beserta seluruh kriteria, alternatif, nilai, dan riwayat
            perhitungannya akan dihapus permanen.
          </p>
          {galatHapus && (
            <p
              role="alert"
              className="rounded-md border border-error/40 bg-error/10 px-3 py-2 text-body-sm text-rose-300"
            >
              {galatHapus}
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={batalHapusProyek}
              disabled={sibukHapus}
              className="px-4 py-2 rounded-md border border-outline text-body-sm font-semibold text-on-surface-variant hover:text-white disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleKonfirmasiHapus}
              disabled={sibukHapus}
              className="px-4 py-2 rounded-md bg-error/90 hover:bg-error text-body-sm font-semibold text-white disabled:opacity-60"
            >
              Hapus Proyek
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
