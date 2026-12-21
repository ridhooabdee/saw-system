import type { StateData } from "@/db/queries";
import { HEADER_PROYEK } from "./versiState";

export type StatusSimpan = "idle" | "menyimpan" | "tersimpan" | "gagal";

const BATAS_KEEPALIVE_BYTE = 60 * 1024;

export interface OpsiSinkronState {
  ambilState: () => StateData;
  versiAwal: number;
  projectId: string;
  onStatus: (status: StatusSimpan) => void;
  onToast: (pesan: string, error?: boolean) => void;
  onSesiBerakhir: () => void;
  onKonflik: (versi?: number) => void;
  fetchImpl?: typeof fetch;
  debounceMs?: number;
}

interface PermintaanKosongkan {
  selesai: (berhasil: boolean) => void;
}

function ukuranByte(teks: string): number {
  return new TextEncoder().encode(teks).length;
}

async function bacaJson(
  res: Response,
): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object") {
      return data as Record<string, unknown>;
    }
  } catch {
    // Respons tanpa body JSON valid diperlakukan sebagai data kosong.
  }
  return null;
}

function pesanErrorDari(data: Record<string, unknown> | null): string | null {
  const error = data?.error;
  if (!error || typeof error !== "object") return null;
  const pesan = (error as Record<string, unknown>).pesan;
  return typeof pesan === "string" && pesan.trim() !== "" ? pesan : null;
}

export class SinkronState {
  private readonly ambilState: () => StateData;
  private readonly projectId: string;
  private readonly onStatus: (status: StatusSimpan) => void;
  private readonly onToast: (pesan: string, error?: boolean) => void;
  private readonly onSesiBerakhir: () => void;
  private readonly onKonflik: (versi?: number) => void;
  private readonly fetchImpl: typeof fetch;
  private readonly debounceMs: number;

  private versi: number;
  private revisi = 0;
  private revisiTersimpan = 0;
  private revisiDalamTerbang: number | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private sibuk = false;
  private menungguSimpan = false;
  private berhenti = false;
  private antreanKosongkan: PermintaanKosongkan[] = [];
  private penungguSimpan: Array<(berhasil: boolean) => void> = [];

  constructor(opsi: OpsiSinkronState) {
    this.ambilState = opsi.ambilState;
    this.versi = opsi.versiAwal;
    this.projectId = opsi.projectId;
    this.onStatus = opsi.onStatus;
    this.onToast = opsi.onToast;
    this.onSesiBerakhir = opsi.onSesiBerakhir;
    this.onKonflik = opsi.onKonflik;
    this.fetchImpl =
      opsi.fetchImpl ?? ((input, init) => fetch(input, init));
    this.debounceMs = opsi.debounceMs ?? 600;
  }

