"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { pesanGalatAuth } from "@/lib/pesanAuth";
import { useToast } from "@/components/app/Toast";

interface ProfilFormProps {
  username: string;
  displayUsername: string;
  email: string;
  punyaPassword: boolean;
  googleTertaut: boolean;
  googleAktif: boolean;
}

const KELAS_INPUT =
  "w-full bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 rounded-md text-body-md text-white placeholder-on-surface-variant outline-none transition-all";

async function bacaPesanError(res: Response, fallback: string): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object") {
      const error = (data as { error?: { pesan?: unknown } }).error;
      if (typeof error?.pesan === "string" && error.pesan.trim() !== "") {
        return error.pesan;
      }
    }
  } catch {
    // Gunakan pesan cadangan bila body respons bukan JSON.
  }
  return fallback;
}

export function ProfilForm({
  username,
  displayUsername,
  email,
  punyaPassword,
  googleTertaut,
  googleAktif,
}: ProfilFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [usernameTampil, setUsernameTampil] = useState(username);
  const [displayTampil, setDisplayTampil] = useState(
    displayUsername || username,
  );
  const [inputUsername, setInputUsername] = useState(
    displayUsername || username,
  );
  const [adaPassword, setAdaPassword] = useState(punyaPassword);

  const [passwordSaatIni, setPasswordSaatIni] = useState("");
  const [passwordBaru, setPasswordBaru] = useState("");
  const [konfirmasiPassword, setKonfirmasiPassword] = useState("");
  const [tampilSaatIni, setTampilSaatIni] = useState(false);
  const [tampilBaru, setTampilBaru] = useState(false);
  const [tampilKonfirmasi, setTampilKonfirmasi] = useState(false);

  const [galatUsername, setGalatUsername] = useState<string | null>(null);
  const [galatPassword, setGalatPassword] = useState<string | null>(null);
  const [galatGoogle, setGalatGoogle] = useState<string | null>(null);
  const [sibukUsername, setSibukUsername] = useState(false);
  const [sibukPassword, setSibukPassword] = useState(false);
  const [sibukGoogle, setSibukGoogle] = useState(false);

  async function handleUsernameSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sibukUsername) return;

    const bersih = inputUsername.trim();
    setGalatUsername(null);
    if (!bersih) {
      setGalatUsername("Username wajib diisi.");
      return;
    }

    setSibukUsername(true);
    try {
      const res = await fetch("/api/profil/username", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: bersih }),
      });
      if (!res.ok) {
        setGalatUsername(
          await bacaPesanError(res, "Gagal memperbarui username."),
        );
        return;
      }

      const data: unknown = await res.json();
      const user = (data as { user?: Record<string, unknown> })?.user;
      if (typeof user?.username === "string") {
        setUsernameTampil(user.username);
      }
      const displayBaru =
        typeof user?.displayUsername === "string"
          ? user.displayUsername
          : bersih;
      setDisplayTampil(displayBaru);
      setInputUsername(displayBaru);
      showToast("Username berhasil diperbarui");
      router.refresh();
    } catch {
      setGalatUsername(
        "Tidak dapat terhubung ke server. Periksa koneksi Anda.",
      );
    } finally {
      setSibukUsername(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sibukPassword) return;

    setGalatPassword(null);
    if (adaPassword && passwordSaatIni.trim() === "") {
      setGalatPassword("Password saat ini wajib diisi.");
      return;
    }
    if (passwordBaru.trim() === "") {
      setGalatPassword("Password baru wajib diisi.");
      return;
    }
    if (passwordBaru !== konfirmasiPassword) {
      setGalatPassword("Konfirmasi password tidak cocok.");
      return;
    }

    setSibukPassword(true);
    try {
      const body = adaPassword
        ? { currentPassword: passwordSaatIni, newPassword: passwordBaru }
        : { newPassword: passwordBaru };
      const res = await fetch("/api/profil/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setGalatPassword(
          await bacaPesanError(res, "Gagal memperbarui password."),
        );
        return;
      }

      const sedangMengatur = !adaPassword;
      if (sedangMengatur) setAdaPassword(true);
      setPasswordSaatIni("");
      setPasswordBaru("");
      setKonfirmasiPassword("");
      setTampilSaatIni(false);
      setTampilBaru(false);
      setTampilKonfirmasi(false);
      showToast(
        sedangMengatur
          ? "Password berhasil diatur. Sekarang Anda dapat masuk dengan password."
          : "Password berhasil diperbarui. Sesi lain telah dikeluarkan.",
      );
      router.refresh();
    } catch {
      setGalatPassword(
        "Tidak dapat terhubung ke server. Periksa koneksi Anda.",
      );
    } finally {
      setSibukPassword(false);
    }
  }

  async function handleTautkanGoogle() {
    if (sibukGoogle) return;
    setGalatGoogle(null);
    setSibukGoogle(true);
    try {
      const hasil = await authClient.linkSocial({
        provider: "google",
        callbackURL: "/app/profil",
      });
      if (hasil?.error) {
        setGalatGoogle(pesanGalatAuth(hasil.error));
      }
    } catch {
      setGalatGoogle(
        "Tidak dapat terhubung ke server. Periksa koneksi Anda.",
      );
    } finally {
      setSibukGoogle(false);
    }
  }

  const statusGoogle = googleTertaut
    ? "Google tertaut"
    : googleAktif
      ? "Google belum tertaut"
      : "Google tidak tersedia";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <section className="card-obsidian rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <p className="text-label-sm uppercase tracking-widest text-primary-soft">
              Profil Akun
            </p>
            <h2 className="font-display font-bold text-headline-md text-white mt-1">
              Informasi Akun
            </h2>
            <p className="text-body-sm text-on-surface-variant mt-1">
              Identitas dan metode masuk yang terhubung dengan akun Anda.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl btn-indigo flex items-center justify-center shrink-0">
            <i className="fa-solid fa-id-card text-white text-lg"></i>
          </div>
        </div>

        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-outline bg-surface-container-low px-4 py-3">
            <dt className="text-label-sm uppercase tracking-wider text-on-surface-variant">
              Username
            </dt>
            <dd className="mt-1 text-body-md font-semibold text-white break-words">
              {displayTampil}
            </dd>
            <dd className="text-body-sm text-on-surface-variant break-words">
              @{usernameTampil}
            </dd>
          </div>
          <div className="rounded-lg border border-outline bg-surface-container-low px-4 py-3">
            <dt className="text-label-sm uppercase tracking-wider text-on-surface-variant">
              Email
            </dt>
            <dd className="mt-1 text-body-md font-semibold text-white break-words">
              {email}
            </dd>
          </div>
        </dl>

        <div className="mt-6 pt-5 border-t border-outline">
          <h3 className="text-body-sm font-semibold text-white">
            Metode Masuk
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface-container-high px-3 py-1.5 text-body-sm font-semibold text-on-surface">
              <i
                className={`fa-solid fa-key text-xs ${
                  adaPassword ? "text-primary-soft" : "text-on-surface-variant"
                }`}
              ></i>
              <span>
                Password {adaPassword ? "aktif" : "belum diatur"}
              </span>
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface-container-high px-3 py-1.5 text-body-sm font-semibold text-on-surface">
              <i className="fa-brands fa-google text-xs text-primary-soft"></i>
              <span>{statusGoogle}</span>
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-obsidian rounded-2xl p-6 sm:p-7">
          <h2 className="font-display font-bold text-title-md text-white">
            Ubah Username
          </h2>
          <p className="text-body-sm text-on-surface-variant mt-1 mb-5">
            Username dipakai untuk masuk dan harus unik tanpa memandang huruf
            besar-kecil.
          </p>

          {galatUsername && (
            <div
              role="alert"
              aria-live="polite"
              className="mb-4 rounded-lg bg-error/15 border border-error/40 px-3.5 py-2.5 text-body-sm text-rose-300 flex items-center gap-2"
            >
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{galatUsername}</span>
            </div>
          )}

          <form
            id="formUsername"
            onSubmit={handleUsernameSubmit}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="profilUsername"
                className="block text-body-sm font-semibold text-on-surface mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <i className="fa-regular fa-user absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                <input
                  id="profilUsername"
                  name="username"
                  type="text"
                  value={inputUsername}
                  onChange={(e) => setInputUsername(e.target.value)}
                  required
                  minLength={3}
                  maxLength={30}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className={`${KELAS_INPUT} pl-10 pr-4 py-2.5`}
                />
              </div>
              <p className="text-body-sm text-on-surface-variant mt-1.5">
                3–30 karakter: huruf, angka, garis bawah, atau titik.
              </p>
            </div>
            <button
              type="submit"
              disabled={sibukUsername}
              className="w-full py-2.5 rounded-full btn-indigo text-on-primary font-semibold text-label-lg disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {sibukUsername ? "Menyimpan..." : "Simpan Username"}
            </button>
          </form>
        </section>

        <section className="card-obsidian rounded-2xl p-6 sm:p-7">
          <h2 className="font-display font-bold text-title-md text-white">
            {adaPassword ? "Ubah Password" : "Atur Password"}
          </h2>
          <p className="text-body-sm text-on-surface-variant mt-1 mb-5">
            {adaPassword
              ? "Verifikasi password saat ini. Setelah diubah, sesi lain milik akun ini akan dikeluarkan."
              : "Akun ini belum memiliki password. Atur password agar dapat masuk dengan username atau email."}
          </p>

          {galatPassword && (
            <div
              role="alert"
              aria-live="polite"
              className="mb-4 rounded-lg bg-error/15 border border-error/40 px-3.5 py-2.5 text-body-sm text-rose-300 flex items-center gap-2"
            >
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{galatPassword}</span>
            </div>
          )}

          <form
            id="formPassword"
            onSubmit={handlePasswordSubmit}
            className="space-y-4"
          >
            {adaPassword && (
              <div>
                <label
                  htmlFor="passwordSaatIni"
                  className="block text-body-sm font-semibold text-on-surface mb-1.5"
                >
                  Password Saat Ini
                </label>
                <div className="relative">
                  <i className="fa-solid fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                  <input
                    id="passwordSaatIni"
                    name="currentPassword"
                    type={tampilSaatIni ? "text" : "password"}
                    value={passwordSaatIni}
                    onChange={(e) => setPasswordSaatIni(e.target.value)}
                    required
                    autoComplete="current-password"
                    className={`${KELAS_INPUT} pl-10 pr-12 py-2.5`}
                  />
                  <button
                    type="button"
                    aria-label="Tampilkan password saat ini"
                    aria-pressed={tampilSaatIni}
                    onClick={() => setTampilSaatIni((nilai) => !nilai)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors"
                  >
                    <i
                      className={`fa-regular ${
                        tampilSaatIni ? "fa-eye-slash" : "fa-eye"
                      }`}
                    ></i>
                  </button>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="passwordBaru"
                className="block text-body-sm font-semibold text-on-surface mb-1.5"
              >
                Password Baru
              </label>
              <div className="relative">
                <i className="fa-solid fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                <input
                  id="passwordBaru"
                  name="newPassword"
                  type={tampilBaru ? "text" : "password"}
                  value={passwordBaru}
                  onChange={(e) => setPasswordBaru(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className={`${KELAS_INPUT} pl-10 pr-12 py-2.5`}
                />
                <button
                  type="button"
                  aria-label="Tampilkan password baru"
                  aria-pressed={tampilBaru}
                  onClick={() => setTampilBaru((nilai) => !nilai)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors"
                >
                  <i
                    className={`fa-regular ${
                      tampilBaru ? "fa-eye-slash" : "fa-eye"
                    }`}
                  ></i>
                </button>
              </div>
              <p className="text-body-sm text-on-surface-variant mt-1.5">
                Minimal 8 karakter.
              </p>
            </div>

            <div>
              <label
                htmlFor="konfirmasiPasswordBaru"
                className="block text-body-sm font-semibold text-on-surface mb-1.5"
              >
                Konfirmasi Password Baru
              </label>
              <div className="relative">
                <i className="fa-solid fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                <input
                  id="konfirmasiPasswordBaru"
                  name="confirmPassword"
                  type={tampilKonfirmasi ? "text" : "password"}
                  value={konfirmasiPassword}
                  onChange={(e) => setKonfirmasiPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className={`${KELAS_INPUT} pl-10 pr-12 py-2.5`}
                />
                <button
                  type="button"
                  aria-label="Tampilkan konfirmasi password baru"
                  aria-pressed={tampilKonfirmasi}
                  onClick={() => setTampilKonfirmasi((nilai) => !nilai)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors"
                >
                  <i
                    className={`fa-regular ${
                      tampilKonfirmasi ? "fa-eye-slash" : "fa-eye"
                    }`}
                  ></i>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={sibukPassword}
              className="w-full py-2.5 rounded-full btn-indigo text-on-primary font-semibold text-label-lg disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {sibukPassword
                ? "Memproses..."
                : adaPassword
                  ? "Ubah Password"
                  : "Atur Password"}
            </button>
          </form>
        </section>
      </div>

      <section className="card-obsidian rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-title-md text-white">
              Koneksi Google
            </h2>
            <p className="text-body-sm text-on-surface-variant mt-1">
              {googleTertaut
                ? "Akun Google sudah tertaut. Anda dapat masuk menggunakan Google kapan saja."
                : googleAktif
                  ? "Tautkan akun Google dari halaman ini untuk masuk dengan Google tanpa membuat akun baru."
                  : "Masuk dengan Google tidak tersedia pada konfigurasi server ini."}
            </p>
            {galatGoogle && (
              <div
                role="alert"
                aria-live="polite"
                className="mt-3 rounded-lg bg-error/15 border border-error/40 px-3.5 py-2.5 text-body-sm text-rose-300 flex items-center gap-2"
              >
                <i className="fa-solid fa-circle-exclamation"></i>
                <span>{galatGoogle}</span>
              </div>
            )}
          </div>

          {googleAktif && !googleTertaut && (
            <button
              type="button"
              onClick={handleTautkanGoogle}
              disabled={sibukGoogle}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-outline bg-surface-container-high text-white font-semibold text-body-sm hover:border-primary-soft transition-colors disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <i className="fa-brands fa-google"></i>
              <span>
                {sibukGoogle ? "Mengalihkan..." : "Tautkan Akun Google"}
              </span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
