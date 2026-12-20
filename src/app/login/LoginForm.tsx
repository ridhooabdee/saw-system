"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const PESAN_KREDENSIAL_SALAH = "Username atau password salah.";
const TAMPILKAN_DEMO = process.env.NODE_ENV !== "production";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState(TAMPILKAN_DEMO ? "admin" : "");
  const [password, setPassword] = useState(TAMPILKAN_DEMO ? "admin" : "");
  const [error, setError] = useState<string | null>(null);
  const [memproses, setMemproses] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (memproses) return;
    setError(null);
    setMemproses(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (res.ok) {
        sessionStorage.setItem(
          "spk-toast",
          "Berhasil masuk ke Dashboard SPK SAW",
        );
        router.push("/app");
        return;
      }

      if (res.status === 401) {
        setError(PESAN_KREDENSIAL_SALAH);
      } else {
        let pesan = "Terjadi kesalahan. Silakan coba lagi.";
        try {
          const body = (await res.json()) as {
            error?: { pesan?: unknown };
          };
          if (typeof body?.error?.pesan === "string" && body.error.pesan) {
            pesan = body.error.pesan;
          }
        } catch {
          // Abaikan bila respons bukan JSON.
        }
        setError(pesan);
      }
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setMemproses(false);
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
              <i className="fa-solid fa-shield-halved text-white text-xl"></i>
            </div>
            <h2 className="font-display font-bold text-headline-lg text-white">
              Selamat Datang
            </h2>
            <p className="text-body-sm text-on-surface-variant mt-1">
              Masuk untuk mengelola perhitungan SPK Metode SAW
            </p>
          </div>

          {TAMPILKAN_DEMO && (
            <div className="mb-5 rounded-lg bg-primary/15 border border-primary-soft/30 p-3.5 flex items-start gap-2.5 text-body-sm text-on-primary-container">
              <i className="fa-solid fa-circle-info text-primary-soft mt-0.5"></i>
              <div>
                <p className="font-semibold text-white">Akun Demo:</p>
                <p className="text-on-surface-variant mt-0.5">
                  Username:{" "}
                  <code className="bg-surface-container-high px-1.5 py-0.5 rounded text-white font-mono">
                    admin
                  </code>
                  &nbsp;•&nbsp; Password:{" "}
                  <code className="bg-surface-container-high px-1.5 py-0.5 rounded text-white font-mono">
                    admin
                  </code>
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              id="loginError"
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
                htmlFor="loginUsername"
                className="block text-body-sm font-semibold text-on-surface mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <i className="fa-regular fa-user absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                <input
                  id="loginUsername"
                  name="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "loginError" : undefined}
                  className="w-full bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 rounded-md pl-10 pr-4 py-3 text-body-md text-white placeholder-on-surface-variant outline-none transition-all"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="loginPassword"
                className="block text-body-sm font-semibold text-on-surface mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <i className="fa-solid fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm"></i>
                <input
                  id="loginPassword"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  required
                  autoComplete="current-password"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "loginError" : undefined}
                  className="w-full bg-surface-container-high border border-outline focus:border-primary-soft focus:ring-2 focus:ring-primary/30 rounded-md pl-10 pr-4 py-3 text-body-md text-white placeholder-on-surface-variant outline-none transition-all"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={memproses}
              aria-busy={memproses}
              className="w-full py-3 rounded-full btn-indigo text-on-primary font-semibold text-label-lg mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Masuk ke Dashboard
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
