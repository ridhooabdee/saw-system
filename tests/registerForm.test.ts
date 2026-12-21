// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { push, refresh, signUpEmail, signInSocial } = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  signUpEmail: vi.fn(),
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
    signUp: { email: signUpEmail },
    signIn: { social: signInSocial },
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

async function renderRegisterForm(props?: {
  googleAktif?: boolean;
  errorAwal?: string | null;
}): Promise<HTMLDivElement> {
  const { RegisterForm } = await import("@/app/register/RegisterForm");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      createElement(RegisterForm, {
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
  signUpEmail.mockReset();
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

describe("RegisterForm", () => {
  it("menampilkan field kosong dengan autocomplete dan helper yang benar", async () => {
    const el = await renderRegisterForm();

    expect(el.textContent).not.toContain("Akun Demo");
    const username = el.querySelector<HTMLInputElement>("#registerUsername")!;
    const email = el.querySelector<HTMLInputElement>("#registerEmail")!;
    const password = el.querySelector<HTMLInputElement>("#registerPassword")!;
    const konfirmasi = el.querySelector<HTMLInputElement>(
      "#registerConfirmPassword",
    )!;

    expect(username.value).toBe("");
    expect(email.value).toBe("");
    expect(password.value).toBe("");
    expect(konfirmasi.value).toBe("");
    expect(username.autocomplete).toBe("username");
    expect(email.autocomplete).toBe("email");
    expect(password.autocomplete).toBe("new-password");
    expect(konfirmasi.autocomplete).toBe("new-password");
    expect(el.textContent).toContain("Minimal 8 karakter");
    expect(el.querySelector('a[href="/login"]')).not.toBeNull();
  });

  it("menampilkan dan menyembunyikan setiap input password secara terpisah", async () => {
    const el = await renderRegisterForm();
    const password = el.querySelector<HTMLInputElement>("#registerPassword")!;
    const konfirmasi = el.querySelector<HTMLInputElement>(
      "#registerConfirmPassword",
    )!;
    const togglePassword = el.querySelector<HTMLButtonElement>(
      'button[aria-label="Tampilkan password"]',
    )!;
    const toggleKonfirmasi = el.querySelector<HTMLButtonElement>(
      'button[aria-label="Tampilkan konfirmasi password"]',
    )!;

    await act(async () => {
      togglePassword.click();
    });
    expect(password.type).toBe("text");
    expect(konfirmasi.type).toBe("password");

    await act(async () => {
      toggleKonfirmasi.click();
    });
    expect(konfirmasi.type).toBe("text");
  });

  it("menolak konfirmasi password yang tidak cocok tanpa memanggil server", async () => {
    const el = await renderRegisterForm();
    await act(async () => {
      isi(el.querySelector<HTMLInputElement>("#registerUsername")!, "Budi_S");
      isi(el.querySelector<HTMLInputElement>("#registerEmail")!, "budi@uji.local");
      isi(el.querySelector<HTMLInputElement>("#registerPassword")!, "password-panjang");
      isi(
        el.querySelector<HTMLInputElement>("#registerConfirmPassword")!,
        "password-beda-panjang",
      );
    });
    await submit(el);

    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      "Konfirmasi password tidak cocok.",
    );
    expect(signUpEmail).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("mendaftarkan pengguna dengan username dan displayUsername lalu masuk ke /app", async () => {
    signUpEmail.mockResolvedValue({
      data: { user: { id: "u1" } },
      error: null,
    });
    const el = await renderRegisterForm();
    await act(async () => {
      isi(el.querySelector<HTMLInputElement>("#registerUsername")!, "  Budi_S  ");
      isi(el.querySelector<HTMLInputElement>("#registerEmail")!, "budi@uji.local");
      isi(el.querySelector<HTMLInputElement>("#registerPassword")!, "password-panjang");
      isi(
        el.querySelector<HTMLInputElement>("#registerConfirmPassword")!,
        "password-panjang",
      );
    });
    await submit(el);

    expect(signUpEmail).toHaveBeenCalledWith({
      name: "Budi_S",
      email: "budi@uji.local",
      password: "password-panjang",
      username: "Budi_S",
      displayUsername: "Budi_S",
    });
    expect(push).toHaveBeenCalledWith("/app");
    expect(refresh).toHaveBeenCalled();
    expect(sessionStorage.getItem("spk-toast")).toContain("Pendaftaran berhasil");
  });

  it("menampilkan error username sudah dipakai dari server", async () => {
    signUpEmail.mockResolvedValue({
      data: null,
      error: { code: "USERNAME_IS_ALREADY_TAKEN", status: 400 },
    });
    const el = await renderRegisterForm();
    await act(async () => {
      isi(el.querySelector<HTMLInputElement>("#registerUsername")!, "budi_s");
      isi(el.querySelector<HTMLInputElement>("#registerEmail")!, "budi@uji.local");
      isi(el.querySelector<HTMLInputElement>("#registerPassword")!, "password-panjang");
      isi(
        el.querySelector<HTMLInputElement>("#registerConfirmPassword")!,
        "password-panjang",
      );
    });
    await submit(el);

    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      "Username sudah digunakan",
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("tombol daftar dengan Google memanggil OAuth dengan callback pendaftaran", async () => {
    const el = await renderRegisterForm({ googleAktif: true });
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
      errorCallbackURL: "/register",
      requestSignUp: true,
    });
  });

  it("menampilkan error Google dan memulihkan tombol daftar setelah gagal", async () => {
    let selesaikan!: (value: unknown) => void;
    signInSocial.mockReturnValue(
      new Promise((resolve) => {
        selesaikan = resolve;
      }),
    );
    const el = await renderRegisterForm({ googleAktif: true });
    const tombolGoogle = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Google"),
    )!;

    await act(async () => {
      tombolGoogle.click();
    });
    expect(tombolGoogle.disabled).toBe(true);
    expect(tombolGoogle.textContent).toContain("Mengalihkan...");
    expect(el.querySelector('button[type="submit"]')?.textContent).toContain(
      "Daftar",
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
    expect(tombolGoogle.textContent).toContain("Daftar dengan Google");
  });
});
