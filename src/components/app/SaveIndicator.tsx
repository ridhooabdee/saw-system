"use client";

import { useData } from "./DataProvider";

export function SaveIndicator() {
  const { statusSimpan, cobaSimpanLagi } = useData();

  if (statusSimpan === "idle") return null;

  if (statusSimpan === "gagal") {
    return (
      <button
        type="button"
        onClick={cobaSimpanLagi}
        title="Klik untuk mencoba menyimpan ulang"
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-body-sm font-semibold bg-warning/15 text-warning border border-warning/30 hover:bg-warning/25 transition-colors"
      >
        <i className="fa-solid fa-triangle-exclamation"></i>
        <span>Gagal menyimpan • Coba lagi</span>
      </button>
    );
  }

  const menyimpan = statusSimpan === "menyimpan";
  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-body-sm font-semibold border ${
        menyimpan
          ? "bg-surface-container text-on-surface-variant border-outline"
          : "bg-success/15 text-success border-success/30"
      }`}
    >
      <i
        className={`fa-solid ${
          menyimpan ? "fa-spinner fa-spin" : "fa-circle-check"
        }`}
      ></i>
      <span>{menyimpan ? "Menyimpan..." : "Tersimpan"}</span>
    </span>
  );
}
