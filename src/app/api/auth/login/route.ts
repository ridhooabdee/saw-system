import { NextResponse } from "next/server";
import {
  buatToken,
  cekKredensial,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/auth";

function galat(kode: string, pesan: string, status: number) {
  return Response.json({ error: { kode, pesan } }, { status });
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

  const secret = process.env.AUTH_SECRET ?? "";
  if (!secret || !(process.env.ADMIN_PASSWORD ?? "")) {
    return galat("KONFIGURASI", "Konfigurasi admin belum diatur.", 500);
  }

  if (!cekKredensial({ username, password })) {
    return galat("KREDENSIAL_SALAH", "Username atau password salah.", 401);
  }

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
