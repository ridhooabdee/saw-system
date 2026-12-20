import { NextResponse } from "next/server";
import {
  ambilAuthSecret,
  buatToken,
  cekKredensial,
  passwordAdminValid,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/auth";
import {
  catatGagalLogin,
  cekBatasLogin,
  resetBatasLogin,
} from "@/lib/batasLogin";

function galat(kode: string, pesan: string, status: number) {
  return Response.json({ error: { kode, pesan } }, { status });
}

function kunciIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const pertama = forwarded?.split(",")[0]?.trim();
  if (pertama) return pertama;
  return req.headers.get("x-real-ip")?.trim() || "lokal";
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return galat("FORMAT", "Body harus berupa JSON.", 400);
  }

  const data = (body ?? {}) as { username?: unknown; password?: unknown };
  const username = typeof data.username === "string" ? data.username.trim() : "";
  const password = typeof data.password === "string" ? data.password : "";

  if (!username || !password) {
    return galat("VALIDASI", "Username dan password wajib diisi.", 400);
  }

  const secret = ambilAuthSecret();
  if (!secret || !passwordAdminValid()) {
    return galat("KONFIGURASI", "Konfigurasi admin belum diatur.", 500);
  }

  const kunci = kunciIp(req);
  const batas = cekBatasLogin(kunci);
  if (!batas.boleh) {
    const res = galat(
      "TERLALU_BANYAK",
      "Terlalu banyak percobaan login. Coba lagi nanti.",
      429,
    );
    res.headers.set("Retry-After", String(batas.sisaDetik));
    return res;
  }

  if (!cekKredensial({ username, password })) {
    catatGagalLogin(kunci);
    return galat("KREDENSIAL_SALAH", "Username atau password salah.", 401);
  }

  resetBatasLogin(kunci);
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const token = await buatToken(secret, username, exp);

  const res = NextResponse.json({ username });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
