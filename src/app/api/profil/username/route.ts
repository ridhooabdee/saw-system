import { wajibSesi } from "@/lib/akses";
import { bacaJson, galat } from "@/lib/api";
import { getAuth } from "@/lib/auth";
import { kodeGalatAuth } from "@/lib/pesanAuth";
import { jsonDenganCookie, responsGalatAuth } from "@/lib/responsAuth";

export const runtime = "nodejs";

export async function PATCH(req: Request) {
  const sesi = await wajibSesi(req);
  if (!sesi.ok) return sesi.response;

  const body = await bacaJson(req);
  if (!body.ok) return body.response;

  const data =
    body.data !== null && typeof body.data === "object"
      ? (body.data as Record<string, unknown>)
      : null;
  const usernameMentah = data?.username;
  const username =
    typeof usernameMentah === "string" ? usernameMentah.trim() : "";
  if (!username) {
    return galat("VALIDASI", "Username wajib diisi.", 400);
  }

  try {
    const hasil = await getAuth().api.updateUser({
      headers: req.headers,
      body: { username, displayUsername: username },
      returnHeaders: true,
    });
    return jsonDenganCookie(
      {
        user: {
          username: username.toLowerCase(),
          displayUsername: username,
        },
      },
      hasil.headers,
    );
  } catch (error) {
    if (kodeGalatAuth(error)) return responsGalatAuth(error);
    console.error("PATCH /api/profil/username gagal:", error);
    return galat("SERVER", "Gagal memperbarui username.", 500);
  }
}
