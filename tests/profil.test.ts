import { verifyPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH as patchUsername } from "@/app/api/profil/username/route";
import { POST as postPassword } from "@/app/api/profil/password/route";
import { getAuth } from "@/lib/auth";
import { wajibSesi } from "@/lib/akses";
import { account, user } from "@/db/schema";
import { ambilCookieSesi, daftarPenggunaUji, type SesiUji } from "./auth-helper";
import { buatDbUji, type DbUji } from "./db-helper";

const RAHASIA = "rahasia-uji-profil-api-yang-cukup-panjang-123456";
const PASSWORD_A = "password-lama-123";
const PASSWORD_B = "password-lain-123";

function reqJson(
  method: string,
  url: string,
  opsi?: { cookie?: string; body?: unknown; bodyMentah?: string },
): Request {
  const headers: Record<string, string> = {};
  if (opsi?.cookie) headers.cookie = opsi.cookie;
  const init: RequestInit = { method, headers };
  if (opsi?.bodyMentah !== undefined) {
    headers["content-type"] = "application/json";
    init.body = opsi.bodyMentah;
  } else if (opsi?.body !== undefined) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(opsi.body);
  }
  return new Request(`http://localhost${url}`, init);
}

function patchUsernameReq(cookie: string, body: unknown): Request {
  return reqJson("PATCH", "/api/profil/username", { cookie, body });
}

function postPasswordReq(cookie: string, body: unknown): Request {
  return reqJson("POST", "/api/profil/password", { cookie, body });
}

async function masukUsername(
  username: string,
  password: string,
): Promise<string> {
  const hasil = await getAuth().api.signInUsername({
    body: { username, password },
    returnHeaders: true,
  });
  return ambilCookieSesi(hasil.headers);
}

