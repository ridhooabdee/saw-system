import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { hashPassword } from "better-auth/crypto";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { eq, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { account, user } from "@/db/schema";
import * as schema from "@/db/schema";

export const ADMIN_PASSWORD_MIN_LENGTH_PRODUKSI = 8;
const POLA_USERNAME = /^[a-zA-Z0-9_.]+$/;

function env(nama: string): string {
  return (process.env[nama] ?? "").trim();
}

function rahasiaAuth(): string {
  return env("BETTER_AUTH_SECRET") || env("AUTH_SECRET");
}

function baseUrlAuth(): string {
  if (process.env.NODE_ENV === "production") {
    return env("BETTER_AUTH_URL") || `http://localhost:${env("PORT") || "3000"}`;
  }
  return `http://localhost:${env("PORT") || "3000"}`;
}

function rateLimitAktif(): boolean {
  const nilai = env("BETTER_AUTH_RATE_LIMIT");
  if (nilai === "0") return false;
  if (nilai === "1") return true;
  return process.env.NODE_ENV !== "test";
}

export function googleAktif(): boolean {
  return env("GOOGLE_CLIENT_ID") !== "" && env("GOOGLE_CLIENT_SECRET") !== "";
}

function kunciKonfigurasiAuth(): string {
  return JSON.stringify({
    url: process.env.TURSO_DATABASE_URL ?? "",
    secret: rahasiaAuth(),
    baseURL: baseUrlAuth(),
    googleClientId: env("GOOGLE_CLIENT_ID"),
    googleClientSecret: env("GOOGLE_CLIENT_SECRET"),
    rateLimit: rateLimitAktif(),
    nodeEnv: process.env.NODE_ENV ?? "",
  });
}

type Auth = ReturnType<typeof buatAuth>;

function buatAuth() {
  const google = googleAktif();
  return betterAuth({
    baseURL: baseUrlAuth(),
    secret: rahasiaAuth() || undefined,
    database: drizzleAdapter(getDb(), {
      provider: "sqlite",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
    },
    account: {
      accountLinking: {
        enabled: true,
        disableImplicitLinking: true,
      },
    },
    socialProviders: google
      ? {
          google: {
            clientId: env("GOOGLE_CLIENT_ID"),
            clientSecret: env("GOOGLE_CLIENT_SECRET"),
          },
        }
      : undefined,
    rateLimit: {
      enabled: rateLimitAktif(),
      storage: "database",
    },
    plugins: [username(), nextCookies()],
  });
}

let cacheAuth: { kunci: string; auth: Auth } | null = null;

export function getAuth(): Auth {
  const kunci = kunciKonfigurasiAuth();
  if (cacheAuth?.kunci === kunci) return cacheAuth.auth;

  const auth = buatAuth();
  cacheAuth = { kunci, auth };
  return auth;
}

/**
 * Membuat akun admin dari environment saat pertama kali dipakai.
 *
 * Dibuat langsung lewat database agar bootstrap tidak membuat sesi atau
 * mengirim cookie ke pengunjung yang kebetulan memicu request auth pertama.
 * Bila email/username sudah dipakai, akun yang ada tidak pernah ditimpa.
 */
export async function pastikanAdmin(): Promise<void> {
  const email = env("ADMIN_EMAIL").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  const usernameTampilan = env("ADMIN_USERNAME") || "admin";
  const usernameNormal = usernameTampilan.toLowerCase();

  if (!email || !password) return;
  if (
    process.env.NODE_ENV === "production" &&
    password.length < ADMIN_PASSWORD_MIN_LENGTH_PRODUKSI
  ) {
    return;
  }
  if (
    usernameNormal.length < 3 ||
    usernameNormal.length > 30 ||
    !POLA_USERNAME.test(usernameTampilan)
  ) {
    return;
  }

  const db = getDb();
  const [sudahAda] = await db
    .select({ id: user.id })
    .from(user)
    .where(or(eq(user.email, email), eq(user.username, usernameNormal)))
    .limit(1);
  if (sudahAda) return;

  const sekarang = new Date();
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(password);

  try {
    await db.transaction(async (tx) => {
      await tx.insert(user).values({
        id: userId,
        name: usernameTampilan,
        email,
        emailVerified: true,
        createdAt: sekarang,
        updatedAt: sekarang,
        username: usernameNormal,
        displayUsername: usernameTampilan,
      });
      await tx.insert(account).values({
        id: crypto.randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
        createdAt: sekarang,
        updatedAt: sekarang,
      });
    });
  } catch (error) {
    // Bisa terjadi bila dua request melakukan bootstrap bersamaan. Cek ulang
    // agar konflik duplikat tidak menjatuhkan endpoint auth.
    const [balapan] = await db
      .select({ id: user.id })
      .from(user)
      .where(or(eq(user.email, email), eq(user.username, usernameNormal)))
      .limit(1);
    if (!balapan) {
      console.error("Gagal membuat admin awal:", error);
    }
  }
}
