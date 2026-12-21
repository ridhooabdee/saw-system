export const HEADER_VERSI_STATE = "x-state-version";
export const HEADER_PROYEK = "x-project-id";

export function bacaVersiDariHeader(
  req: Request,
): { valid: true; versi: number | undefined } | { valid: false } {
  const mentah = req.headers.get(HEADER_VERSI_STATE);
  if (mentah === null || mentah.trim() === "") {
    return { valid: true, versi: undefined };
  }
  const teks = mentah.trim();
  if (!/^\d+$/.test(teks)) return { valid: false };
  const versi = Number(teks);
  if (!Number.isSafeInteger(versi)) return { valid: false };
  return { valid: true, versi };
}