  jadwalkanSimpan(): void {
    if (this.berhenti) return;
    this.revisi += 1;
    this.onStatus("menyimpan");
    this.batalkanTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.picuSimpan();
    }, this.debounceMs);
  }

  simpan(paksa = false): Promise<boolean> {
    if (this.berhenti) return Promise.resolve(false);
    this.batalkanTimer();
    const perlu = paksa || this.perluKirimLagi();

    if (!perlu) {
      if (!this.sibuk) return Promise.resolve(true);
      return new Promise<boolean>((resolve) => {
        this.penungguSimpan.push(resolve);
      });
    }

    return new Promise<boolean>((resolve) => {
      this.penungguSimpan.push(resolve);
      if (this.sibuk) {
        this.menungguSimpan = true;
        return;
      }
      void this.jalankanSimpan();
    });
  }

  flush(): Promise<boolean> {
    return this.simpan(false);
  }

  flushKeepalive(): void {
    if (this.berhenti) return;
    this.batalkanTimer();
    if (this.sibuk) {
      if (this.perluKirimLagi()) this.menungguSimpan = true;
      return;
    }
    if (!this.perluKirimLagi() && !this.menungguSimpan) return;
    this.menungguSimpan = false;
    void this.jalankanSimpan();
  }

  kosongkan(): Promise<boolean> {
    if (this.berhenti) return Promise.resolve(false);
    this.batalkanTimer();
    return new Promise<boolean>((resolve) => {
      this.antreanKosongkan.push({ selesai: resolve });
      if (!this.sibuk) {
        const req = this.antreanKosongkan.shift();
        if (req) void this.jalankanKosongkan(req);
      }
    });
  }

  private batalkanTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private perluKirimLagi(): boolean {
    const terkirim = Math.max(
      this.revisiTersimpan,
      this.revisiDalamTerbang ?? -1,
    );
    return this.revisi > terkirim;
  }

  private selesaikanPenungguSimpan(berhasil: boolean): void {
    const penunggu = this.penungguSimpan;
    this.penungguSimpan = [];
    for (const selesai of penunggu) selesai(berhasil);
  }

  private selesaikanAntreanKosongkan(berhasil: boolean): void {
    const antrean = this.antreanKosongkan;
    this.antreanKosongkan = [];
    for (const req of antrean) req.selesai(berhasil);
  }

  private picuSimpan(): void {
    if (this.berhenti) return;
    if (this.sibuk) {
      if (this.perluKirimLagi()) this.menungguSimpan = true;
      return;
    }
    if (!this.perluKirimLagi() && !this.menungguSimpan) return;
    this.menungguSimpan = false;
    void this.jalankanSimpan();
  }

  private lanjutkan(): void {
    if (this.berhenti || this.sibuk) return;
    if (this.antreanKosongkan.length > 0) {
      const req = this.antreanKosongkan.shift();
      if (req) void this.jalankanKosongkan(req);
      return;
    }
    if (this.menungguSimpan) {
      this.menungguSimpan = false;
      void this.jalankanSimpan();
    }
  }

  private akhiriKarenaSesi(): void {
    if (this.berhenti) return;
    this.berhenti = true;
    this.sibuk = false;
    this.revisiDalamTerbang = null;
    this.menungguSimpan = false;
    this.batalkanTimer();
    this.onStatus("gagal");
    this.selesaikanPenungguSimpan(false);
    this.selesaikanAntreanKosongkan(false);
    this.onSesiBerakhir();
  }

  private akhiriKarenaKonflik(versi?: number): void {
    if (this.berhenti) return;
    this.berhenti = true;
    this.sibuk = false;
    this.revisiDalamTerbang = null;
    this.menungguSimpan = false;
    this.batalkanTimer();
    this.onStatus("gagal");
    this.selesaikanPenungguSimpan(false);
    this.selesaikanAntreanKosongkan(false);
    this.onKonflik(versi);
  }

  private async jalankanSimpan(): Promise<void> {
    if (this.berhenti) return;
    this.batalkanTimer();
    this.menungguSimpan = false;

    const body = JSON.stringify(this.ambilState());
    const versiKirim = this.versi;
    const revisiKirim = this.revisi;
    this.revisiDalamTerbang = revisiKirim;
    this.sibuk = true;
    this.onStatus("menyimpan");

    let res: Response;
    try {
      res = await this.fetchImpl("/api/state", {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          "x-state-version": String(versiKirim),
          [HEADER_PROYEK]: this.projectId,
        },
        body,
        keepalive: ukuranByte(body) <= BATAS_KEEPALIVE_BYTE,
      });
    } catch {
      this.sibuk = false;
      this.revisiDalamTerbang = null;
      this.menungguSimpan = false;
      this.onStatus("gagal");
      this.onToast("Gagal menyimpan data ke server", true);
      this.selesaikanPenungguSimpan(false);
      this.lanjutkan();
      return;
    }

    if (res.status === 401) {
      this.akhiriKarenaSesi();
      return;
    }

    if (res.status === 409) {
      const data = await bacaJson(res);
      const versi = typeof data?.versi === "number" ? data.versi : undefined;
      this.akhiriKarenaKonflik(versi);
      return;
    }

    if (!res.ok) {
      const data = await bacaJson(res);
      const pesan =
        (res.status === 400 ? pesanErrorDari(data) : null) ??
        "Gagal menyimpan data ke server";
      this.sibuk = false;
      this.revisiDalamTerbang = null;
      this.menungguSimpan = false;
      this.onStatus("gagal");
      this.onToast(pesan, true);
      this.selesaikanPenungguSimpan(false);
      this.lanjutkan();
      return;
    }

    const data = await bacaJson(res);
    if (typeof data?.versi === "number") this.versi = data.versi;
    this.revisiTersimpan = Math.max(this.revisiTersimpan, revisiKirim);
    this.revisiDalamTerbang = null;
    this.sibuk = false;

    if (!this.menungguSimpan) {
      this.selesaikanPenungguSimpan(true);
    }

    const adaYangMenunggu =
      this.menungguSimpan || this.antreanKosongkan.length > 0;
    if (adaYangMenunggu || this.perluKirimLagi()) {
      this.lanjutkan();
    } else {
      this.onStatus("tersimpan");
      this.lanjutkan();
    }
  }

  private async jalankanKosongkan(req: PermintaanKosongkan): Promise<void> {
    if (this.berhenti) {
      req.selesai(false);
      return;
    }

    this.batalkanTimer();
    this.menungguSimpan = false;
    const revisiMulai = this.revisi;
    const versiKirim = this.versi;
    this.sibuk = true;
    this.onStatus("menyimpan");

    let res: Response;
    try {
      res = await this.fetchImpl("/api/data/kosongkan", {
        method: "POST",
        headers: {
          "x-state-version": String(versiKirim),
          [HEADER_PROYEK]: this.projectId,
        },
        keepalive: true,
      });
    } catch {
      this.sibuk = false;
      this.onStatus("gagal");
      this.onToast("Gagal mengosongkan data", true);
      req.selesai(false);
      const adaPendingSimpan = this.menungguSimpan && this.perluKirimLagi();
      if (!adaPendingSimpan) this.selesaikanPenungguSimpan(false);
      this.lanjutkan();
      return;
    }

    if (res.status === 401) {
      req.selesai(false);
      this.akhiriKarenaSesi();
      return;
    }

    if (res.status === 409) {
      const data = await bacaJson(res);
      const versi = typeof data?.versi === "number" ? data.versi : undefined;
      req.selesai(false);
      this.akhiriKarenaKonflik(versi);
      return;
    }

    if (!res.ok) {
      const data = await bacaJson(res);
      const pesan = pesanErrorDari(data) ?? "Gagal mengosongkan data";
      this.sibuk = false;
      this.onStatus("gagal");
      this.onToast(pesan, true);
      req.selesai(false);
      const adaPendingSimpan = this.menungguSimpan && this.perluKirimLagi();
      if (!adaPendingSimpan) this.selesaikanPenungguSimpan(false);
      this.lanjutkan();
      return;
    }

    const data = await bacaJson(res);
    if (typeof data?.versi === "number") this.versi = data.versi;
    this.revisiTersimpan = Math.max(this.revisiTersimpan, revisiMulai);
    const adaEditBaru = this.revisi !== revisiMulai;
    this.sibuk = false;

    if (adaEditBaru) {
      req.selesai(false);
      this.lanjutkan();
      return;
    }

    req.selesai(true);
    this.onToast("Semua data berhasil dikosongkan");

    if (!this.menungguSimpan) {
      this.selesaikanPenungguSimpan(true);
    }

    const adaYangMenunggu =
      this.menungguSimpan || this.antreanKosongkan.length > 0;
    if (!adaYangMenunggu && !this.perluKirimLagi()) {
      this.onStatus("tersimpan");
    }
    this.lanjutkan();
  }
}
