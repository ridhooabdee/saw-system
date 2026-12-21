import { describe, expect, it } from "vitest";
import {
  kodeGalatAuth,
  pesanGalatAuth,
  pesanGalatOAuth,
} from "@/lib/pesanAuth";

describe("pesanAuth", () => {
  it("memetakan kode kredensial salah ke pesan Indonesia", () => {
    expect(
      pesanGalatAuth({ code: "INVALID_USERNAME_OR_PASSWORD" }),
    ).toBe("Username atau password salah.");
    expect(pesanGalatAuth({ code: "INVALID_EMAIL_OR_PASSWORD" })).toBe(
      "Username atau password salah.",
    );
    expect(pesanGalatAuth({ code: "INVALID_PASSWORD" })).toBe(
      "Password saat ini salah.",
    );
  });

  it("memetakan kode pendaftaran dan validasi username", () => {
    expect(
      pesanGalatAuth({ code: "USER_ALREADY_EXISTS" }),
    ).toContain("Email sudah terdaftar");
    expect(
      pesanGalatAuth({ code: "USERNAME_IS_ALREADY_TAKEN" }),
    ).toContain("Username sudah digunakan");
    expect(pesanGalatAuth({ code: "USERNAME_TOO_SHORT" })).toBe(
      "Username minimal 3 karakter.",
    );
    expect(pesanGalatAuth({ code: "USERNAME_TOO_LONG" })).toBe(
      "Username maksimal 30 karakter.",
    );
    expect(pesanGalatAuth({ code: "INVALID_USERNAME" })).toContain(
      "huruf, angka, garis bawah, dan titik",
    );
    expect(pesanGalatAuth({ code: "INVALID_EMAIL" })).toBe(
      "Format email tidak valid.",
    );
    expect(pesanGalatAuth({ code: "PASSWORD_TOO_SHORT" })).toBe(
      "Password minimal 8 karakter.",
    );
  });

  it("memetakan rate limit dan error penautan Google", () => {
    expect(pesanGalatAuth({ code: "TOO_MANY_REQUESTS" })).toContain(
      "Terlalu banyak percobaan",
    );
    expect(pesanGalatAuth({ status: 429 })).toContain(
      "Terlalu banyak percobaan",
    );
    expect(pesanGalatAuth({ code: "PASSWORD_ALREADY_SET" })).toContain(
      "Password sudah diatur",
    );
    expect(pesanGalatAuth({ code: "CREDENTIAL_ACCOUNT_NOT_FOUND" })).toContain(
      "atur password",
    );
    expect(pesanGalatOAuth("account_not_linked")).toContain(
      "halaman profil",
    );
    expect(pesanGalatOAuth("access_denied")).toContain("dibatalkan");
    expect(pesanGalatOAuth("error_lain", "detail teknis")).not.toContain(
      "detail teknis",
    );
  });

  it("mengambil kode dari error bersarang dan APIError", () => {
    expect(kodeGalatAuth({ error: { code: "INVALID_EMAIL" } })).toBe(
      "INVALID_EMAIL",
    );
    expect(kodeGalatAuth({ body: { code: "USERNAME_IS_ALREADY_TAKEN" } })).toBe(
      "USERNAME_IS_ALREADY_TAKEN",
    );
    expect(kodeGalatAuth(null)).toBeNull();
    expect(pesanGalatAuth(null)).toContain("Terjadi kesalahan");
  });
});
