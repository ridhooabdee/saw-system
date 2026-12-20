export const SESSION_COOKIE = "spk_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export const AUTH_SECRET_MIN_LENGTH = 32;
export const ADMIN_PASSWORD_MIN_LENGTH_PRODUKSI = 8;
const AUTH_SECRET_CONTOH = "ganti-dengan-string-acak-panjang";

export function ambilAuthSecret(): string | null {
  const secret = (process.env.AUTH_SECRET ?? "").trim();
  if (secret.length < AUTH_SECRET_MIN_LENGTH) return null;
  if (secret === AUTH_SECRET_CONTOH) return null;
  return secret;
}

export function passwordAdminValid(): boolean {
  const pass = process.env.ADMIN_PASSWORD ?? "";
  if (pass === "") return false;
  if (
    process.env.NODE_ENV === "production" &&
    pass.length < ADMIN_PASSWORD_MIN_LENGTH_PRODUKSI
  ) {
    return false;
  }
  return true;
}

function keBase64Url(bytes: Uint8Array): string {
  let biner = "";
  for (const b of bytes) biner += String.fromCharCode(b);
  return btoa(biner).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function dariBase64Url(teks: string): Uint8Array | null {
  try {
    const b64 = teks.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const biner = atob(padded);
    const bytes = new Uint8Array(biner.length);
    for (let i = 0; i < biner.length; i++) bytes[i] = biner.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

async function tanda(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return new Uint8Array(sig);
}

export async function buatToken(
  secret: string,
  username: string,
  exp: number,
): Promise<string> {
  const payload = keBase64Url(
    new TextEncoder().encode(JSON.stringify({ sub: username, exp })),
  );
  const sig = keBase64Url(await tanda(secret, payload));
  return `${payload}.${sig}`;
}

export async function verifikasiToken(
  secret: string,
  token: string,
): Promise<{ username: string; exp: number } | null> {
  if (!secret || !token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;

  const sigBytes = dariBase64Url(sig);
  const expected = await tanda(secret, payload);
  if (!sigBytes || sigBytes.length !== expected.length) return null;

  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= sigBytes[i] ^ expected[i];
  if (diff !== 0) return null;

  const payloadBytes = dariBase64Url(payload);
  if (!payloadBytes) return null;

  try {
    const data = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      sub?: unknown;
      exp?: unknown;
    };
    if (typeof data.sub !== "string" || typeof data.exp !== "number") return null;
    if (data.exp <= Math.floor(Date.now() / 1000)) return null;
    return { username: data.sub, exp: data.exp };
  } catch {
    return null;
  }
}

function samaAman(a: string, b: string): boolean {
  const panjang = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < panjang; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function cekKredensial(input: {
  username: string;
  password: string;
}): boolean {
  if (!passwordAdminValid()) return false;
  const envUser = (process.env.ADMIN_USERNAME ?? "").trim() || "admin";
  const envPass = process.env.ADMIN_PASSWORD ?? "";

  const userCocok = samaAman(input.username, envUser);
  const passCocok = samaAman(input.password, envPass);
  return userCocok && passCocok;
}
