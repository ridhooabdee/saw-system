// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { push, refresh, signInUsername, signInEmail, signInSocial } =
  vi.hoisted(() => ({
    push: vi.fn(),
    refresh: vi.fn(),
    signInUsername: vi.fn(),
    signInEmail: vi.fn(),
    signInSocial: vi.fn(),
  }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
}));

vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: (props: { href: string; children?: ReactNode; className?: string }) =>
      React.createElement(
        "a",
        { href: props.href, className: props.className },
        props.children,
      ),
  };
});

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signIn: {
      username: signInUsername,
      email: signInEmail,
      social: signInSocial,
    },
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

async function renderLoginForm(props?: {
  googleAktif?: boolean;
  errorAwal?: string | null;
}): Promise<HTMLDivElement> {
  const { LoginForm } = await import("@/app/login/LoginForm");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      createElement(LoginForm, {
        googleAktif: props?.googleAktif ?? false,
        errorAwal: props?.errorAwal ?? null,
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

async function submit(el: HTMLDivElement): Promise<void> {
  const form = el.querySelector("form")!;
  await act(async () => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  push.mockReset();
  refresh.mockReset();
  signInUsername.mockReset();
  signInEmail.mockReset();
  signInSocial.mockReset();
  sessionStorage.clear();
});

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  container?.remove();
  container = null;
  vi.resetModules();
});

describe("LoginForm", () => {
  it("tidak menampilkan prefill, kotak demo, atau teks akun demo", async () => {
    const el = await renderLoginForm();

    expect(el.textContent).not.toContain("Akun Demo");
    expect(el.textContent).not.toContain("admin / admin");
    expect(el.querySelector<HTMLInputElement>("#loginUsername")?.value).toBe("");
    expect(el.querySelector<HTMLInputElement>("#loginPassword")?.value).toBe("");
    expect(el.textContent).toContain("Username atau Email");
    expect(el.querySelector<HTMLAnchorElement>('a[href="/register"]')).not.toBeNull();
  });

  it("tombol tampilkan password hanya mengubah tipe input password dan aria-pressed", async () => {
    const el = await renderLoginForm();
    const password = el.querySelector<HTMLInputElement>("#loginPassword")!;
    const toggle = el.querySelector<HTMLButtonElement>(
      'button[aria-label="Tampilkan password"]',
    )!;

    expect(password.type).toBe("password");
    expect(toggle.type).toBe("button");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");

    await act(async () => {
      toggle.click();
    });
    expect(password.type).toBe("text");
    expect(toggle.getAttribute("aria-pressed")).toBe("true");

    await act(async () => {
      toggle.click();
    });
    expect(password.type).toBe("password");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
  });

  it("login memakai username bila identifier tanpa @", async () => {
    signInUsername.mockResolvedValue({
      data: { user: { id: "u1" } },
      error: null,
    });
    const el = await renderLoginForm();
    const username = el.querySelector<HTMLInputElement>("#loginUsername")!;
    const password = el.querySelector<HTMLInputElement>("#loginPassword")!;

    await act(async () => {
      isi(username, "  budi_s  ");
      isi(password, "rahasia-panjang");
    });
    await submit(el);

    expect(signInUsername).toHaveBeenCalledWith({
      username: "budi_s",
      password: "rahasia-panjang",
    });
    expect(signInEmail).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/app");
    expect(refresh).toHaveBeenCalled();
    expect(sessionStorage.getItem("spk-toast")).toContain("Berhasil masuk");
  });

  it("login memakai email bila identifier mengandung @", async () => {
    signInEmail.mockResolvedValue({
      data: { user: { id: "u1" } },
      error: null,
    });
    const el = await renderLoginForm();
    const username = el.querySelector<HTMLInputElement>("#loginUsername")!;
    const password = el.querySelector<HTMLInputElement>("#loginPassword")!;

    await act(async () => {
      isi(username, "budi@uji.local");
      isi(password, "rahasia-panjang");
    });
    await submit(el);

    expect(signInEmail).toHaveBeenCalledWith({
      email: "budi@uji.local",
      password: "rahasia-panjang",
    });
    expect(signInUsername).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/app");
  });

  it("menampilkan pesan Indonesia saat kredensial salah tanpa pindah halaman", async () => {
    signInUsername.mockResolvedValue({
      data: null,
      error: { code: "INVALID_USERNAME_OR_PASSWORD", status: 401 },
    });
    const el = await renderLoginForm();
    const username = el.querySelector<HTMLInputElement>("#loginUsername")!;
    const password = el.querySelector<HTMLInputElement>("#loginPassword")!;

    await act(async () => {
      isi(username, "budi_s");
      isi(password, "salah");
    });
    await submit(el);

    const alert = el.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("Username atau password salah.");
    expect(username.getAttribute("aria-invalid")).toBe("true");
    expect(password.getAttribute("aria-invalid")).toBe("true");
    expect(push).not.toHaveBeenCalled();
  });

  it("menampilkan pesan rate limit dari error 429", async () => {
    signInUsername.mockResolvedValue({
      data: null,
      error: { status: 429, code: "TOO_MANY_REQUESTS" },
    });
    const el = await renderLoginForm();
    await submit(el);

    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      "Terlalu banyak percobaan",
    );
  });

  it("menampilkan error awal dari server dan tombol Google hanya bila aktif", async () => {
    const el = await renderLoginForm({
      googleAktif: true,
      errorAwal: "Email ini sudah terdaftar dengan metode lain.",
    });
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      "Email ini sudah terdaftar dengan metode lain.",
    );

    const tombolGoogle = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Google"),
    );
    expect(tombolGoogle).toBeTruthy();
    await act(async () => {
      tombolGoogle!.click();
    });
    expect(signInSocial).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: "/app",
      errorCallbackURL: "/login",
    });
  });

  it("menyembunyikan tombol Google saat Google tidak dikonfigurasi", async () => {
    const el = await renderLoginForm({ googleAktif: false });
    const tombolGoogle = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Google"),
    );
    expect(tombolGoogle).toBeUndefined();
  });

  it("menampilkan error Google dan memulihkan tombol masuk setelah gagal", async () => {
    let selesaikan!: (value: unknown) => void;
    signInSocial.mockReturnValue(
      new Promise((resolve) => {
        selesaikan = resolve;
      }),
    );
    const el = await renderLoginForm({ googleAktif: true });
    const tombolGoogle = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Google"),
    )!;

    await act(async () => {
      tombolGoogle.click();
    });
    expect(tombolGoogle.disabled).toBe(true);
    expect(tombolGoogle.textContent).toContain("Mengalihkan...");
    expect(el.querySelector('button[type="submit"]')?.textContent).toContain(
      "Masuk ke Dashboard",
    );

    await act(async () => {
      selesaikan({ data: null, error: { code: "TOO_MANY_REQUESTS", status: 429 } });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      "Terlalu banyak percobaan",
    );
    expect(tombolGoogle.disabled).toBe(false);
    expect(tombolGoogle.textContent).toContain("Masuk dengan Google");
  });
});
