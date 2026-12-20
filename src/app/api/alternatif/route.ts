import { getDb } from "@/db/client";
import { bacaState, tambahAlternatif } from "@/db/queries";
import { bacaJson, galat } from "@/lib/api";
import { skemaAlternatifBaru } from "@/lib/validasi";

export const runtime = "nodejs";

export async function GET() {
  try {
    const state = await bacaState(getDb());
    return Response.json({ alternatif: state.alternatif });
  } catch (error) {
    console.error("GET /api/alternatif gagal:", error);
    return galat("SERVER", "Gagal memuat alternatif.", 500);
  }
}

export async function POST(req: Request) {
  const body = await bacaJson(req);
  if (!body.ok) return body.response;

  const parsed = skemaAlternatifBaru.safeParse(body.data);
  if (!parsed.success) {
    return galat("VALIDASI", "Data tidak valid.", 400, parsed.error.issues);
  }

  try {
    const alternatif = await tambahAlternatif(parsed.data, getDb());
    return Response.json({ alternatif }, { status: 201 });
  } catch (error) {
    console.error("POST /api/alternatif gagal:", error);
    return galat("SERVER", "Gagal menambah alternatif.", 500);
  }
}
