"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen w-full bg-surface flex items-center justify-center p-4 sm:p-6">
      <div className="card-obsidian rounded-2xl p-6 sm:p-8 max-w-md w-full text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-error/15 border border-error/30 flex items-center justify-center text-error">
          <i className="fa-solid fa-triangle-exclamation text-lg"></i>
        </div>
        <div>
          <h1 className="font-display font-bold text-white text-headline-md">
            Terjadi Kesalahan
          </h1>
          <p className="text-body-md text-on-surface-variant mt-1.5">
            Gagal memuat data. Periksa koneksi lalu coba lagi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full btn-indigo text-on-primary text-body-sm font-semibold"
        >
          <i className="fa-solid fa-rotate-right"></i>
          <span>Coba Lagi</span>
        </button>
      </div>
    </div>
  );
}
