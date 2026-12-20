import { NextResponse, type NextRequest } from "next/server";
import { ambilAuthSecret, SESSION_COOKIE, verifikasiToken } from "@/lib/auth";

const RUTE_PUBLIK = new Set(["/api/auth/login", "/api/auth/logout"]);

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (RUTE_PUBLIK.has(pathname)) return NextResponse.next();

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const secret = ambilAuthSecret();
  const sesi = token && secret ? await verifikasiToken(secret, token) : null;
  if (sesi) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      {
        error: {
          kode: "TIDAK_TERAUTENTIKASI",
          pesan: "Sesi tidak valid. Silakan masuk kembali.",
        },
      },
      { status: 401 },
    );
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/app/:path*", "/api/:path*"],
};
