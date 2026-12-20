import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buatToken,
  cekKredensial,
  SESSION_MAX_AGE,
  verifikasiToken,
} from "@/lib/auth";

const SECRET = "rahasia-uji-yang-panjang-sekali-1234567890";

function sekarang(): number {
  return Math.floor(Date.now() / 1000);
}

function ubahPayload(token: string, ubah: (data: Record<string, unknown>) => void): string {
  const [payload, sig] = token.split(".");
  const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
  const data = JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
  ubah(data);
  const baru = btoa(JSON.stringify(data))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${baru}.${sig}`;
}

describe("token sesi", () => {
  it("dapat dibuat lalu diverifikasi kembali", async () => {
    const exp = sekarang() + SESSION_MAX_AGE;
    const token = await buatToken(SECRET, "admin", exp);

    expect(await verifikasiToken(SECRET, token)).toEqual({ username: "admin", exp });
  });

  it("menolak payload yang diubah", async () => {
    const token = await buatToken(SECRET, "admin", sekarang() + 3600);
    const palsu = ubahPayload(token, (data) => {
      data.sub = "root";
    });

    expect(await verifikasiToken(SECRET, palsu)).toBeNull();
  });

  it("menolak signature yang diubah", async () => {
    const token = await buatToken(SECRET, "admin", sekarang() + 3600);
    const [payload, sig] = token.split(".");
    const sigPalsu = (sig[0] === "a" ? "b" : "a") + sig.slice(1);

    expect(await verifikasiToken(SECRET, `${payload}.${sigPalsu}`)).toBeNull();
  });

  it("menolak token yang sudah kedaluwarsa", async () => {
    const token = await buatToken(SECRET, "admin", sekarang() - 1);

    expect(await verifikasiToken(SECRET, token)).toBeNull();
  });

  it("menolak token dengan secret berbeda", async () => {
    const token = await buatToken(SECRET, "admin", sekarang() + 3600);

    expect(await verifikasiToken("secret-lain-yang-juga-panjang-987654321", token)).toBeNull();
  });

  it("menolak token rusak atau kosong", async () => {
    expect(await verifikasiToken(SECRET, "")).toBeNull();
    expect(await verifikasiToken(SECRET, "bukan.token.valid")).toBeNull();
    expect(await verifikasiToken(SECRET, "abc")).toBeNull();
  });
});

describe("cekKredensial", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("menerima kredensial yang cocok dengan env", () => {
    vi.stubEnv("ADMIN_USERNAME", "admin");
    vi.stubEnv("ADMIN_PASSWORD", "s3cret");

    expect(cekKredensial({ username: "admin", password: "s3cret" })).toBe(true);
  });

  it("menolak password atau username yang salah", () => {
    vi.stubEnv("ADMIN_USERNAME", "admin");
    vi.stubEnv("ADMIN_PASSWORD", "s3cret");

    expect(cekKredensial({ username: "admin", password: "salah" })).toBe(false);
    expect(cekKredensial({ username: "root", password: "s3cret" })).toBe(false);
  });

  it("menolak semua kredensial saat ADMIN_PASSWORD belum diatur", () => {
    vi.stubEnv("ADMIN_USERNAME", "admin");
    vi.stubEnv("ADMIN_PASSWORD", "");

    expect(cekKredensial({ username: "admin", password: "" })).toBe(false);
    expect(cekKredensial({ username: "admin", password: "admin" })).toBe(false);
  });

  it("memakai username admin sebagai default bila ADMIN_USERNAME kosong", () => {
    vi.stubEnv("ADMIN_USERNAME", "");
    vi.stubEnv("ADMIN_PASSWORD", "s3cret");

    expect(cekKredensial({ username: "admin", password: "s3cret" })).toBe(true);
  });
});
