import { getAuth } from "@/lib/auth";

export interface SesiUji {
  cookie: string;
  userId: string;
  username: string;
  email: string;
}

export function ambilCookieSesi(headers: Headers): string {
  const denganGetSetCookie = headers as Headers & {
    getSetCookie?: () => string[];
  };
  const daftar =
    typeof denganGetSetCookie.getSetCookie === "function"
      ? denganGetSetCookie.getSetCookie()
      : [headers.get("set-cookie") ?? ""];
  const sesi =
    daftar.find((nilai) => nilai.includes("better-auth.session_token=")) ??
    daftar[0] ??
    "";
  return sesi.split(";")[0]?.trim() ?? "";
}

export async function daftarPenggunaUji(input: {
  username: string;
  email: string;
  password?: string;
}): Promise<SesiUji> {
  const password = input.password ?? "password-uji-panjang";
  const hasil = await getAuth().api.signUpEmail({
    body: {
      name: input.username,
      email: input.email,
      password,
      username: input.username,
      displayUsername: input.username,
    },
    returnHeaders: true,
  });
  const cookie = ambilCookieSesi(hasil.headers);
  if (!cookie || !hasil.response?.user?.id) {
    throw new Error("Gagal mendaftarkan pengguna uji.");
  }
  return {
    cookie,
    userId: hasil.response.user.id,
    username: input.username,
    email: input.email,
  };
}

export async function masukDenganUsernameUji(
  username: string,
  password: string,
): Promise<SesiUji> {
  const hasil = await getAuth().api.signInUsername({
    body: { username, password },
    returnHeaders: true,
  });
  const cookie = ambilCookieSesi(hasil.headers);
  if (!cookie || !hasil.response?.user?.id) {
    throw new Error("Gagal masuk pengguna uji.");
  }
  return {
    cookie,
    userId: hasil.response.user.id,
    username: hasil.response.user.username ?? username,
    email: hasil.response.user.email,
  };
}
