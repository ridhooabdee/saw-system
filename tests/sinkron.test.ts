import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StateData } from "@/db/queries";
import { SinkronState, type StatusSimpan } from "@/lib/sinkron";

function state(nilai: number): StateData {
  return {
    kriteria: [
      { id: "c1", kode: "C1", nama: "Kriteria 1", bobot: 100, tipe: "benefit" },
    ],
    alternatif: [{ id: "a1", nama: "A1", nilai: { c1: nilai } }],
  };
}

function resJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

interface Harness {
  sinkron: SinkronState;
  status: StatusSimpan[];
  toast: Array<{ pesan: string; error?: boolean }>;
  sesiBerakhir: ReturnType<typeof vi.fn>;
  konflik: ReturnType<typeof vi.fn>;
  fetchMock: ReturnType<typeof vi.fn>;
  ubahState: (stateBaru: StateData) => void;
}

function buatHarness(
  fetchImpl: ReturnType<typeof vi.fn>,
  opsi?: { versiAwal?: number; debounceMs?: number; projectId?: string },
): Harness {
  let stateSekarang = state(1);
  const status: StatusSimpan[] = [];
  const toast: Array<{ pesan: string; error?: boolean }> = [];
  const sesiBerakhir = vi.fn();
  const konflik = vi.fn();
  const sinkron = new SinkronState({
    ambilState: () => stateSekarang,
    versiAwal: opsi?.versiAwal ?? 0,
    projectId: opsi?.projectId ?? "proyek-uji",
    onStatus: (s) => status.push(s),
    onToast: (pesan, error) => toast.push({ pesan, error }),
    onSesiBerakhir: sesiBerakhir,
    onKonflik: konflik,
    fetchImpl: fetchImpl as unknown as typeof fetch,
    debounceMs: opsi?.debounceMs ?? 600,
  });
  return {
    sinkron,
    status,
    toast,
    sesiBerakhir,
    konflik,
    fetchMock: fetchImpl,
    ubahState: (stateBaru) => {
      stateSekarang = stateBaru;
    },
  };
}

