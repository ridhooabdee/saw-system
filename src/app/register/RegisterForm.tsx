"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { pesanGalatAuth } from "@/lib/pesanAuth";

interface RegisterFormProps {
  googleAktif?: boolean;
  errorAwal?: string | null;
}

export function RegisterForm({
  googleAktif = false,
  errorAwal = null,
}: RegisterFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [tampilPassword, setTampilPassword] = useState(false);
  const [tampilKonfirmasi, setTampilKonfirmasi] = useState(false);
  const [error, setError] = useState<string | null>(errorAwal);
  const [memproses, setMemproses] = useState(false);
  const [memprosesGoogle, setMemprosesGoogle] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (memproses || memprosesGoogle) return;

    const namaPengguna = username.trim();
    const emailBersih = email.trim();

    setError(null);

    if (password !== konfirmasi) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setMemproses(true);
    try {
      const hasil = await authClient.signUp.email({
        name: namaPengguna,
        email: emailBersih,
        password,
        username: namaPengguna,
        displayUsername: namaPengguna,
      });

      if (hasil?.error) {
        setError(pesanGalatAuth(hasil.error));
        return;
      }

      sessionStorage.setItem(
        "spk-toast",
        "Pendaftaran berhasil. Selamat datang di SPK SAW",
      );
      router.push("/app");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setMemproses(false);
    }
  }

  async function daftarGoogle() {
    if (memproses || memprosesGoogle) return;
    setError(null);
    setMemprosesGoogle(true);
    try {
      const hasil = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/app",
        errorCallbackURL: "/register",
        requestSignUp: true,
      });
      if (hasil?.error) {
        setError(pesanGalatAuth(hasil.error));
        setMemprosesGoogle(false);
      }
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
      setMemprosesGoogle(false);
    }
  }

  return (
    <main className="min-h-screen bg-surface hero-grid flex items-center justify-center p-4 relative overflow-hidden view-fade">
      <div className="absolute top-0 left-0 w-[560px] h-[460px] ambient-indigo-glow pointer-events-none"></div>
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-primary/20 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md relative z-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-body-sm font-medium text-on-surface-variant hover:text-white mb-5 transition-colors"
        >
          <i className="fa-solid fa-arrow-left"></i>
          <span>Kembali ke Landing Page</span>
        </Link>

        <div className="card-obsidian rounded-2xl p-7 sm:p-8 shadow-2xl">
          <div className="text-center mb-7">
            <div className="w-12 h-12 rounded-lg btn-indigo flex items-center justify-center mx-auto mb-3">
              <i className="fa-solid fa-user-plus text-white text-xl"></i>
            </div>
            <h2 className="font-display font-bold text-headline-lg text-white">
              Buat Akun
            </h2>
            <p className="text-body-sm text-on-surface-variant mt-1">
              Daftar untuk mulai mengelola perhitungan SPK Metode SAW
            </p>
          </div>

          {error && (
            <div
              id="registerError"
              role="alert"
              aria-live="polite"
              className="mb-4 rounded-lg bg-error/15 border border-error/40 px-3.5 py-2.5 text-body-sm text-rose-300 flex items-center gap-2"
            >
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="registerUsername"
                className="block text-body-sm font-semibold text-on-surface mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <i className="fa-regular fa-user absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                <input
                  id="registerUsername"
                  name="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: budi_s"
                  required
                  minLength={3}
                  maxLength={30}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "registerError" : "registerUsernameHelp"}
                  className="w-full bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 rounded-md pl-10 pr-4 py-3 text-body-md text-white placeholder-on-surface-variant outline-none transition-all"
                />
              </div>
              <p
                id="registerUsernameHelp"
                className="text-body-sm text-on-surface-variant mt-1.5"
              >
                3–30 karakter: huruf, angka, garis bawah, atau titik.
              </p>
            </div>

            <div>
              <label
                htmlFor="registerEmail"
                className="block text-body-sm font-semibold text-on-surface mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <i className="fa-regular fa-envelope absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                <input
                  id="registerEmail"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  required
                  autoComplete="email"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "registerError" : undefined}
                  className="w-full bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 rounded-md pl-10 pr-4 py-3 text-body-md text-white placeholder-on-surface-variant outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="registerPassword"
                className="block text-body-sm font-semibold text-on-surface mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <i className="fa-solid fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                <input
                  id="registerPassword"
                  name="password"
                  type={tampilPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Buat password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={
                    error ? "registerError" : "registerPasswordHelp"
                  }
                  className="w-full bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 rounded-md pl-10 pr-12 py-3 text-body-md text-white placeholder-on-surface-variant outline-none transition-all"
                />
                <button
                  type="button"
                  aria-label="Tampilkan password"
                  aria-pressed={tampilPassword}
                  onClick={() => setTampilPassword((nilai) => !nilai)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors"
                >
                  <i
                    className={`fa-regular ${tampilPassword ? "fa-eye-slash" : "fa-eye"}`}
                  ></i>
                </button>
              </div>
              <p
                id="registerPasswordHelp"
                className="text-body-sm text-on-surface-variant mt-1.5"
              >
                Minimal 8 karakter.
              </p>
            </div>

            <div>
              <label
                htmlFor="registerConfirmPassword"
                className="block text-body-sm font-semibold text-on-surface mb-1.5"
              >
                Konfirmasi Password
              </label>
              <div className="relative">
                <i className="fa-solid fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                <input
                  id="registerConfirmPassword"
                  name="confirmPassword"
                  type={tampilKonfirmasi ? "text" : "password"}
                  value={konfirmasi}
                  onChange={(e) => setKonfirmasi(e.target.value)}
                  placeholder="Ulangi password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "registerError" : undefined}
                  className="w-full bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 rounded-md pl-10 pr-12 py-3 text-body-md text-white placeholder-on-surface-variant outline-none transition-all"
                />
                <button
                  type="button"
                  aria-label="Tampilkan konfirmasi password"
                  aria-pressed={tampilKonfirmasi}
                  onClick={() => setTampilKonfirmasi((nilai) => !nilai)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors"
                >
                  <i
                    className={`fa-regular ${tampilKonfirmasi ? "fa-eye-slash" : "fa-eye"}`}
                  ></i>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={memproses || memprosesGoogle}
              aria-busy={memproses}
              className="w-full py-3 rounded-full btn-indigo text-on-primary font-semibold text-label-lg mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {memproses ? "Memproses..." : "Daftar"}
            </button>
          </form>

          {googleAktif && (
            <>
              <div className="flex items-center gap-3 my-5">
                <span className="h-px flex-1 bg-outline"></span>
                <span className="text-body-sm text-on-surface-variant">
                  atau
                </span>
                <span className="h-px flex-1 bg-outline"></span>
              </div>
              <button
                type="button"
                onClick={daftarGoogle}
                disabled={memproses || memprosesGoogle}
                aria-busy={memprosesGoogle}
                className="w-full py-3 rounded-full border border-outline bg-surface-container-high text-white font-semibold text-label-lg hover:border-primary-soft transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <i className="fa-brands fa-google"></i>
                <span>
                  {memprosesGoogle ? "Mengalihkan..." : "Daftar dengan Google"}
                </span>
              </button>
            </>
          )}

          <p className="text-center text-body-sm text-on-surface-variant mt-6">
            Sudah punya akun?{" "}
            <Link
              href="/login"
              className="text-primary-soft hover:text-white font-semibold transition-colors"
            >
              Masuk
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
