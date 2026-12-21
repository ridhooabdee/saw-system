import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { DataProvider } from "@/components/app/DataProvider";
import { ToastProvider } from "@/components/app/Toast";
import { getDb } from "@/db/client";
import { bacaStateTerversi, daftarProyek, pastikanProyekAktif } from "@/db/queries";
import { ambilSesiServer } from "@/lib/sesiServer";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sesi = await ambilSesiServer();
  if (!sesi) redirect("/login");

  const db = getDb();
  const proyekAktif = await pastikanProyekAktif(sesi.user.id, db);
  const proyek = await daftarProyek(sesi.user.id, db);
  const { state, versi } = await bacaStateTerversi(proyekAktif.id, db);

  return (
    <ToastProvider>
      <DataProvider
        key={proyekAktif.id}
        projectId={proyekAktif.id}
        initialState={state}
        initialVersi={versi}
      >
        <AppShell
          username={sesi.user.username ?? sesi.user.name ?? sesi.user.email}
          proyek={proyek}
          proyekAktifId={proyekAktif.id}
        >
          {children}
        </AppShell>
      </DataProvider>
    </ToastProvider>
  );
}
