import { eq } from "drizzle-orm";
import { verifyPassword } from "better-auth/crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { account, rateLimit, user } from "@/db/schema";
import { getDb } from "@/db/client";
import { buatDbUji, type DbUji } from "./db-helper";
import { ambilCookieSesi } from "./auth-helper";

const RAHASIA = "rahasia-uji-better-auth-yang-cukup-panjang-123456";
const ADMIN_EMAIL = "admin@uji.local";
const ADMIN_PASSWORD = "rahasia-admin-123";

async function bersihkanEnvAuth() {
  vi.stubEnv("BETTER_AUTH_SECRET", "");
  vi.stubEnv("AUTH_SECRET", "");
  vi.stubEnv("BETTER_AUTH_URL", "");
  vi.stubEnv("GOOGLE_CLIENT_ID", "");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
  vi.stubEnv("ADMIN_EMAIL", "");
  vi.stubEnv("ADMIN_USERNAME", "");
  vi.stubEnv("ADMIN_PASSWORD", "");
  vi.stubEnv("BETTER_AUTH_RATE_LIMIT", "0");
}

describe("Better Auth", () => {
  let h: DbUji;

  beforeEach(async () => {
    h = await buatDbUji();
    bersihkanEnvAuth();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("TURSO_DATABASE_URL", h.url);
    vi.stubEnv("AUTH_SECRET", RAHASIA);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await h.tutup();
  });

  it("membuat admin lewat pastikanAdmin dengan password ter-hash dan email terverifikasi", async () => {
    vi.stubEnv("ADMIN_EMAIL", ADMIN_EMAIL);
    vi.stubEnv("ADMIN_PASSWORD", ADMIN_PASSWORD);
    vi.stubEnv("ADMIN_USERNAME", "AdminKu");

    const { pastikanAdmin, getAuth } = await import("@/lib/auth");
    await pastikanAdmin();

    const barisUser = await h.db
      .select()
      .from(user)
      .where(eq(user.email, ADMIN_EMAIL));
    expect(barisUser).toHaveLength(1);
    expect(barisUser[0]).toMatchObject({
      email: ADMIN_EMAIL,
      username: "adminku",
      displayUsername: "AdminKu",
      emailVerified: true,
    });

    const barisAkun = await h.db
      .select()
      .from(account)
      .where(eq(account.userId, barisUser[0].id));
    expect(barisAkun).toHaveLength(1);
    expect(barisAkun[0]).toMatchObject({
      providerId: "credential",
      accountId: barisUser[0].id,
    });
    expect(barisAkun[0].password).toBeTruthy();
    expect(barisAkun[0].password).not.toBe(ADMIN_PASSWORD);
    expect(
      await verifyPassword({ hash: barisAkun[0].password!, password: ADMIN_PASSWORD }),
    ).toBe(true);

    const masuk = await getAuth().api.signInUsername({
      body: { username: "ADMINKU", password: ADMIN_PASSWORD },
      returnHeaders: true,
    });
    expect(masuk.response.user.email).toBe(ADMIN_EMAIL);
    expect(ambilCookieSesi(masuk.headers)).toContain("better-auth.session_token=");
  });

  it("pastikanAdmin idempoten dan tidak menimpa password admin yang sudah ada", async () => {
    vi.stubEnv("ADMIN_EMAIL", ADMIN_EMAIL);
    vi.stubEnv("ADMIN_PASSWORD", ADMIN_PASSWORD);

    const { pastikanAdmin, getAuth } = await import("@/lib/auth");
    await pastikanAdmin();
    const [sebelum] = await h.db.select().from(user);
    const [akunSebelum] = await h.db.select().from(account);

    vi.stubEnv("ADMIN_PASSWORD", "password-baru-yang-tidak-dipakai");
    await pastikanAdmin();

    const semuaUser = await h.db.select().from(user);
    const semuaAkun = await h.db.select().from(account);
    expect(semuaUser).toHaveLength(1);
    expect(semuaAkun).toHaveLength(1);
    expect(semuaAkun[0].password).toBe(akunSebelum.password);
    expect(semuaUser[0].id).toBe(sebelum.id);

    await expect(
      getAuth().api.signInUsername({
        body: { username: "admin", password: "password-baru-yang-tidak-dipakai" },
      }),
    ).rejects.toMatchObject({ status: "UNAUTHORIZED" });
    const lama = await getAuth().api.signInUsername({
      body: { username: "admin", password: ADMIN_PASSWORD },
    });
    expect(lama.user.id).toBe(sebelum.id);
  });

  it("pastikanAdmin melewati email yang sudah terdaftar tanpa menimpa akun pengguna", async () => {
    const { daftarPenggunaUji } = await import("./auth-helper");
    const awal = await daftarPenggunaUji({
      username: "pemilik",
      email: ADMIN_EMAIL,
      password: "password-pemilik-awal",
    });
    vi.stubEnv("ADMIN_EMAIL", ADMIN_EMAIL);
    vi.stubEnv("ADMIN_PASSWORD", ADMIN_PASSWORD);
    vi.stubEnv("ADMIN_USERNAME", "admin");

    const { pastikanAdmin, getAuth } = await import("@/lib/auth");
    await pastikanAdmin();

    expect(await h.db.select().from(user)).toHaveLength(1);
    expect(await h.db.select().from(account)).toHaveLength(1);
    const masuk = await getAuth().api.signInEmail({
      body: { email: ADMIN_EMAIL, password: "password-pemilik-awal" },
    });
    expect(masuk.user.id).toBe(awal.userId);
    await expect(
      getAuth().api.signInUsername({
        body: { username: "admin", password: ADMIN_PASSWORD },
      }),
    ).rejects.toMatchObject({ status: "UNAUTHORIZED" });
  });

  it("pastikanAdmin melewati username yang sudah dipakai pengguna lain", async () => {
    const { daftarPenggunaUji } = await import("./auth-helper");
    await daftarPenggunaUji({
      username: "admin",
      email: "lain@uji.local",
    });
    vi.stubEnv("ADMIN_EMAIL", ADMIN_EMAIL);
    vi.stubEnv("ADMIN_PASSWORD", ADMIN_PASSWORD);
    vi.stubEnv("ADMIN_USERNAME", "Admin");

    const { pastikanAdmin } = await import("@/lib/auth");
    await pastikanAdmin();

    const semua = await h.db.select().from(user);
    expect(semua).toHaveLength(1);
    expect(semua[0].email).toBe("lain@uji.local");
  });

  it("pastikanAdmin tidak membuat admin dengan password pendek di production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BETTER_AUTH_URL", "https://spk.example.com");
    vi.stubEnv("ADMIN_EMAIL", ADMIN_EMAIL);
    vi.stubEnv("ADMIN_PASSWORD", "admin");

    const { pastikanAdmin } = await import("@/lib/auth");
    await pastikanAdmin();

    expect(await h.db.select().from(user)).toHaveLength(0);
  });

  it("hanya mengaktifkan Google saat client id dan secret sama-sama terisi", async () => {
    const { getAuth, googleAktif } = await import("@/lib/auth");

    expect(googleAktif()).toBe(false);
    expect(getAuth().options.socialProviders?.google).toBeUndefined();

    vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
    expect(googleAktif()).toBe(false);
    expect(getAuth().options.socialProviders?.google).toBeUndefined();

    vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret");
    expect(googleAktif()).toBe(true);
    const google = getAuth().options.socialProviders?.google as {
      clientId?: string;
      clientSecret?: string;
    };
    expect(google.clientId).toBe("client-id");
    expect(google.clientSecret).toBe("client-secret");
  });

  it("menonaktifkan penautan akun implisit dan memakai username plugin", async () => {
    const { getAuth } = await import("@/lib/auth");
    const auth = getAuth();
    expect(auth.options.account?.accountLinking?.disableImplicitLinking).toBe(
      true,
    );
    expect(auth.options.plugins?.some((p) => p.id === "username")).toBe(true);
  });

  it("menggunakan baseURL dev localhost dan baseURL production dari BETTER_AUTH_URL", async () => {
    vi.stubEnv("PORT", "4321");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("BETTER_AUTH_URL", "https://diabaikan.example.com");
    const { getAuth } = await import("@/lib/auth");
    expect(getAuth().options.baseURL).toBe("http://localhost:4321");

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BETTER_AUTH_URL", "https://spk.example.com");
    expect(getAuth().options.baseURL).toBe("https://spk.example.com");
  });

  it("memakai cache auth berbeda saat URL database atau konfigurasi berubah", async () => {
    const { getAuth } = await import("@/lib/auth");
    const auth1 = getAuth();
    expect(getAuth()).toBe(auth1);

    vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret");
    expect(getAuth()).not.toBe(auth1);

    const h2 = await buatDbUji();
    try {
      vi.stubEnv("TURSO_DATABASE_URL", h2.url);
      expect(getAuth()).not.toBe(auth1);
      expect(getDb()).toBeTruthy();
    } finally {
      await h2.tutup();
    }
  });

  it("rate limit database aktif lewat env dan membatasi sign-in per IP", async () => {
    vi.stubEnv("BETTER_AUTH_RATE_LIMIT", "1");
    const { getAuth } = await import("@/lib/auth");
    const auth = getAuth();

    async function signInSalah(ip: string): Promise<Response> {
      return auth.handler(
        new Request("http://localhost:3000/api/auth/sign-in/username", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            "x-forwarded-for": ip,
          },
          body: JSON.stringify({
            username: "tidakada",
            password: "password-salah-panjang",
          }),
        }),
      );
    }

    for (let i = 0; i < 3; i++) {
      expect((await signInSalah("10.0.0.8")).status).toBe(401);
    }
    const keempat = await signInSalah("10.0.0.8");
    expect(keempat.status).toBe(429);
    expect(keempat.headers.get("x-retry-after")).toBeTruthy();

    const ipLain = await signInSalah("10.0.0.9");
    expect(ipLain.status).toBe(401);

    const barisLimit = await h.db.select().from(rateLimit);
    expect(barisLimit.length).toBeGreaterThan(0);
  });

  it("rate limit nonaktif saat test kecuali diaktifkan lewat env", async () => {
    const { getAuth } = await import("@/lib/auth");
    const auth = getAuth();

    for (let i = 0; i < 4; i++) {
      const res = await auth.handler(
        new Request("http://localhost:3000/api/auth/sign-in/username", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            "x-forwarded-for": "10.0.0.10",
          },
          body: JSON.stringify({
            username: "tidakada",
            password: "password-salah-panjang",
          }),
        }),
      );
      expect(res.status).toBe(401);
    }
    expect(await h.db.select().from(rateLimit)).toHaveLength(0);
  });
});
