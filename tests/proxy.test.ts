import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { buatToken, SESSION_COOKIE } from "@/lib/auth";

const SECRET = "0123456789abcdef0123456789abcdef";

function sekarang(): number {
  return Math.floor(Date.now() / 1000);
}

function minta(path: string, token?: string): NextRequest {
  const headers = new Headers();
  if (token) headers.set("cookie", `${SESSION_COOKIE}=${token}`);
  return new NextRequest(`http://localhost${path}`, { headers });
}

describe("proxy autentikasi", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mengalihkan halaman /app tanpa sesi ke /login", async () => {
    vi.stubEnv("AUTH_SECRET", SECRET);
    const res = await proxy(minta("/app/kriteria"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login");
  });

  it("mengembalikan 401 JSON untuk /api tanpa sesi", async () => {
    vi.stubEnv("AUTH_SECRET", SECRET);
    const res = await proxy(minta("/api/state"));

    expect(res.status).toBe(401);
    expect((await res.json()).error.kode).toBe("TIDAK_TERAUTENTIKASI");
  });

  it("meloloskan rute publik login dan logout tanpa sesi", async () => {
    vi.stubEnv("AUTH_SECRET", SECRET);
    for (const path of ["/api/auth/login", "/api/auth/logout"]) {
      const res = await proxy(minta(path));
      expect(res.status, path).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    }
  });

  it("meloloskan request dengan cookie sesi valid", async () => {
    vi.stubEnv("AUTH_SECRET", SECRET);
    const token = await buatToken(SECRET, "admin", sekarang() + 3600);

    const halaman = await proxy(minta("/app", token));
    expect(halaman.status).toBe(200);
    expect(halaman.headers.get("location")).toBeNull();

    const api = await proxy(minta("/api/state", token));
    expect(api.status).toBe(200);
    expect(api.headers.get("location")).toBeNull();
  });

  it("menolak cookie kedaluwarsa atau rusak", async () => {
    vi.stubEnv("AUTH_SECRET", SECRET);
    const kedaluwarsa = await buatToken(SECRET, "admin", sekarang() - 1);

    expect((await proxy(minta("/api/state", kedaluwarsa))).status).toBe(401);
    expect((await proxy(minta("/app", "rusak"))).status).toBe(307);
  });

  it("menolak cookie yang ditandatangani dengan AUTH_SECRET placeholder atau pendek", async () => {
    const placeholder = "ganti-dengan-string-acak-panjang";
    const tokenPlaceholder = await buatToken(placeholder, "admin", sekarang() + 3600);
    vi.stubEnv("AUTH_SECRET", placeholder);
    expect((await proxy(minta("/api/state", tokenPlaceholder))).status).toBe(401);

    const pendek = "pendek";
    const tokenPendek = await buatToken(pendek, "admin", sekarang() + 3600);
    vi.stubEnv("AUTH_SECRET", pendek);
    expect((await proxy(minta("/app", tokenPendek))).status).toBe(307);
  });
});
