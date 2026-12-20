"use client";

import { useState } from "react";
import { useData } from "@/components/app/DataProvider";
import { MatrixTable } from "@/components/app/MatrixTable";
import { useToast } from "@/components/app/Toast";

export default function MatriksPage() {
  const { state, tambahAlternatif } = useData();
  const { showToast } = useToast();
  const [nama, setNama] = useState("");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const bersih = nama.trim() || `A${state.alternatif.length + 1}`;
    tambahAlternatif(bersih);
    setNama("");
    showToast(`Alternatif ${bersih} ditambahkan`);
  }

  return (
    <section className="space-y-6 view-fade">
      <form
        onSubmit={handleSubmit}
        aria-label="Tambah alternatif baru"
        className="card-obsidian rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end gap-3"
      >
        <div className="flex-1">
          <label
            htmlFor="newAltName"
            className="block text-body-sm font-semibold text-on-surface-variant mb-1"
          >
            Tambah Alternatif Baru (misal: A6, Budi, dll.)
          </label>
          <input
            id="newAltName"
            name="nama"
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Masukkan nama / kode alternatif"
            maxLength={120}
            className="w-full px-3.5 py-2.5 rounded-md bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 text-white placeholder-on-surface-variant/60 outline-none text-body-md"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full btn-indigo text-on-primary text-label-lg"
        >
          <i className="fa-solid fa-plus"></i>
          <span>Tambah Alternatif</span>
        </button>
      </form>

      <MatrixTable />
    </section>
  );
}
