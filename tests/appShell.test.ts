// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  flushSimpan,
  showToast,
  replace,
  refresh,
  push,
  signOut,
  useDataMock,
  pathnameMock,
} = vi.hoisted(() => {
  const flushSimpan = vi.fn();
  return {
    flushSimpan,
    showToast: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    signOut: vi.fn(),
    pathnameMock: { current: "/app" },
    useDataMock: {
      state: { kriteria: [], alternatif: [] },
      audit: { warnCount: 0, okCount: 0, items: [] },
      statusSimpan: "idle",
      kosongkanData: vi.fn(),
      flushSimpan,
      cobaSimpanLagi: vi.fn(),
    },
  };
});

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameMock.current,
  useRouter: () => ({ push, replace, refresh }),
}));

vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: (
      props: Record<string, unknown> & {
        href: string;
        children?: ReactNode;
        className?: string;
      },
    ) =>
      React.createElement(
        "a",
        {
          href: props.href,
          className: props.className,
          "aria-current": props["aria-current"],
        },
        props.children,
      ),
  };
});

vi.mock("@/components/app/DataProvider", () => ({
  useData: () => useDataMock,
}));

vi.mock("@/components/app/Toast", () => ({
  useToast: () => ({ showToast }),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { signOut },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

interface ProyekUji {
  id: string;
  userId: string;
  nama: string;
  dibuatPada: number;
  diperbaruiPada: number;
}

const PROYEK: ProyekUji[] = [
  {
    id: "p1",
    userId: "u1",
    nama: "Proyek Satu",
    dibuatPada: 1,
    diperbaruiPada: 1,
  },
  {
    id: "p2",
    userId: "u1",
    nama: "Proyek Dua",
    dibuatPada: 2,
    diperbaruiPada: 2,
  },
];

let container: HTMLDivElement | null = null;
let root: Root | null = null;

async function renderShell(opsi?: {
  proyek?: ProyekUji[];
  proyekAktifId?: string;
  username?: string;
}): Promise<HTMLDivElement> {
  const { AppShell } = await import("@/components/app/AppShell");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const proyek = opsi?.proyek ?? PROYEK;
  const aktifId = opsi?.proyekAktifId ?? "p2";
  await act(async () => {
    root!.render(
      createElement(
        AppShell as unknown as React.ComponentType<Record<string, unknown>>,
        {
          username: opsi?.username ?? "budi_s",
          proyek,
          proyekAktifId: aktifId,
          children: createElement("p", null, "Konten"),
        },
      ),
    );
  });
  return container;
}

function isi(input: HTMLInputElement, nilai: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  setter?.call(input, nilai);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

async function klik(tombol: Element | null | undefined): Promise<void> {
  expect(tombol, "tombol yang diklik harus ada").toBeTruthy();
  await act(async () => {
    (tombol as HTMLElement).click();
  });
  await flushAsync();
}

async function flushAsync(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function submit(form: HTMLFormElement | null): Promise<void> {
  expect(form, "form yang disubmit harus ada").toBeTruthy();
  await act(async () => {
    form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  await flushAsync();
}

function cariTombol(el: HTMLElement, teks: string): HTMLButtonElement | undefined {
  return Array.from(el.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === teks,
  );
}

function dialogDenganJudul(el: HTMLElement, judul: string): HTMLDialogElement | undefined {
  return Array.from(el.querySelectorAll("dialog")).find(
    (d) =>
      d.hasAttribute("open") &&
      Array.from(d.querySelectorAll("h2")).some(
        (h) => h.textContent?.trim() === judul,
      ),
  );
}

function resJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function proyekBaru(nama: string, id = "p3"): ProyekUji {
  return {
    id,
    userId: "u1",
    nama,
    dibuatPada: 3,
    diperbaruiPada: 3,
  };
}

beforeEach(() => {
  if (typeof HTMLDialogElement !== "undefined") {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute("open");
    };
  }
  flushSimpan.mockReset().mockResolvedValue(true);
  showToast.mockReset();
  replace.mockReset();
  refresh.mockReset();
  push.mockReset();
  signOut.mockReset().mockResolvedValue({ data: null, error: null });
  useDataMock.kosongkanData.mockReset();
  pathnameMock.current = "/app";
});

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  container?.remove();
  container = null;
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("AppShell proyek & logout", () => {
  it("menampilkan proyek aktif dan semua proyek di pemilih proyek", async () => {
    const el = await renderShell();
    const select = el.querySelector<HTMLSelectElement>("#pilih-proyek");
    expect(select).toBeTruthy();
    expect(select!.value).toBe("p2");
    expect(
      Array.from(select!.options).map((o) => ({ value: o.value, teks: o.textContent })),
    ).toEqual([
      { value: "p1", teks: "Proyek Satu" },
      { value: "p2", teks: "Proyek Dua" },
    ]);
    expect(el.textContent).toContain("Proyek Aktif");
    const kelola = cariTombol(el, "Kelola Proyek");
    expect(kelola).toBeTruthy();
    expect(kelola!.getAttribute("aria-haspopup")).toBe("dialog");
  });

  it("berpindah proyek melakukan flush lebih dulu lalu POST pilih lalu refresh", async () => {
    const urutan: string[] = [];
    flushSimpan.mockImplementation(async () => {
      urutan.push("flush");
      return true;
    });
    const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      urutan.push(`fetch:${init?.method} ${url}`);
      return resJson({ proyek: PROYEK[0], aktifId: "p1" });
    });
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderShell();
    const select = el.querySelector<HTMLSelectElement>("#pilih-proyek")!;

    await act(async () => {
      select.value = "p1";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await flushAsync();

    expect(urutan).toEqual(["flush", "fetch:POST /api/proyek/p1/pilih"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining("Proyek Satu"));
  });

  it("tidak berpindah proyek bila flush gagal", async () => {
    flushSimpan.mockResolvedValue(false);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderShell();
    const select = el.querySelector<HTMLSelectElement>("#pilih-proyek")!;

    await act(async () => {
      select.value = "p1";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await flushAsync();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(expect.any(String), true);
    expect(el.querySelector<HTMLSelectElement>("#pilih-proyek")!.value).toBe("p2");
  });

  it("dialog kelola proyek membuat proyek baru setelah flush dan menampilkan error server", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(resJson({ proyek: proyekBaru("Proyek Tiga"), aktifId: "p3" }, 201))
      .mockResolvedValueOnce(
        resJson({ error: { kode: "VALIDASI", pesan: "Nama proyek tidak valid." } }, 400),
      );
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderShell();

    await klik(cariTombol(el, "Kelola Proyek"));
    const dialog = dialogDenganJudul(el, "Kelola Proyek");
    expect(dialog).toBeTruthy();

    const input = dialog!.querySelector<HTMLInputElement>("#nama-proyek-baru")!;
    expect(input).toBeTruthy();
    await act(async () => {
      isi(input, "  Proyek Tiga  ");
    });
    await submit(input.closest("form"));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url1, init1] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url1).toBe("/api/proyek");
    expect(init1.method).toBe("POST");
    expect((init1.headers as Record<string, string>)["content-type"]).toBe(
      "application/json",
    );
    expect(JSON.parse(String(init1.body))).toEqual({ nama: "Proyek Tiga" });
    expect(flushSimpan.mock.invocationCallOrder[0]).toBeLessThan(
      fetchMock.mock.invocationCallOrder[0],
    );
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining("Proyek Tiga"));
    expect(refresh).toHaveBeenCalledTimes(1);

    await klik(cariTombol(el, "Kelola Proyek"));
    const dialog2 = dialogDenganJudul(el, "Kelola Proyek")!;
    const input2 = dialog2.querySelector<HTMLInputElement>("#nama-proyek-baru")!;
    await act(async () => {
      isi(input2, "Proyek Empat");
    });
    await submit(input2.closest("form"));
    await flushAsync();
    await flushAsync();

    const alert = dialog2.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("Nama proyek tidak valid.");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("rencana ubah nama proyek mengirim PATCH ke endpoint proyek", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resJson({ proyek: { ...PROYEK[0], nama: "Proyek Satu Baru" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderShell();

    await klik(cariTombol(el, "Kelola Proyek"));
    const dialog = dialogDenganJudul(el, "Kelola Proyek")!;
    const tombolUbah = dialog.querySelector<HTMLButtonElement>(
      'button[aria-label="Ubah nama proyek Proyek Satu"]',
    );
    await klik(tombolUbah);
    const input = dialog.querySelector<HTMLInputElement>("#edit-nama-proyek")!;
    expect(input).toBeTruthy();
    expect(input.value).toBe("Proyek Satu");
    await act(async () => {
      isi(input, "Proyek Satu Baru");
    });
    await submit(input.closest("form"));

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/proyek/p1");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ nama: "Proyek Satu Baru" });
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining("diperbarui"));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("hapus proyek meminta konfirmasi dialog, flush sebelum DELETE, dan menolak proyek terakhir", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resJson({ ok: true, proyekAktif: PROYEK[0] }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderShell();

    await klik(cariTombol(el, "Kelola Proyek"));
    const dialog = dialogDenganJudul(el, "Kelola Proyek")!;
    const tombolHapus = dialog.querySelector<HTMLButtonElement>(
      'button[aria-label="Hapus proyek Proyek Dua"]',
    );
    expect(tombolHapus!.disabled).toBe(false);
    await klik(tombolHapus);

    expect(fetchMock).not.toHaveBeenCalled();
    const konfirmasi = dialogDenganJudul(el, "Hapus Proyek?");
    expect(konfirmasi).toBeTruthy();
    expect(konfirmasi!.textContent).toContain("Proyek Dua");

    const tombolKonfirmasi = cariTombol(konfirmasi!, "Hapus Proyek");
    await klik(tombolKonfirmasi);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/proyek/p2");
    expect(init.method).toBe("DELETE");
    expect(flushSimpan.mock.invocationCallOrder[0]).toBeLessThan(
      fetchMock.mock.invocationCallOrder[0],
    );
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining("dihapus"));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("tombol hapus proyek terakhir dinonaktifkan di dialog kelola", async () => {
    const el = await renderShell({
      proyek: [PROYEK[0]],
      proyekAktifId: "p1",
    });
    await klik(cariTombol(el, "Kelola Proyek"));
    const dialog = dialogDenganJudul(el, "Kelola Proyek")!;
    const tombolHapus = dialog.querySelector<HTMLButtonElement>(
      'button[aria-label="Hapus proyek Proyek Satu"]',
    );
    expect(tombolHapus!.disabled).toBe(true);
    expect(dialog.textContent).toContain("Proyek terakhir tidak dapat dihapus");
  });

  it("menampilkan error server saat hapus proyek gagal (409) di dialog konfirmasi", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resJson(
        { error: { kode: "TERAKHIR", pesan: "Proyek terakhir tidak dapat dihapus." } },
        409,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderShell();
    await klik(cariTombol(el, "Kelola Proyek"));
    const dialog = dialogDenganJudul(el, "Kelola Proyek")!;
    await klik(
      dialog.querySelector('button[aria-label="Hapus proyek Proyek Dua"]'),
    );
    const konfirmasi = dialogDenganJudul(el, "Hapus Proyek?")!;
    await klik(cariTombol(konfirmasi, "Hapus Proyek"));
    await flushAsync();

    expect(konfirmasi.querySelector('[role="alert"]')?.textContent).toContain(
      "Proyek terakhir tidak dapat dihapus.",
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it("logout melakukan flush, signOut, replace ke login, lalu refresh", async () => {
    const urutan: string[] = [];
    flushSimpan.mockImplementation(async () => {
      urutan.push("flush");
      return true;
    });
    signOut.mockImplementation(async () => {
      urutan.push("signOut");
      return { data: null, error: null };
    });
    replace.mockImplementation(() => urutan.push("replace:/login"));
    refresh.mockImplementation(() => urutan.push("refresh"));
    const el = await renderShell();

    await klik(cariTombol(el, "Logout"));

    expect(urutan).toEqual(["flush", "signOut", "replace:/login", "refresh"]);
  });

  it("logout dibatalkan bila flush gagal", async () => {
    flushSimpan.mockResolvedValue(false);
    const el = await renderShell();

    await klik(cariTombol(el, "Logout"));

    expect(signOut).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(expect.any(String), true);
  });

  it("menyediakan tautan profil di sidebar dan judul halaman profil", async () => {
    pathnameMock.current = "/app/profil";
    const el = await renderShell();

    const tautan = el.querySelector<HTMLAnchorElement>('a[href="/app/profil"]');
    expect(tautan).toBeTruthy();
    expect(tautan!.textContent).toContain("Profil");
    expect(tautan!.getAttribute("aria-current")).toBe("page");
    expect(el.querySelector("main")?.previousElementSibling?.textContent).toContain(
      "Profil Akun",
    );
  });
});