describe("SinkronState", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("menggabungkan perubahan dalam debounce 600 ms dan mengirim state terbaru", async () => {
    const fetchMock = vi.fn().mockResolvedValue(resJson({ versi: 1 }));
    const h = buatHarness(fetchMock);

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();
    h.ubahState(state(3));
    h.sinkron.jadwalkanSimpan();

    await vi.advanceTimersByTimeAsync(599);
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/state");
    expect(init.method).toBe("PUT");
    expect((init.headers as Record<string, string>)["x-state-version"]).toBe("0");
    expect((init.headers as Record<string, string>)["x-project-id"]).toBe(
      "proyek-uji",
    );
    expect(JSON.parse(String(init.body))).toEqual(state(3));
    expect(init.keepalive).toBe(true);
    expect(h.status).toContain("menyimpan");
    expect(h.status.at(-1)).toBe("tersimpan");
  });

  it("memakai projectId kustom pada header setiap penulisan", async () => {
    const fetchMock = vi.fn().mockResolvedValue(resJson({ versi: 1 }));
    const h = buatHarness(fetchMock, { projectId: "proyek-khusus" });

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toMatchObject({ "x-project-id": "proyek-khusus" });
  });

  it("tidak pernah mengirim dua PUT bersamaan dan mengirim revisi terbaru setelah PUT selesai", async () => {
    const d1 = deferred<Response>();
    const d2 = deferred<Response>();
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(d1.promise)
      .mockReturnValueOnce(d2.promise);
    const h = buatHarness(fetchMock);

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    h.ubahState(state(3));
    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    d1.resolve(resJson({ versi: 1 }));
    await flush();
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, init2] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect((init2.headers as Record<string, string>)["x-state-version"]).toBe("1");
    expect(JSON.parse(String(init2.body))).toEqual(state(3));
    expect(h.status.at(-1)).toBe("menyimpan");

    d2.resolve(resJson({ versi: 2 }));
    await flush();
    await flush();
    expect(h.status.at(-1)).toBe("tersimpan");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("menangani 401 dengan callback sesi berakhir dan berhenti mencoba", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resJson(
        { error: { kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." } },
        401,
      ),
    );
    const h = buatHarness(fetchMock);

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();

    expect(h.sesiBerakhir).toHaveBeenCalledTimes(1);
    expect(h.konflik).not.toHaveBeenCalled();
    expect(h.status).not.toContain("tersimpan");

    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("menangani 409 dengan callback konflik", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resJson(
        { error: { kode: "KONFLIK", pesan: "Data berubah." }, versi: 3 },
        409,
      ),
    );
    const h = buatHarness(fetchMock);

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();

    expect(h.konflik).toHaveBeenCalledTimes(1);
    expect(h.sesiBerakhir).not.toHaveBeenCalled();
  });

  it("kosongkan menunggu PUT yang sedang berjalan sebelum mengirim POST", async () => {
    const dPut = deferred<Response>();
    const dPost = deferred<Response>();
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(dPut.promise)
      .mockReturnValueOnce(dPost.promise);
    const h = buatHarness(fetchMock, { versiAwal: 2 });

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const janjiKosong = h.sinkron.kosongkan();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    dPut.resolve(resJson({ versi: 3 }));
    await flush();
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe("/api/data/kosongkan");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      "x-project-id": "proyek-uji",
      "x-state-version": "3",
    });
    expect(init.keepalive).toBe(true);

    dPost.resolve(resJson({ ok: true, versi: 4 }));
    const dikosongkan = await janjiKosong;
    expect(dikosongkan).toBe(true);
    expect(h.toast).toContainEqual({
      pesan: "Semua data berhasil dikosongkan",
      error: undefined,
    });
    expect(h.status.at(-1)).toBe("tersimpan");

    await vi.advanceTimersByTimeAsync(1000);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("kosongkan tidak menimpa edit yang terjadi saat request kosongkan berjalan", async () => {
    const dPost = deferred<Response>();
    const dPut = deferred<Response>();
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(dPost.promise)
      .mockReturnValueOnce(dPut.promise);
    const h = buatHarness(fetchMock);

    const janjiKosong = h.sinkron.kosongkan();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    h.ubahState(state(7));
    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    dPost.resolve(resJson({ ok: true, versi: 1 }));
    await flush();
    await flush();

    const dikosongkan = await janjiKosong;
    expect(dikosongkan).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe("/api/state");
    expect(init.headers).toMatchObject({
      "x-project-id": "proyek-uji",
      "x-state-version": "1",
    });
    expect(JSON.parse(String(init.body))).toEqual(state(7));

    dPut.resolve(resJson({ versi: 2 }));
    await flush();
    await flush();
    expect(h.status.at(-1)).toBe("tersimpan");
  });

  it("kosongkan menangani 401 dan 409 melalui callback yang sesuai", async () => {
    const fetch401 = vi.fn().mockResolvedValue(resJson({ error: {} }, 401));
    const h401 = buatHarness(fetch401);
    expect(await h401.sinkron.kosongkan()).toBe(false);
    expect(h401.sesiBerakhir).toHaveBeenCalledTimes(1);

    const fetch409 = vi.fn().mockResolvedValue(resJson({ error: {} }, 409));
    const h409 = buatHarness(fetch409);
    expect(await h409.sinkron.kosongkan()).toBe(false);
    expect(h409.konflik).toHaveBeenCalledTimes(1);
  });

  it("flush mengirim segera tanpa menunggu debounce", async () => {
    const fetchMock = vi.fn().mockResolvedValue(resJson({ versi: 1 }));
    const h = buatHarness(fetchMock);

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();

    expect(await h.sinkron.flush()).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(600);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("flushKeepalive mengirim state tertunda dengan keepalive dan membersihkan timer", async () => {
    const fetchMock = vi.fn().mockResolvedValue(resJson({ versi: 1 }));
    const h = buatHarness(fetchMock);

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();
    h.sinkron.flushKeepalive();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/state");
    expect(init.keepalive).toBe(true);
    expect((init.headers as Record<string, string>)["x-state-version"]).toBe("0");
    expect(JSON.parse(String(init.body))).toEqual(state(2));

    await vi.advanceTimersByTimeAsync(600);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("mempertahankan status gagal pada 500 dan retry manual mengirim ulang", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(resJson({ error: { kode: "SERVER" } }, 500))
      .mockResolvedValueOnce(resJson({ versi: 1 }));
    const h = buatHarness(fetchMock);

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();

    expect(h.status.at(-1)).toBe("gagal");
    expect(h.toast).toContainEqual({
      pesan: "Gagal menyimpan data ke server",
      error: true,
    });

    await vi.advanceTimersByTimeAsync(600);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(await h.sinkron.simpan(true)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(h.status.at(-1)).toBe("tersimpan");
  });

  it("menampilkan pesan validasi server pada 400", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resJson(
        { error: { kode: "VALIDASI", pesan: "Data tidak valid." } },
        400,
      ),
    );
    const h = buatHarness(fetchMock);

    h.ubahState(state(2));
    h.sinkron.jadwalkanSimpan();
    await vi.advanceTimersByTimeAsync(600);
    await flush();

    expect(h.toast.at(-1)).toEqual({ pesan: "Data tidak valid.", error: true });
  });
});
