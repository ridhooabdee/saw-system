import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { DataProvider } from "@/components/app/DataProvider";
import { ToastProvider } from "@/components/app/Toast";
import { getDb } from "@/db/client";
import { bacaStateTerversi } from "@/db/queries";
import { ambilAuthSecret, SESSION_COOKIE, verifikasiToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const secret = ambilAuthSecret();
  const sesi =
    token && secret ? await verifikasiToken(secret, token) : null;
  if (!sesi) redirect("/login");

  const { state, versi } = await bacaStateTerversi(getDb());

  return (
    <ToastProvider>
      <DataProvider initialState={state} initialVersi={versi}>
        <AppShell username={sesi.username}>{children}</AppShell>
      </DataProvider>
    </ToastProvider>
  );
}
