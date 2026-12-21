"use client";

import { useRouter } from "next/navigation";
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
import { SinkronState, type StatusSimpan } from "@/lib/sinkron";
import { useToast } from "./Toast";

export type { StatusSimpan };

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
  flushSimpan: () => Promise<boolean>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({
  projectId,
  initialState,
  initialVersi,
  children,
}: {
  projectId: string;
  initialState: StateData;
  initialVersi: number;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<StateData>(initialState);
  const [statusSimpan, setStatusSimpan] = useState<StatusSimpan>("idle");
  const stateRef = useRef(state);
  const router = useRouter();
  const { showToast } = useToast();
  const sinkronRef = useRef<SinkronState | null>(null);

  if (!sinkronRef.current) {
    sinkronRef.current = new SinkronState({
      ambilState: () => stateRef.current,
      versiAwal: initialVersi,
      projectId,
      onStatus: (status) => setStatusSimpan(status),
      onToast: (pesan, error) => showToast(pesan, error),
      onSesiBerakhir: () => {
        showToast("Sesi berakhir, silakan masuk kembali", true);
        router.replace("/login");
        router.refresh();
      },
      onKonflik: () => {
        showToast(
          "Data telah diubah di tab atau perangkat lain. Muat ulang halaman.",
          true,
        );
      },
    });
  }

  useEffect(() => {
    const sinkron = sinkronRef.current;
    if (!sinkron) return;

    const saatVisibilityBerubah = () => {
      if (document.visibilityState === "hidden") {
        void sinkron.simpan(false);
      }
    };
    const saatPageHide = () => {
      sinkron.flushKeepalive();
    };

    document.addEventListener("visibilitychange", saatVisibilityBerubah);
    window.addEventListener("pagehide", saatPageHide);

    return () => {
      document.removeEventListener("visibilitychange", saatVisibilityBerubah);
      window.removeEventListener("pagehide", saatPageHide);
      sinkron.flushKeepalive();
    };
  }, []);

  const perbarui = useCallback(
    (ubah: (sebelum: StateData) => StateData) => {
      const berikut = ubah(stateRef.current);
      stateRef.current = berikut;
      setState(berikut);
      sinkronRef.current?.jadwalkanSimpan();
    },
    [],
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
    const berhasil = (await sinkronRef.current?.kosongkan()) ?? false;
    if (!berhasil) return;
    const kosong: StateData = { kriteria: [], alternatif: [] };
    stateRef.current = kosong;
    setState(kosong);
  }, []);

  const cobaSimpanLagi = useCallback(() => {
    void sinkronRef.current?.simpan(true);
  }, []);

  const flushSimpan = useCallback(() => {
    return sinkronRef.current?.flush() ?? Promise.resolve(false);
  }, []);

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
      flushSimpan,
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
      flushSimpan,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData harus dipakai di dalam DataProvider");
  return ctx;
}