describe("API profil", () => {
  let h: DbUji;
  let sesiA: SesiUji;
  let sesiB: SesiUji;

  async function bersihkanTabel() {
    for (const tabel of [
      "account",
      "session",
      "user_settings",
      "perhitungan_detail",
      "perhitungan",
      "nilai",
      "alternatif",
      "kriteria",
      "project_state_versi",
      "projects",
      "user",
      "verification",
      "rate_limit",
    ]) {
      await h.client.execute(`delete from ${tabel}`);
    }
  }

  async function jadikanGoogleSaja(userId: string) {
    await h.db
      .delete(account)
      .where(
        and(eq(account.userId, userId), eq(account.providerId, "credential")),
      );
    const sekarang = new Date();
    await h.db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: `google-${userId}`,
      providerId: "google",
      userId,
      createdAt: sekarang,
      updatedAt: sekarang,
    });
  }

  beforeAll(async () => {
    h = await buatDbUji();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("TURSO_DATABASE_URL", h.url);
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    vi.stubEnv("AUTH_SECRET", RAHASIA);
    vi.stubEnv("BETTER_AUTH_URL", "");
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    vi.stubEnv("ADMIN_EMAIL", "");
    vi.stubEnv("ADMIN_PASSWORD", "");
    vi.stubEnv("ADMIN_USERNAME", "");
    vi.stubEnv("BETTER_AUTH_RATE_LIMIT", "0");
  }, 30000);

  afterAll(async () => {
    vi.unstubAllEnvs();
    await h.tutup();
  });

  beforeEach(async () => {
    await bersihkanTabel();
    sesiA = await daftarPenggunaUji({
      username: "profil_user_a",
      email: "profil-a@uji.local",
      password: PASSWORD_A,
    });
    sesiB = await daftarPenggunaUji({
      username: "profil_user_b",
      email: "profil-b@uji.local",
      password: PASSWORD_B,
    });
  }, 30000);

  describe("autentikasi & format body", () => {
    it("menolak kedua endpoint tanpa sesi dengan 401 pesan proxy", async () => {
      const daftar = await Promise.all([
        patchUsername(
          reqJson("PATCH", "/api/profil/username", {
            body: { username: "baru_sekali" },
          }),
        ),
        postPassword(
          reqJson("POST", "/api/profil/password", {
            body: { newPassword: "password-baru-123" },
          }),
        ),
      ]);

      for (const res of daftar) {
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({
          error: {
            kode: "TIDAK_TERAUTENTIKASI",
            pesan: "Sesi tidak valid. Silakan masuk kembali.",
          },
        });
      }
    });

    it("menolak body bukan JSON dengan 400 FORMAT", async () => {
      const username = await patchUsername(
        reqJson("PATCH", "/api/profil/username", {
          cookie: sesiA.cookie,
          bodyMentah: "{bukan json",
        }),
      );
      expect(username.status).toBe(400);
      expect(await username.json()).toEqual({
        error: {
          kode: "FORMAT",
          pesan: "Body harus berupa JSON.",
        },
      });

      const password = await postPassword(
        reqJson("POST", "/api/profil/password", {
          cookie: sesiA.cookie,
          bodyMentah: "{bukan json",
        }),
      );
      expect(password.status).toBe(400);
      expect((await password.json()).error.kode).toBe("FORMAT");
    });
  });

  describe("PATCH /api/profil/username", () => {
    it("memangkas, menormalkan huruf kecil, menyimpan displayUsername, dan memperbarui sesi", async () => {
      const res = await patchUsername(
        patchUsernameReq(sesiA.cookie, { username: "  Nama_Baru.X  " }),
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        user: {
          username: "nama_baru.x",
          displayUsername: "Nama_Baru.X",
        },
      });

      const [baris] = await h.db
        .select()
        .from(user)
        .where(eq(user.id, sesiA.userId))
        .limit(1);
      expect(baris.username).toBe("nama_baru.x");
      expect(baris.displayUsername).toBe("Nama_Baru.X");

      const cookieBaru = ambilCookieSesi(res.headers);
      expect(cookieBaru).toContain("better-auth.session_token=");
      const cekSesi = await wajibSesi(
        new Request("http://localhost/api/kriteria", {
          headers: { cookie: cookieBaru },
        }),
      );
      expect(cekSesi).toEqual({ ok: true, userId: sesiA.userId });

      const sesi = await getAuth().api.getSession({
        headers: new Headers({ cookie: cookieBaru }),
      });
      expect(sesi?.user.username).toBe("nama_baru.x");
      expect(sesi?.user.displayUsername).toBe("Nama_Baru.X");

      const cookieLogin = await masukUsername(
        "NAMA_BARU.X",
        PASSWORD_A,
      );
      expect(cookieLogin).toContain("better-auth.session_token=");

      const samaBedaHuruf = await patchUsername(
        patchUsernameReq(sesiA.cookie, { username: "NAMA_BARU.X" }),
      );
      expect(samaBedaHuruf.status).toBe(200);
      expect(await samaBedaHuruf.json()).toEqual({
        user: {
          username: "nama_baru.x",
          displayUsername: "NAMA_BARU.X",
        },
      });
    });

    it("menolak username yang sudah dipakai pengguna lain tanpa memandang huruf besar-kecil", async () => {
      const res = await patchUsername(
        patchUsernameReq(sesiA.cookie, { username: "  PROFIL_USER_B " }),
      );
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({
        error: {
          kode: "USERNAME_IS_ALREADY_TAKEN",
          pesan: "Username sudah digunakan. Pilih username lain.",
        },
      });

      const [barisA] = await h.db
        .select()
        .from(user)
        .where(eq(user.id, sesiA.userId))
        .limit(1);
      expect(barisA.username).toBe("profil_user_a");
    });

    it("menolak username kosong, pendek, panjang, dan karakter terlarang dengan 400", async () => {
      const kasus: [unknown, string, string][] = [
        [{}, "VALIDASI", "Username wajib diisi."],
        [{ username: "   " }, "VALIDASI", "Username wajib diisi."],
        [{ username: 123 }, "VALIDASI", "Username wajib diisi."],
        [{ username: "ab" }, "USERNAME_TOO_SHORT", "Username minimal 3 karakter."],
        [
          { username: "a".repeat(31) },
          "USERNAME_TOO_LONG",
          "Username maksimal 30 karakter.",
        ],
        [
          { username: "nama baru!" },
          "INVALID_USERNAME",
          "Username hanya boleh berisi huruf, angka, garis bawah, dan titik.",
        ],
      ];

      for (const [body, kode, pesan] of kasus) {
        const res = await patchUsername(patchUsernameReq(sesiA.cookie, body));
        expect(res.status, JSON.stringify(body)).toBe(400);
        expect(await res.json()).toEqual({ error: { kode, pesan } });
      }

      const [barisA] = await h.db
        .select()
        .from(user)
        .where(eq(user.id, sesiA.userId))
        .limit(1);
      expect(barisA.username).toBe("profil_user_a");
    });
  });

  describe("POST /api/profil/password", () => {
    it("mengubah password dengan verifikasi password saat ini, mencabut sesi lain, dan meneruskan cookie baru", async () => {
      const sesiKedua = await masukUsername("profil_user_a", PASSWORD_A);
      expect(sesiKedua).toContain("better-auth.session_token=");

      const res = await postPassword(
        postPasswordReq(sesiA.cookie, {
          currentPassword: PASSWORD_A,
          newPassword: "password-baru-456",
        }),
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });

      const cookieBaru = ambilCookieSesi(res.headers);
      expect(cookieBaru).toContain("better-auth.session_token=");
      expect(cookieBaru).not.toBe(sesiA.cookie);
      const cekBaru = await wajibSesi(
        new Request("http://localhost/api/kriteria", {
          headers: { cookie: cookieBaru },
        }),
      );
      expect(cekBaru).toEqual({ ok: true, userId: sesiA.userId });

      for (const cookieLama of [sesiA.cookie, sesiKedua]) {
        const cekLama = await wajibSesi(
          new Request("http://localhost/api/kriteria", {
            headers: { cookie: cookieLama },
          }),
        );
        expect(cekLama.ok).toBe(false);
        if (!cekLama.ok) expect(cekLama.response.status).toBe(401);
      }

      const cekB = await wajibSesi(
        new Request("http://localhost/api/kriteria", {
          headers: { cookie: sesiB.cookie },
        }),
      );
      expect(cekB).toEqual({ ok: true, userId: sesiB.userId });

      const [akun] = await h.db
        .select()
        .from(account)
        .where(
          and(
            eq(account.userId, sesiA.userId),
            eq(account.providerId, "credential"),
          ),
        );
      expect(akun.password).toBeTruthy();
      expect(akun.password).not.toBe("password-baru-456");
      expect(
        await verifyPassword({
          hash: akun.password!,
          password: "password-baru-456",
        }),
      ).toBe(true);

      await expect(
        getAuth().api.signInUsername({
          body: { username: "profil_user_a", password: PASSWORD_A },
        }),
      ).rejects.toThrow();
      const cookieLogin = await masukUsername(
        "profil_user_a",
        "password-baru-456",
      );
      expect(cookieLogin).toContain("better-auth.session_token=");
    });

    it("menolak password saat ini yang salah tanpa mengubah password", async () => {
      const res = await postPassword(
        postPasswordReq(sesiA.cookie, {
          currentPassword: "password-salah-sekali",
          newPassword: "password-baru-456",
        }),
      );
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({
        error: {
          kode: "INVALID_PASSWORD",
          pesan: "Password saat ini salah.",
        },
      });

      const cekLama = await masukUsername("profil_user_a", PASSWORD_A);
      expect(cekLama).toContain("better-auth.session_token=");
      const cekSesi = await wajibSesi(
        new Request("http://localhost/api/kriteria", {
          headers: { cookie: sesiA.cookie },
        }),
      );
      expect(cekSesi).toEqual({ ok: true, userId: sesiA.userId });
    });

    it("memvalidasi password saat ini wajib, password baru wajib, dan panjang minimal", async () => {
      const tanpaCurrent = await postPassword(
        postPasswordReq(sesiA.cookie, { newPassword: "password-baru-456" }),
      );
      expect(tanpaCurrent.status).toBe(400);
      expect(await tanpaCurrent.json()).toEqual({
        error: {
          kode: "VALIDASI",
          pesan: "Password saat ini wajib diisi.",
        },
      });

      for (const body of [{}, { newPassword: "" }, { currentPassword: PASSWORD_A }]) {
        const res = await postPassword(postPasswordReq(sesiA.cookie, body));
        expect(res.status, JSON.stringify(body)).toBe(400);
        expect(await res.json()).toEqual({
          error: {
            kode: "VALIDASI",
            pesan: "Password baru wajib diisi.",
          },
        });
      }

      const pendek = await postPassword(
        postPasswordReq(sesiA.cookie, {
          currentPassword: PASSWORD_A,
          newPassword: "pendek",
        }),
      );
      expect(pendek.status).toBe(400);
      expect(await pendek.json()).toEqual({
        error: {
          kode: "PASSWORD_TOO_SHORT",
          pesan: "Password minimal 8 karakter.",
        },
      });
    });

    it("memungkinkan pengguna Google-only mengatur password baru tanpa password saat ini", async () => {
      await jadikanGoogleSaja(sesiA.userId);

      const set = await postPassword(
        postPasswordReq(sesiA.cookie, { newPassword: "password-google-789" }),
      );
      expect(set.status).toBe(200);
      expect(await set.json()).toEqual({ ok: true });

      const akunA = await h.db
        .select()
        .from(account)
        .where(eq(account.userId, sesiA.userId));
      const kredensial = akunA.filter((a) => a.providerId === "credential");
      expect(kredensial).toHaveLength(1);
      expect(kredensial[0].password).toBeTruthy();
      expect(kredensial[0].password).not.toBe("password-google-789");
      expect(
        await verifyPassword({
          hash: kredensial[0].password!,
          password: "password-google-789",
        }),
      ).toBe(true);
      expect(akunA.some((a) => a.providerId === "google")).toBe(true);

      const cookieLogin = await masukUsername(
        "profil_user_a",
        "password-google-789",
      );
      expect(cookieLogin).toContain("better-auth.session_token=");

      const lagiTanpaCurrent = await postPassword(
        postPasswordReq(sesiA.cookie, { newPassword: "password-lain-111" }),
      );
      expect(lagiTanpaCurrent.status).toBe(400);
      expect(await lagiTanpaCurrent.json()).toEqual({
        error: {
          kode: "VALIDASI",
          pesan: "Password saat ini wajib diisi.",
        },
      });

      const ubah = await postPassword(
        postPasswordReq(sesiA.cookie, {
          currentPassword: "password-google-789",
          newPassword: "password-lain-111",
        }),
      );
      expect(ubah.status).toBe(200);
    });

    it("menolak password baru terlalu pendek saat pengguna Google-only mengatur password", async () => {
      await jadikanGoogleSaja(sesiA.userId);

      const res = await postPassword(
        postPasswordReq(sesiA.cookie, { newPassword: "pendek" }),
      );
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({
        error: {
          kode: "PASSWORD_TOO_SHORT",
          pesan: "Password minimal 8 karakter.",
        },
      });

      const akunA = await h.db
        .select()
        .from(account)
        .where(eq(account.userId, sesiA.userId));
      expect(akunA.some((a) => a.providerId === "credential")).toBe(false);
      expect(akunA.some((a) => a.providerId === "google")).toBe(true);
    });
  });
});
