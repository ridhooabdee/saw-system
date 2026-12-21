import { afterEach, describe, expect, it, vi } from "vitest";

const { redirect, ambilSesiServer, googleAktif } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  ambilSesiServer: vi.fn(),
  googleAktif: vi.fn(() => true),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/sesiServer", () => ({ ambilSesiServer }));
vi.mock("@/lib/auth", () => ({ googleAktif }));
vi.mock("@/lib/auth-client", () => ({ authClient: {} }));

afterEach(() => {
  redirect.mockClear();
  ambilSesiServer.mockReset();
  googleAktif.mockClear();
});

describe("halaman login dan register", () => {
  it("mengalihkan pengguna yang sudah login dari /login dan /register ke /app", async () => {
    ambilSesiServer.mockResolvedValue({ user: { id: "u1" } });
    const { default: LoginPage } = await import("@/app/login/page");
    const { default: RegisterPage } = await import("@/app/register/page");

    await expect(LoginPage({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      "REDIRECT:/app",
    );
    await expect(
      RegisterPage({ searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("REDIRECT:/app");
    expect(redirect).toHaveBeenCalledTimes(2);
  });

  it("meneruskan status Google dan error OAuth ke form login", async () => {
    ambilSesiServer.mockResolvedValue(null);
    const { default: LoginPage } = await import("@/app/login/page");
    const elemen = await LoginPage({
      searchParams: Promise.resolve({ error: "account_not_linked" }),
    });

    expect(elemen.props.googleAktif).toBe(true);
    expect(elemen.props.errorAwal).toContain("halaman profil");
  });

  it("meneruskan status Google ke form register tanpa error", async () => {
    ambilSesiServer.mockResolvedValue(null);
    googleAktif.mockReturnValue(false);
    const { default: RegisterPage } = await import("@/app/register/page");
    const elemen = await RegisterPage({
      searchParams: Promise.resolve({}),
    });

    expect(elemen.props.googleAktif).toBe(false);
    expect(elemen.props.errorAwal).toBeNull();
  });
});
