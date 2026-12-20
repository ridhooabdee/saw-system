export function galat(
  kode: string,
  pesan: string,
  status: number,
  detail?: unknown,
) {
  const error = detail === undefined ? { kode, pesan } : { kode, pesan, detail };
  return Response.json({ error }, { status });
}

export async function bacaJson(
  req: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  try {
    return { ok: true, data: await req.json() };
  } catch {
    return { ok: false, response: galat("FORMAT", "Body harus berupa JSON.", 400) };
  }
}
