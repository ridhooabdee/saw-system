import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { account } from "@/db/schema";
import { googleAktif } from "@/lib/auth";
import { ambilSesiServer } from "@/lib/sesiServer";
import { ProfilForm } from "./ProfilForm";

export const metadata: Metadata = {
  title: "Profil Akun • SPK Metode SAW",
};

export const dynamic = "force-dynamic";

export default async function ProfilPage() {
  const sesi = await ambilSesiServer();
  if (!sesi) redirect("/login");

  const daftarAkun = await getDb()
    .select({ providerId: account.providerId, password: account.password })
    .from(account)
    .where(eq(account.userId, sesi.user.id));

  const punyaPassword = daftarAkun.some(
    (akun) =>
      akun.providerId === "credential" &&
      typeof akun.password === "string" &&
      akun.password.length > 0,
  );
  const googleTertaut = daftarAkun.some((akun) => akun.providerId === "google");
  const username = sesi.user.username ?? sesi.user.name ?? sesi.user.email;

  return (
    <ProfilForm
      username={username}
      displayUsername={sesi.user.displayUsername ?? username}
      email={sesi.user.email}
      punyaPassword={punyaPassword}
      googleTertaut={googleTertaut}
      googleAktif={googleAktif()}
    />
  );
}
