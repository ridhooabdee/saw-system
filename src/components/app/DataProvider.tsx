"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { StateData } from "@/db/queries";
import { auditData, type HasilAudit } from "@/lib/audit";
import { hitungSAW, type HasilSAW, type TipeKriteria } from "@/lib/saw";
import { useToast } from "./Toast";

export type StatusSimpan = "idle" | "menyimpan" | "tersimpan" | "gagal";

export interface KriteriaBaruInput {
  kode: string;
  nama: string;
  bobot: number;
  tipe: TipeKriteria;
}

export type UbahKriteriaInput = Partial<KriteriaBaruInput>;

interface DataContextValue {
  state: StateData;
  hasil: HasilSAW;
  audit: HasilAudit;
  statusSimpan: StatusSimpan;
  tambahKriteria: (input: KriteriaBaruInput) => void;
  ubahKriteria: (id: string, input: UbahKriteriaInput) => void;
  hapusKriteria: (id: string) => void;
  tambahAlternatif: (nama: string) => void;
  ubahAlternatif: (id: string, nama: string) => void;
  hapusAlternatif: (id: string) => void;
  ubahNilai: (alternatifId: string, kriteriaId: string, nilai: number) => void;
  kosongkanData: () => Promise<void>;
  cobaSimpanLagi: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({
  initialState,
  children,
}: {
  initialState: StateData;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<StateData>(initialState);
  const [statusSimpan, setStatusSimpan] = useState<StatusSimpan>("idle");
  const stateRef = useRef(state);
  const versiRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { showToast } = useToast();

  const simpan = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const versi = versiRef.current;
    const data = stateRef.current;
    setStatusSimpan("menyimpan");
    try {
      const res = await fetch("/api/state", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (versi === versiRef.current) setStatusSimpan("tersimpan");
    } catch {
      if (versi === versiRef.current) {
        setStatusSimpan("gagal");
        showToast("Gagal menyimpan data ke server", true);
      }
    }
  }, [showToast]);

  const jadwalkanSimpan = useCallback(() => {
    versiRef.current += 1;
    setStatusSimpan("menyimpan");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void simpan();
    }, 600);
  }, [simpan]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const perbarui = useCallback(
    (ubah: (sebelum: StateData) => StateData) => {
      const berikut = ubah(stateRef.current);
      stateRef.current = berikut;
      setState(berikut);
      jadwalkanSimpan();
    },
    [jadwalkanSimpan],
  );

  const tambahKriteria = useCallback(
    (input: KriteriaBaruInput) => {
      const id = crypto.randomUUID();
      perbarui((sebelum) => ({
        kriteria: [...sebelum.kriteria, { id, ...input }],
        alternatif: sebelum.alternatif.map((a) => ({
          ...a,
          nilai: { ...a.nilai, [id]: 1 },
        })),
      }));
    },
    [perbarui],
  );

  const ubahKriteria = useCallback(
    (id: string, input: UbahKriteriaInput) => {
      perbarui((sebelum) => ({
        kriteria: sebelum.kriteria.map((k) =>
          k.id === id ? { ...k, ...input } : k,
        ),
        alternatif: sebelum.alternatif,
      }));
    },
    [perbarui],
  );

  const hapusKriteria = useCallback(
    (id: string) => {
      perbarui((sebelum) => ({
        kriteria: sebelum.kriteria.filter((k) => k.id !== id),
        alternatif: sebelum.alternatif.map((a) => {
          const nilai = { ...a.nilai };
          delete nilai[id];
          return { ...a, nilai };
        }),
      }));
    },
    [perbarui],
  );

  const tambahAlternatif = useCallback(
    (nama: string) => {
      const id = crypto.randomUUID();
      perbarui((sebelum) => ({
        kriteria: sebelum.kriteria,
        alternatif: [
          ...sebelum.alternatif,
          {
            id,
            nama,
            nilai: Object.fromEntries(
              sebelum.kriteria.map((k) => [k.id, 1]),
            ),
          },
        ],
      }));
    },
    [perbarui],
  );

  const ubahAlternatif = useCallback(
    (id: string, nama: string) => {
      perbarui((sebelum) => ({
        kriteria: sebelum.kriteria,
        alternatif: sebelum.alternatif.map((a) =>
          a.id === id ? { ...a, nama } : a,
        ),
      }));
    },
    [perbarui],
  );

  const hapusAlternatif = useCallback(
    (id: string) => {
      perbarui((sebelum) => ({
        kriteria: sebelum.kriteria,
        alternatif: sebelum.alternatif.filter((a) => a.id !== id),
      }));
    },
    [perbarui],
  );

  const ubahNilai = useCallback(
    (alternatifId: string, kriteriaId: string, nilai: number) => {
      perbarui((sebelum) => ({
        kriteria: sebelum.kriteria,
        alternatif: sebelum.alternatif.map((a) =>
          a.id === alternatifId
            ? { ...a, nilai: { ...a.nilai, [kriteriaId]: nilai } }
            : a,
        ),
      }));
    },
    [perbarui],
  );

  const kosongkanData = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    versiRef.current += 1;
    const versi = versiRef.current;
    setStatusSimpan("menyimpan");
    try {
      const res = await fetch("/api/data/kosongkan", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (versi === versiRef.current) {
        const kosong: StateData = { kriteria: [], alternatif: [] };
        stateRef.current = kosong;
        setState(kosong);
        setStatusSimpan("tersimpan");
        showToast("Semua data berhasil dikosongkan");
      }
    } catch {
      if (versi === versiRef.current) {
        setStatusSimpan("gagal");
        showToast("Gagal mengosongkan data", true);
      }
    }
  }, [showToast]);

  const cobaSimpanLagi = useCallback(() => {
    void simpan();
  }, [simpan]);

  const hasil = useMemo(
    () => hitungSAW(state.kriteria, state.alternatif),
    [state],
  );
  const audit = useMemo(
    () => auditData(state.kriteria, state.alternatif, hasil.totalBobot),
    [state, hasil.totalBobot],
  );

  const value = useMemo<DataContextValue>(
    () => ({
      state,
      hasil,
      audit,
      statusSimpan,
      tambahKriteria,
      ubahKriteria,
      hapusKriteria,
      tambahAlternatif,
      ubahAlternatif,
      hapusAlternatif,
      ubahNilai,
      kosongkanData,
      cobaSimpanLagi,
    }),
    [
      state,
      hasil,
      audit,
      statusSimpan,
      tambahKriteria,
      ubahKriteria,
      hapusKriteria,
      tambahAlternatif,
      ubahAlternatif,
      hapusAlternatif,
      ubahNilai,
      kosongkanData,
      cobaSimpanLagi,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData harus dipakai di dalam DataProvider");
  return ctx;
}
