import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as authGet, POST as authPost } from "@/app/api/auth/[...all]/route";
import { account, user } from "@/db/schema";
import { buatDbUji, type DbUji } from "./db-helper";
import { ambilCookieSesi } from "./auth-helper";

const RAHASIA = "rahasia-uji-route-auth-yang-cukup-panjang-123456";
const ADMIN_EMAIL = "admin@uji.local";
const ADMIN_PASSWORD = "rahasia-admin-123";

function authReq(
  path: string,
  options?: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  },
): Request {
  const method = options?.method ?? (options?.body !== undefined ? "POST" : "GET");
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    "x-forwarded-for": "127.0.0.1",
    ...options?.headers,
  };
  const init: RequestInit = { method, headers };
  if (options?.body !== undefined) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(options.body);
  }
  return new Request(`http://localhost:3000/api/auth${path}`, init);
}

describe("route /api/auth/[...all]", () => {
  let h: DbUji;

  beforeEach(async () => {
    h = await buatDbUji();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("TURSO_DATABASE_URL", h.url);
    vi.stubEnv("AUTH_SECRET", RAHASIA);
    vi.stubEnv("BETTER_AUTH_RATE_LIMIT", "0");
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    vi.stubEnv("ADMIN_EMAIL", ADMIN_EMAIL);
    vi.stubEnv("ADMIN_PASSWORD", ADMIN_PASSWORD);
    vi.stubEnv("ADMIN_USERNAME", "admin");
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await h.tutup();
  });

  it("membuat admin secara lazy saat sign-in username pertama lalu mengembalikan cookie sesi", async () => {
    const res = await authPost(
      authReq("/sign-in/username", {
        body: { username: "admin", password: ADMIN_PASSWORD },
      }),
    );
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.user).toMatchObject({
      email: ADMIN_EMAIL,
      username: "admin",
      displayUsername: "admin",
    });

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("better-auth.session_token=");
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie).toContain("Path=/");
    expect(setCookie).toContain("Max-Age=604800");
    expect(setCookie.toLowerCase()).not.toContain("secure");

    expect(await h.db.select().from(user)).toHaveLength(1);
    expect(await h.db.select().from(account)).toHaveLength(1);

    const cookie = ambilCookieSesi(res.headers);
    const sesiRes = await authGet(
      authReq("/get-session", { headers: { cookie } }),
    );
    expect(sesiRes.status).toBe(200);
    const sesi = await sesiRes.json();
    expect(sesi.user.email).toBe(ADMIN_EMAIL);
  });

  it("sign-in email dan username menerima kredensial benar serta menolak yang salah", async () => {
    await authPost(
      authReq("/sign-up/email", {
        body: {
          name: "Budi",
          email: "budi@uji.local",
          password: "password-budi-panjang",
          username: "Budi_S",
          displayUsername: "Budi_S",
        },
      }),
    );

    const viaUsername = await authPost(
      authReq("/sign-in/username", {
        body: { username: "budi_s", password: "password-budi-panjang" },
      }),
    );
    expect(viaUsername.status).toBe(200);
    expect((await viaUsername.json()).user.email).toBe("budi@uji.local");

    const viaEmail = await authPost(
      authReq("/sign-in/email", {
        body: { email: "budi@uji.local", password: "password-budi-panjang" },
      }),
    );
    expect(viaEmail.status).toBe(200);

    const salah = await authPost(
      authReq("/sign-in/username", {
        body: { username: "budi_s", password: "salah-sekali" },
      }),
    );
    expect(salah.status).toBe(401);
    expect((await salah.json()).code).toBe("INVALID_USERNAME_OR_PASSWORD");
  });

  it("menolak username duplikat tanpa membedakan huruf besar-kecil", async () => {
    const pertama = await authPost(
      authReq("/sign-up/email", {
        body: {
          name: "Satu",
          email: "satu@uji.local",
          password: "password-satu-panjang",
          username: "Pengguna",
          displayUsername: "Pengguna",
        },
      }),
    );
    expect(pertama.status).toBe(200);

    const kedua = await authPost(
      authReq("/sign-up/email", {
        body: {
          name: "Dua",
          email: "dua@uji.local",
          password: "password-dua-panjang",
          username: "pengguna",
          displayUsername: "pengguna",
        },
      }),
    );
    expect(kedua.status).toBe(400);
    expect((await kedua.json()).code).toBe("USERNAME_IS_ALREADY_TAKEN");
  });

  it("sign-out menghapus sesi dan mengarahkan cookie kedaluwarsa", async () => {
    const daftar = await authPost(
      authReq("/sign-up/email", {
        body: {
          name: "Keluar",
          email: "keluar@uji.local",
          password: "password-keluar-panjang",
          username: "keluar",
          displayUsername: "keluar",
        },
      }),
    );
    const cookie = ambilCookieSesi(daftar.headers);
    expect(cookie).toContain("better-auth.session_token=");

    const keluar = await authPost(
      authReq("/sign-out", { body: {}, headers: { cookie } }),
    );
    expect(keluar.status).toBe(200);
    const setCookie = keluar.headers.get("set-cookie") ?? "";
    expect(setCookie.toLowerCase()).toContain("max-age=0");

    const sesi = await authGet(
      authReq("/get-session", { headers: { cookie } }),
    );
    expect(await sesi.json()).toBeNull();
  });

  it("tidak menimpa admin env bila email sudah terdaftar lewat sign-up biasa", async () => {
    const daftar = await authPost(
      authReq("/sign-up/email", {
        body: {
          name: "Admin Asli",
          email: ADMIN_EMAIL,
          password: "password-admin-asli",
          username: "adminasli",
          displayUsername: "adminasli",
        },
      }),
    );
    expect(daftar.status).toBe(200);

    const loginEnv = await authPost(
      authReq("/sign-in/username", {
        body: { username: "admin", password: ADMIN_PASSWORD },
      }),
    );
    expect(loginEnv.status).toBe(401);

    const loginAsli = await authPost(
      authReq("/sign-in/username", {
        body: { username: "adminasli", password: "password-admin-asli" },
      }),
    );
    expect(loginAsli.status).toBe(200);
    expect(await h.db.select().from(user)).toHaveLength(1);
  });
});
