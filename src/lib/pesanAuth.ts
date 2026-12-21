const PESAN_GALAT: Record<string, string> = {
  INVALID_USERNAME_OR_PASSWORD: "Username atau password salah.",
  INVALID_EMAIL_OR_PASSWORD: "Username atau password salah.",
  INVALID_PASSWORD: "Password saat ini salah.",
  USER_ALREADY_EXISTS:
    "Email sudah terdaftar. Gunakan email lain atau masuk ke akun tersebut.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "Email sudah terdaftar. Gunakan email lain atau masuk ke akun tersebut.",
  USERNAME_IS_ALREADY_TAKEN:
    "Username sudah digunakan. Pilih username lain.",
  USERNAME_TOO_SHORT: "Username minimal 3 karakter.",
  USERNAME_TOO_LONG: "Username maksimal 30 karakter.",
  INVALID_USERNAME:
    "Username hanya boleh berisi huruf, angka, garis bawah, dan titik.",
  INVALID_DISPLAY_USERNAME: "Nama tampilan username tidak valid.",
  INVALID_EMAIL: "Format email tidak valid.",
  PASSWORD_TOO_SHORT: "Password minimal 8 karakter.",
  PASSWORD_TOO_LONG: "Password terlalu panjang.",
  PASSWORD_ALREADY_SET:
    "Password sudah diatur. Gunakan formulir ubah password.",
  CREDENTIAL_ACCOUNT_NOT_FOUND:
    "Akun ini belum memiliki password. Silakan atur password terlebih dahulu.",
  EMAIL_NOT_VERIFIED:
    "Email belum diverifikasi. Periksa kotak masuk email Anda.",
  SESSION_EXPIRED: "Sesi sudah berakhir. Silakan masuk kembali.",
  TOO_MANY_REQUESTS:
    "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.",
};

function objek(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function bacaKode(value: unknown, kedalaman = 0): string | null {
  if (kedalaman > 4) return null;
  const data = objek(value);
  if (!data) return null;

  for (const kunci of ["code", "error", "body", "cause"]) {
    const isi = data[kunci];
    if (typeof isi === "string" && kunci === "code") return isi;
    const kode = bacaKode(isi, kedalaman + 1);
    if (kode) return kode;
  }
  return null;
}

export function kodeGalatAuth(error: unknown): string | null {
  return bacaKode(error);
}

export function statusGalatAuth(error: unknown): number | null {
  const data = objek(error);
  if (!data) return null;
  if (typeof data.status === "number") return data.status;
  if (typeof data.statusCode === "number") return data.statusCode;
  return null;
}

export function pesanGalatAuth(error: unknown): string {
  const kode = kodeGalatAuth(error);
  if (kode && PESAN_GALAT[kode]) return PESAN_GALAT[kode];

  if (statusGalatAuth(error) === 429) {
    return PESAN_GALAT.TOO_MANY_REQUESTS;
  }

  return "Terjadi kesalahan. Silakan coba lagi.";
}

export function pesanGalatOAuth(
  kode: string | null | undefined,
  _detail?: string,
): string {
  switch (kode) {
    case "account_not_linked":
      return "Email ini sudah terdaftar dengan metode lain. Masuk dengan metode tersebut, lalu tautkan Google dari halaman profil.";
    case "access_denied":
      return "Akses Google dibatalkan.";
    case "email_not_found":
      return "Email dari akun Google tidak tersedia. Coba akun Google lain.";
    default:
      return "Gagal masuk dengan Google. Silakan coba lagi.";
  }
}
