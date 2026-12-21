import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { account } from "@/db/schema";
import { wajibSesi } from "@/lib/akses";
import { bacaJson, galat } from "@/lib/api";
import { getAuth } from "@/lib/auth";
import { kodeGalatAuth } from "@/lib/pesanAuth";
import { jsonDenganCookie, responsGalatAuth } from "@/lib/responsAuth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const sesi = await wajibSesi(req);
  if (!sesi.ok) return sesi.response;

  const body = await bacaJson(req);
  if (!body.ok) return body.response;

  const data =
    body.data !== null && typeof body.data === "object"
      ? (body.data as Record<string, unknown>)
      : null;
  const newPasswordMentah = data?.newPassword;
  const newPassword =
    typeof newPasswordMentah === "string" && newPasswordMentah.trim() !== ""
      ? newPasswordMentah
      : "";
  if (!newPassword) {
    return galat("VALIDASI", "Password baru wajib diisi.", 400);
  }

  try {
    const db = getDb();
    const [kredensial] = await db
      .select({ password: account.password })
      .from(account)
      .where(
        and(
          eq(account.userId, sesi.userId),
          eq(account.providerId, "credential"),
        ),
      )
      .limit(1);
    const punyaPassword =
      typeof kredensial?.password === "string" &&
      kredensial.password.length > 0;

    if (!punyaPassword) {
      await getAuth().api.setPassword({
        headers: req.headers,
        body: { newPassword },
      });
      return Response.json({ ok: true });
    }

    const currentPasswordMentah = data?.currentPassword;
    const currentPassword =
      typeof currentPasswordMentah === "string" &&
      currentPasswordMentah.trim() !== ""
        ? currentPasswordMentah
        : "";
    if (!currentPassword) {
      return galat("VALIDASI", "Password saat ini wajib diisi.", 400);
    }

    const hasil = await getAuth().api.changePassword({
      headers: req.headers,
      body: { newPassword, currentPassword, revokeOtherSessions: true },
      returnHeaders: true,
    });
    return jsonDenganCookie({ ok: true }, hasil.headers);
  } catch (error) {
    if (kodeGalatAuth(error)) return responsGalatAuth(error);
    console.error("POST /api/profil/password gagal:", error);
    return galat("SERVER", "Gagal memperbarui password.", 500);
  }
}
