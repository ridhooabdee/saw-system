// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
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

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

async function renderLoginForm(): Promise<HTMLDivElement> {
  const { LoginForm } = await import("@/app/login/LoginForm");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(createElement(LoginForm));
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

beforeEach(() => {
  push.mockReset();
  sessionStorage.clear();
});

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  container?.remove();
  container = null;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("LoginForm", () => {
  it("menampilkan prefill dan kotak demo di luar production", async () => {
    vi.stubEnv("NODE_ENV", "test");
    const el = await renderLoginForm();

    expect(el.textContent).toContain("Akun Demo");
    const username = el.querySelector<HTMLInputElement>("#loginUsername");
    const password = el.querySelector<HTMLInputElement>("#loginPassword");
    expect(username?.value).toBe("admin");
    expect(password?.value).toBe("admin");
  });

  it("menyembunyikan prefill dan kotak demo di production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const el = await renderLoginForm();

    expect(el.textContent).not.toContain("Akun Demo");
    expect(el.querySelector<HTMLInputElement>("#loginUsername")?.value).toBe("");
    expect(el.querySelector<HTMLInputElement>("#loginPassword")?.value).toBe("");
  });

  it("menampilkan pesan 401 generik tanpa menyebut kredensial demo", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fetchStub = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        error: { kode: "KREDENSIAL_SALAH", pesan: "Username atau password salah." },
      }),
    });
    vi.stubGlobal("fetch", fetchStub);

    const el = await renderLoginForm();
    const username = el.querySelector<HTMLInputElement>("#loginUsername")!;
    const password = el.querySelector<HTMLInputElement>("#loginPassword")!;
    const form = el.querySelector("form")!;

    await act(async () => {
      isi(username, "admin");
      isi(password, "salah");
    });
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const teks = el.textContent ?? "";
    expect(teks).toContain("Username atau password salah.");
    expect(teks).not.toContain("admin / admin");
    expect(push).not.toHaveBeenCalled();
  });

  it("mengarahkan ke dashboard dan menyimpan toast setelah login berhasil", async () => {
    vi.stubEnv("NODE_ENV", "test");
    const fetchStub = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ username: "admin" }),
    });
    vi.stubGlobal("fetch", fetchStub);

    const el = await renderLoginForm();
    const form = el.querySelector("form")!;

    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(push).toHaveBeenCalledWith("/app");
    expect(sessionStorage.getItem("spk-toast")).toContain("Berhasil masuk");
  });
});
