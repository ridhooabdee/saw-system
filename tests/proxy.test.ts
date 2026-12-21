import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

function minta(path: string, cookie?: string): NextRequest {
  const headers = new Headers();
  if (cookie) headers.set("cookie", cookie);
  return new NextRequest(`http://localhost${path}`, { headers });
}

describe("proxy autentikasi", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mengalihkan halaman /app tanpa cookie sesi ke /login", async () => {
    const res = await proxy(minta("/app/kriteria"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login");
  });

  it("mengembalikan 401 JSON untuk /api non-auth tanpa cookie sesi", async () => {
    const res = await proxy(minta("/api/state"));

    expect(res.status).toBe(401);
    expect((await res.json()).error).toEqual({
      kode: "TIDAK_TERAUTENTIKASI",
      pesan: "Sesi tidak valid. Silakan masuk kembali.",
    });
  });

  it("meloloskan semua rute /api/auth tanpa cookie sesi", async () => {
    for (const path of [
      "/api/auth/get-session",
      "/api/auth/sign-in/username",
      "/api/auth/sign-up/email",
      "/api/auth/callback/google",
    ]) {
      const res = await proxy(minta(path));
      expect(res.status, path).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    }
  });

  it("meloloskan halaman dan API bila cookie sesi Better Auth ada", async () => {
    const cookie = "better-auth.session_token=token-apa-saja";
    const halaman = await proxy(minta("/app", cookie));
    expect(halaman.status).toBe(200);
    expect(halaman.headers.get("location")).toBeNull();

    const api = await proxy(minta("/api/state", cookie));
    expect(api.status).toBe(200);
    expect(api.headers.get("location")).toBeNull();
  });

  it("mengenali cookie sesi berawalan __Secure-", async () => {
    const res = await proxy(
      minta("/app", "__Secure-better-auth.session_token=token-aman"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("mengabaikan cookie lain yang bukan sesi Better Auth", async () => {
    expect((await proxy(minta("/app", "cookie-lain=abc"))).status).toBe(307);
    expect(
      (await proxy(minta("/api/state", "cookie-lain=abc"))).status,
    ).toBe(401);
  });
});
