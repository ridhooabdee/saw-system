import { cookies } from "next/headers";
import { SESSION_COOKIE, verifikasiToken } from "@/lib/auth";

export async function GET() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const secret = process.env.AUTH_SECRET ?? "";
  const sesi = token ? await verifikasiToken(secret, token) : null;

  if (!sesi) {
    return Response.json(
      { error: { kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." } },
      { status: 401 },
    );
  }

  return Response.json({ username: sesi.username });
}
