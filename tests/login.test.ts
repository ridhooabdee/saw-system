import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { resetBatasLogin } from "@/lib/batasLogin";

const SECRET = "0123456789abcdef0123456789abcdef";
const PASSWORD = "password-panjang";

function req(body: unknown, ip = "10.0.0.1"): Request {
  return new Request("http://localhost/api/auth/login", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_SECRET", SECRET);
    vi.stubEnv("ADMIN_USERNAME", "admin");
    vi.stubEnv("ADMIN_PASSWORD", PASSWORD);
    vi.stubEnv("NODE_ENV", "test");
    resetBatasLogin();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetBatasLogin();
  });

  it("menolak AUTH_SECRET kosong, pendek, atau placeholder dengan 500", async () => {
    for (const secret of ["", "pendek", "ganti-dengan-string-acak-panjang"]) {
      vi.stubEnv("AUTH_SECRET", secret);
      const res = await login(req({ username: "admin", password: PASSWORD }));
      expect(res.status, secret).toBe(500);
      expect((await res.json()).error.kode).toBe("KONFIGURASI");
    }
  });

  it("menolak ADMIN_PASSWORD kosong atau pendek di production dengan 500", async () => {
    vi.stubEnv("NODE_ENV", "production");
    for (const pass of ["", "admin", "s3cret"]) {
      vi.stubEnv("ADMIN_PASSWORD", pass);
      const res = await login(req({ username: "admin", password: "apa-saja" }));
      expect(res.status, pass).toBe(500);
      expect((await res.json()).error.kode).toBe("KONFIGURASI");
    }
  });

  it("mengembalikan 401 generik untuk kredensial salah", async () => {
    const res = await login(req({ username: "admin", password: "salah" }));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.kode).toBe("KREDENSIAL_SALAH");
    expect(body.error.pesan).toBe("Username atau password salah.");
  });

  it("mengembalikan 200 dan cookie sesi httpOnly SameSite=Lax", async () => {
    const res = await login(req({ username: "admin", password: PASSWORD }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ username: "admin" });

    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("spk_session=");
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie.toLowerCase()).toContain("samesite=lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=604800");
    expect(cookie.toLowerCase()).not.toContain("secure");
  });

  it("menandai cookie Secure di production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const res = await login(req({ username: "admin", password: PASSWORD }));
    expect(res.status).toBe(200);
    expect((res.headers.get("set-cookie") ?? "").toLowerCase()).toContain("secure");
  });

  it("membatasi 5 percobaan gagal per IP lalu 429 dengan Retry-After", async () => {
    const ip = "10.0.0.2";
    for (let i = 0; i < 5; i++) {
      const res = await login(req({ username: "admin", password: "salah" }, ip));
      expect(res.status).toBe(401);
    }

    const ke6 = await login(req({ username: "admin", password: PASSWORD }, ip));
    expect(ke6.status).toBe(429);
    expect(Number(ke6.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await ke6.json()).error.kode).toBe("TERLALU_BANYAK");

    const ipLain = await login(
      req({ username: "admin", password: PASSWORD }, "10.0.0.3"),
    );
    expect(ipLain.status).toBe(200);
  });

  it("mereset hitungan percobaan gagal setelah login berhasil", async () => {
    const ip = "10.0.0.4";
    for (let i = 0; i < 4; i++) {
      expect((await login(req({ username: "admin", password: "salah" }, ip))).status).toBe(401);
    }
    expect((await login(req({ username: "admin", password: PASSWORD }, ip))).status).toBe(200);

    for (let i = 0; i < 5; i++) {
      expect((await login(req({ username: "admin", password: "salah" }, ip))).status).toBe(401);
    }
    expect((await login(req({ username: "admin", password: PASSWORD }, ip))).status).toBe(429);
  });

  it("menolak body tidak valid dengan 400", async () => {
    const rusak = await login(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{bukan json",
      }),
    );
    expect(rusak.status).toBe(400);
    expect((await rusak.json()).error.kode).toBe("FORMAT");

    const kosong = await login(req({ username: " ", password: "" }));
    expect(kosong.status).toBe(400);
    expect((await kosong.json()).error.kode).toBe("VALIDASI");
  });
});
