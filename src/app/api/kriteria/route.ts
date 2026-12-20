import { getDb } from "@/db/client";
import { bacaState, tambahKriteria } from "@/db/queries";
import { bacaJson, galat } from "@/lib/api";
import { skemaKriteriaBaru } from "@/lib/validasi";

export const runtime = "nodejs";

export async function GET() {
  try {
    const state = await bacaState(getDb());
    return Response.json({ kriteria: state.kriteria });
  } catch (error) {
    console.error("GET /api/kriteria gagal:", error);
    return galat("SERVER", "Gagal memuat kriteria.", 500);
  }
}

export async function POST(req: Request) {
  const body = await bacaJson(req);
  if (!body.ok) return body.response;

  const parsed = skemaKriteriaBaru.safeParse(body.data);
  if (!parsed.success) {
    return galat("VALIDASI", "Data tidak valid.", 400, parsed.error.issues);
  }

  try {
    const kriteria = await tambahKriteria(parsed.data, getDb());
    return Response.json({ kriteria }, { status: 201 });
  } catch (error) {
    console.error("POST /api/kriteria gagal:", error);
    return galat("SERVER", "Gagal menambah kriteria.", 500);
  }
}
