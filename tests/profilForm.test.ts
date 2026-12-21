// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { refresh, linkSocial, showToast } = vi.hoisted(() => ({
  refresh: vi.fn(),
  linkSocial: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { linkSocial },
}));

vi.mock("@/components/app/Toast", () => ({
  useToast: () => ({ showToast }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

interface PropsProfil {
  username?: string;
  displayUsername?: string;
  email?: string;
  punyaPassword?: boolean;
  googleTertaut?: boolean;
  googleAktif?: boolean;
}

async function renderProfil(props?: PropsProfil): Promise<HTMLDivElement> {
  const { ProfilForm } = await import("@/app/app/profil/ProfilForm");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      createElement(ProfilForm as unknown as React.ComponentType<Record<string, unknown>>, {
        username: props?.username ?? "budi_s",
        displayUsername: props?.displayUsername ?? "Budi_S",
        email: props?.email ?? "budi@uji.local",
        punyaPassword: props?.punyaPassword ?? true,
        googleTertaut: props?.googleTertaut ?? false,
        googleAktif: props?.googleAktif ?? true,
        children: undefined as ReactNode,
      }),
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

async function flushAsync(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function submit(form: HTMLFormElement | null): Promise<void> {
  expect(form).toBeTruthy();
  await act(async () => {
    form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  await flushAsync();
}

async function klik(tombol: Element | null | undefined): Promise<void> {
  expect(tombol).toBeTruthy();
  await act(async () => {
    (tombol as HTMLElement).click();
  });
  await flushAsync();
}

function resJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function cariTombol(el: HTMLElement, teks: string): HTMLButtonElement | undefined {
  return Array.from(el.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === teks,
  );
}

beforeEach(() => {
  refresh.mockReset();
  linkSocial.mockReset().mockResolvedValue({ data: null, error: null });
  showToast.mockReset();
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

describe("ProfilForm", () => {
  it("menampilkan username, email, dan metode masuk tanpa membocorkan password tersimpan", async () => {
    const el = await renderProfil();

    expect(el.textContent).toContain("budi@uji.local");
    expect(el.textContent).toContain("Password aktif");
    expect(el.textContent).toContain("Google belum tertaut");
    expect(el.querySelector<HTMLInputElement>("#profilUsername")!.value).toBe(
      "Budi_S",
    );
    for (const id of [
      "#passwordSaatIni",
      "#passwordBaru",
      "#konfirmasiPasswordBaru",
    ]) {
      const input = el.querySelector<HTMLInputElement>(id)!;
      expect(input.value).toBe("");
      expect(input.type).toBe("password");
    }
    expect(el.textContent).not.toContain("$scrypt");
    expect(cariTombol(el, "Ubah Password")).toBeTruthy();
  });

  it("menampilkan formulir atur password tanpa password saat ini untuk pengguna Google-only", async () => {
    const el = await renderProfil({
      punyaPassword: false,
      googleTertaut: true,
      googleAktif: true,
    });

    expect(el.querySelector("#passwordSaatIni")).toBeNull();
    expect(cariTombol(el, "Atur Password")).toBeTruthy();
    expect(el.querySelector("#passwordBaru")).toBeTruthy();
    expect(el.textContent).toContain("Password belum diatur");
    expect(el.textContent).toContain("Google tertaut");
    expect(cariTombol(el, "Tautkan Akun Google")).toBeFalsy();
  });

  it("hanya menampilkan tombol tautkan Google bila Google aktif dan belum tertaut", async () => {
    const belum = await renderProfil({
      googleAktif: true,
      googleTertaut: false,
    });
    expect(cariTombol(belum, "Tautkan Akun Google")).toBeTruthy();

    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    container?.remove();
    container = null;

    const nonaktif = await renderProfil({
      googleAktif: false,
      googleTertaut: false,
    });
    expect(cariTombol(nonaktif, "Tautkan Akun Google")).toBeFalsy();
    expect(nonaktif.textContent).toContain("Google tidak tersedia");
  });

  it("menampilkan dan menyembunyikan setiap input password secara terpisah", async () => {
    const el = await renderProfil();
    const saatIni = el.querySelector<HTMLInputElement>("#passwordSaatIni")!;
    const baru = el.querySelector<HTMLInputElement>("#passwordBaru")!;
    const konfirmasi = el.querySelector<HTMLInputElement>(
      "#konfirmasiPasswordBaru",
    )!;

    await klik(
      el.querySelector('button[aria-label="Tampilkan password saat ini"]'),
    );
    expect(saatIni.type).toBe("text");
    expect(baru.type).toBe("password");
    expect(konfirmasi.type).toBe("password");
    expect(
      el
        .querySelector('button[aria-label="Tampilkan password saat ini"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");

    await klik(
      el.querySelector('button[aria-label="Tampilkan password baru"]'),
    );
    expect(baru.type).toBe("text");
    expect(saatIni.type).toBe("text");
    expect(konfirmasi.type).toBe("password");
  });

  it("mengirim PATCH username yang sudah dipangkas lalu menampilkan toast dan refresh", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resJson({
        user: { username: "nama_baru.x", displayUsername: "Nama_Baru.X" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderProfil();
    await act(async () => {
      isi(
        el.querySelector<HTMLInputElement>("#profilUsername")!,
        "  Nama_Baru.X  ",
      );
    });
    await submit(el.querySelector<HTMLFormElement>("#formUsername"));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/profil/username");
    expect(init.method).toBe("PATCH");
    expect((init.headers as Record<string, string>)["content-type"]).toBe(
      "application/json",
    );
    expect(JSON.parse(String(init.body))).toEqual({ username: "Nama_Baru.X" });
    expect(showToast).toHaveBeenCalledWith(
      expect.stringContaining("Username berhasil diperbarui"),
    );
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(el.querySelector<HTMLInputElement>("#profilUsername")!.value).toBe(
      "Nama_Baru.X",
    );
  });

  it("menampilkan error username dari server di role alert", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resJson(
        {
          error: {
            kode: "USERNAME_IS_ALREADY_TAKEN",
            pesan: "Username sudah digunakan. Pilih username lain.",
          },
        },
        400,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderProfil();
    await act(async () => {
      isi(el.querySelector<HTMLInputElement>("#profilUsername")!, "nama_lain");
    });
    await submit(el.querySelector<HTMLFormElement>("#formUsername"));

    const alert = el.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("Username sudah digunakan");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("mengubah password dengan verifikasi password saat ini", async () => {
    const fetchMock = vi.fn().mockResolvedValue(resJson({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderProfil();
    await act(async () => {
      isi(el.querySelector<HTMLInputElement>("#passwordSaatIni")!, "password-lama");
      isi(el.querySelector<HTMLInputElement>("#passwordBaru")!, "password-baru-123");
      isi(
        el.querySelector<HTMLInputElement>("#konfirmasiPasswordBaru")!,
        "password-baru-123",
      );
    });
    await submit(el.querySelector<HTMLFormElement>("#formPassword"));

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/profil/password");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      currentPassword: "password-lama",
      newPassword: "password-baru-123",
    });
    expect(showToast).toHaveBeenCalledWith(
      expect.stringContaining("Password berhasil diperbarui"),
    );
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(el.querySelector<HTMLInputElement>("#passwordSaatIni")!.value).toBe(
      "",
    );
    expect(el.querySelector<HTMLInputElement>("#passwordBaru")!.value).toBe("");
  });

  it("mengatur password untuk pengguna Google-only lalu beralih ke mode ubah password", async () => {
    const fetchMock = vi.fn().mockResolvedValue(resJson({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderProfil({
      punyaPassword: false,
      googleTertaut: true,
    });
    await act(async () => {
      isi(el.querySelector<HTMLInputElement>("#passwordBaru")!, "password-baru-123");
      isi(
        el.querySelector<HTMLInputElement>("#konfirmasiPasswordBaru")!,
        "password-baru-123",
      );
    });
    await submit(el.querySelector<HTMLFormElement>("#formPassword"));

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/profil/password");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      newPassword: "password-baru-123",
    });
    expect(showToast).toHaveBeenCalledWith(
      expect.stringContaining("Password berhasil diatur"),
    );
    expect(el.querySelector("#passwordSaatIni")).toBeTruthy();
    expect(cariTombol(el, "Ubah Password")).toBeTruthy();
    expect(el.textContent).toContain("Password aktif");
  });

  it("menolak konfirmasi password tidak cocok tanpa memanggil server", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderProfil();
    await act(async () => {
      isi(el.querySelector<HTMLInputElement>("#passwordSaatIni")!, "password-lama");
      isi(el.querySelector<HTMLInputElement>("#passwordBaru")!, "password-baru-123");
      isi(
        el.querySelector<HTMLInputElement>("#konfirmasiPasswordBaru")!,
        "password-beda-123",
      );
    });
    await submit(el.querySelector<HTMLFormElement>("#formPassword"));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      "Konfirmasi password tidak cocok.",
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it("menampilkan error password dari server di role alert", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      resJson(
        {
          error: {
            kode: "INVALID_PASSWORD",
            pesan: "Password saat ini salah.",
          },
        },
        400,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const el = await renderProfil();
    await act(async () => {
      isi(el.querySelector<HTMLInputElement>("#passwordSaatIni")!, "salah-sekali");
      isi(el.querySelector<HTMLInputElement>("#passwordBaru")!, "password-baru-123");
      isi(
        el.querySelector<HTMLInputElement>("#konfirmasiPasswordBaru")!,
        "password-baru-123",
      );
    });
    await submit(el.querySelector<HTMLFormElement>("#formPassword"));

    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      "Password saat ini salah.",
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it("menautkan akun Google lewat authClient.linkSocial dengan callback profil", async () => {
    const el = await renderProfil({
      googleAktif: true,
      googleTertaut: false,
    });
    await klik(cariTombol(el, "Tautkan Akun Google"));

    expect(linkSocial).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: "/app/profil",
    });
  });

  it("menampilkan error tautkan Google dari linkSocial dan memulihkan tombol", async () => {
    linkSocial.mockResolvedValue({
      data: null,
      error: { code: "TOO_MANY_REQUESTS", status: 429 },
    });
    const el = await renderProfil({
      googleAktif: true,
      googleTertaut: false,
    });

    await klik(cariTombol(el, "Tautkan Akun Google"));

    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      "Terlalu banyak percobaan",
    );
    expect(cariTombol(el, "Tautkan Akun Google")?.disabled).toBe(false);
  });
});
