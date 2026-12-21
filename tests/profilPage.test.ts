import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { redirect, ambilSesiServer, googleAktif, getDb, barisAkun } =
  vi.hoisted(() => ({
    redirect: vi.fn((url: string) => {
      throw new Error(`REDIRECT:${url}`);
    }),
    ambilSesiServer: vi.fn(),
    googleAktif: vi.fn(() => true),
    getDb: vi.fn(),
    barisAkun: {
      current: [] as { providerId: string; password: string | null }[],
    },
  }));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/sesiServer", () => ({ ambilSesiServer }));
vi.mock("@/lib/auth", () => ({ googleAktif }));
vi.mock("@/lib/auth-client", () => ({ authClient: {} }));
vi.mock("@/db/client", () => ({ getDb }));

beforeEach(() => {
  redirect.mockClear();
  ambilSesiServer.mockReset();
  googleAktif.mockReset().mockReturnValue(true);
  barisAkun.current = [];
  getDb.mockReset().mockReturnValue({
    select: () => ({
      from: () => ({
        where: () => Promise.resolve(barisAkun.current),
      }),
    }),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("halaman profil", () => {
  it("mengalihkan ke /login bila tidak ada sesi", async () => {
    ambilSesiServer.mockResolvedValue(null);
    const { default: ProfilPage } = await import("@/app/app/profil/page");

    await expect(ProfilPage()).rejects.toThrow("REDIRECT:/login");
    expect(getDb).not.toHaveBeenCalled();
  }, 15000);

  it("meneruskan identitas, status password, dan status Google ke ProfilForm", async () => {
    ambilSesiServer.mockResolvedValue({
      user: {
        id: "u1",
        username: "budi_s",
        displayUsername: "Budi_S",
        name: "Budi",
        email: "budi@uji.local",
      },
    });
    barisAkun.current = [
      { providerId: "credential", password: "hash-rahasia" },
      { providerId: "google", password: null },
    ];
    const { default: ProfilPage } = await import("@/app/app/profil/page");
    const elemen = await ProfilPage();

    expect(elemen.props).toMatchObject({
      username: "budi_s",
      displayUsername: "Budi_S",
      email: "budi@uji.local",
      punyaPassword: true,
      googleTertaut: true,
      googleAktif: true,
    });
    expect(JSON.stringify(elemen.props)).not.toContain("hash-rahasia");
  });

  it("menandai pengguna Google-only tanpa password kredensial", async () => {
    ambilSesiServer.mockResolvedValue({
      user: {
        id: "u2",
        username: "siti_g",
        displayUsername: null,
        name: "Siti",
        email: "siti@uji.local",
      },
    });
    googleAktif.mockReturnValue(false);
    barisAkun.current = [{ providerId: "google", password: null }];
    const { default: ProfilPage } = await import("@/app/app/profil/page");
    const elemen = await ProfilPage();

    expect(elemen.props).toMatchObject({
      username: "siti_g",
      displayUsername: "siti_g",
      email: "siti@uji.local",
      punyaPassword: false,
      googleTertaut: true,
      googleAktif: false,
    });
  });
});
