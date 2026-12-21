import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { googleAktif } from "@/lib/auth";
import { pesanGalatOAuth } from "@/lib/pesanAuth";
import { ambilSesiServer } from "@/lib/sesiServer";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = {
  title: "Daftar • SPK Metode SAW",
};

type ParameterHalaman = Record<string, string | string[] | undefined>;

function satuNilai(
  params: ParameterHalaman,
  kunci: string,
): string | undefined {
  const nilai = params[kunci];
  return Array.isArray(nilai) ? nilai[0] : nilai;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<ParameterHalaman>;
}) {
  const sesi = await ambilSesiServer();
  if (sesi) redirect("/app");

  const params = await searchParams;
  const kodeError = satuNilai(params, "error");

  return (
    <RegisterForm
      googleAktif={googleAktif()}
      errorAwal={kodeError ? pesanGalatOAuth(kodeError) : null}
    />
  );
}
