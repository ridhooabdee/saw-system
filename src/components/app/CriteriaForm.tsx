"use client";

import { useState } from "react";
import { parseNilaiInput } from "@/lib/nilaiInput";
import type { TipeKriteria } from "@/lib/saw";
import { useData } from "./DataProvider";
import { useToast } from "./Toast";

export function CriteriaForm() {
  const { tambahKriteria } = useData();
  const { showToast } = useToast();
  const [kode, setKode] = useState("");
  const [nama, setNama] = useState("");
  const [bobotRaw, setBobotRaw] = useState("");
  const [tipe, setTipe] = useState<TipeKriteria>("benefit");
  const [galatBobot, setGalatBobot] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const kodeBersih = kode.trim();
    const namaBersih = nama.trim();
    const bobot = parseNilaiInput(bobotRaw);

    if (bobot === null || bobot < 0 || bobot > 100) {
      setGalatBobot(true);
      showToast("Bobot harus berupa angka 0–100", true);
      return;
    }
    if (!kodeBersih || !namaBersih) return;

    tambahKriteria({ kode: kodeBersih, nama: namaBersih, bobot, tipe });
    setKode("");
    setNama("");
    setBobotRaw("");
    setTipe("benefit");
    setGalatBobot(false);
    showToast(`Kriteria ${kodeBersih} berhasil ditambahkan`);
  }

  return (
    <div className="card-obsidian rounded-2xl p-5 sm:p-6">
      <h3
        id="judul-tambah-kriteria"
        className="font-display font-bold text-white text-title-md mb-4 flex items-center gap-2"
      >
        <i className="fa-solid fa-circle-plus text-primary-soft"></i>
        Tambah Kriteria Baru
      </h3>
      <form
        onSubmit={handleSubmit}
        aria-labelledby="judul-tambah-kriteria"
        className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-2">
          <label
            htmlFor="newCritCode"
            className="block text-body-sm font-semibold text-on-surface-variant mb-1"
          >
            Kode
          </label>
          <input
            id="newCritCode"
            name="kode"
            type="text"
            value={kode}
            onChange={(e) => setKode(e.target.value)}
            placeholder="C9"
            required
            maxLength={20}
            className="w-full px-3 py-2.5 rounded-md bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 text-white placeholder-on-surface-variant/60 outline-none text-body-md"
          />
        </div>
        <div className="sm:col-span-4">
          <label
            htmlFor="newCritName"
            className="block text-body-sm font-semibold text-on-surface-variant mb-1"
          >
            Nama Kriteria
          </label>
          <input
            id="newCritName"
            name="nama"
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Misal: Kehadiran / Wawancara"
            required
            maxLength={120}
            className="w-full px-3 py-2.5 rounded-md bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 text-white placeholder-on-surface-variant/60 outline-none text-body-md"
          />
        </div>
        <div className="sm:col-span-2">
          <label
            htmlFor="newCritWeight"
            className="block text-body-sm font-semibold text-on-surface-variant mb-1"
          >
            Bobot (%)
          </label>
          <input
            id="newCritWeight"
            name="bobot"
            type="text"
            inputMode="decimal"
            value={bobotRaw}
            onChange={(e) => {
              setBobotRaw(e.target.value);
              setGalatBobot(false);
            }}
            placeholder="10"
            required
            aria-invalid={galatBobot}
            aria-describedby={galatBobot ? "newCritWeightError" : undefined}
            className="w-full px-3 py-2.5 rounded-md bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 text-white placeholder-on-surface-variant/60 outline-none text-body-md font-mono"
          />
          {galatBobot && (
            <p
              id="newCritWeightError"
              role="alert"
              className="text-body-sm text-rose-300 mt-1"
            >
              Bobot harus angka 0–100.
            </p>
          )}
        </div>
        <div className="sm:col-span-2">
          <label
            htmlFor="newCritType"
            className="block text-body-sm font-semibold text-on-surface-variant mb-1"
          >
            Jenis Atribut
          </label>
          <select
            id="newCritType"
            name="tipe"
            value={tipe}
            onChange={(e) => setTipe(e.target.value as TipeKriteria)}
            className="w-full px-3 py-2.5 rounded-md bg-surface-container-high border border-outline focus:border-primary-soft focus-visible:ring-2 focus-visible:ring-primary text-white outline-none text-body-md"
          >
            <option value="benefit">Benefit</option>
            <option value="cost">Cost</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-full btn-indigo text-on-primary text-label-lg"
          >
            <i className="fa-solid fa-plus mr-1"></i> Tambah
          </button>
        </div>
      </form>
    </div>
  );
}
