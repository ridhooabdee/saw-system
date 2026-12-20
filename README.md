# SPK Metode SAW

Aplikasi Sistem Pendukung Keputusan (SPK) dengan metode Simple Additive Weighting (SAW), dibangun dengan Next.js App Router, TypeScript, Tailwind CSS v4, Drizzle ORM, dan Turso (libSQL).

Aplikasi **mulai dalam keadaan kosong** — tidak ada data contoh, seed, atau mock di dalam kode aplikasi. Seluruh kriteria, bobot, alternatif, dan nilai diisi oleh pengguna.

## Fitur

- Autentikasi admin berbasis cookie sesi (HMAC-SHA256, `httpOnly`).
- Kelola kriteria & bobot (Benefit/Cost) dengan peringatan bila total bobot ≠ 100%.
- Matriks keputusan (X) dengan input nilai per alternatif × kriteria.
- Perhitungan real-time normalisasi (R), pembobotan (w × r), nilai preferensi (Vi), dan peringkat.
- Audit konsistensi data (bobot, jumlah alternatif, nilai Cost nol/kosong, nilai negatif, kode duplikat).
- Sinkronisasi otomatis ke server (debounce 600 ms) dengan indikator simpan.
- Riwayat perhitungan di server (50 snapshot terbaru).
- Tombol "Data Baru" untuk mengosongkan seluruh data dan riwayat.

## Prasyarat

- Node.js 20.9 atau lebih baru dan npm.
- Akun Turso serta Turso CLI (`turso`) untuk database produksi.
- Akun Vercel untuk deploy.

## Variabel Lingkungan

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | Ya | URL database Turso (`libsql://...`). Untuk dev lokal boleh `file:./local.db`. |
| `TURSO_AUTH_TOKEN` | Ya untuk Turso | Token akses database dari `turso db tokens create`. Tidak dipakai untuk `file:`. |
| `AUTH_SECRET` | Ya | String acak panjang untuk menandatangani cookie sesi. |
| `ADMIN_USERNAME` | Tidak | Default `admin` bila kosong. |
| `ADMIN_PASSWORD` | Ya | Password admin. Bila kosong, login ditolak (fail closed). |

Tidak ada kredensial yang ditulis di kode; semuanya berasal dari env.

## Menyiapkan Database Turso

```bash
turso auth login
turso db create spk-saw --location sin
turso db show spk-saw --url
turso db tokens create spk-saw
```

Buat `.env.local` di root proyek:

```dotenv
TURSO_DATABASE_URL=libsql://spk-saw-<organisasi>.turso.io
TURSO_AUTH_TOKEN=<token-dari-turso>
AUTH_SECRET=<string-acak-panjang>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<password-admin-anda>
```

Alternatif untuk pengembangan lokal tanpa Turso:

```dotenv
TURSO_DATABASE_URL=file:./local.db
AUTH_SECRET=rahasia-lokal-panjang
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin
```

## Migrasi & Menjalankan Lokal

```bash
npm install
npm run db:migrate
npm run dev
```

Buka `http://localhost:3000`. Form login menampilkan prefill `admin`/`admin` seperti desain, tetapi kredensial yang berlaku mengikuti `ADMIN_USERNAME` dan `ADMIN_PASSWORD` di env.

Skrip lain:

```bash
npm test            # unit & integration test (Vitest)
npm run typecheck   # TypeScript strict
npm run build       # build produksi
npm run db:generate # buat migrasi baru dari perubahan schema Drizzle
```

## Deploy ke Vercel

1. Push repositori ke GitHub/GitLab lalu impor proyek di Vercel.
2. Tambahkan variabel lingkungan `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `ADMIN_USERNAME`, dan `ADMIN_PASSWORD` di Project Settings → Environment Variables (minimal untuk Production).
3. Jalankan migrasi ke database produksi dari mesin lokal dengan env Turso produksi:
   ```bash
   npm run db:migrate
   ```
4. Deploy. `vercel.json` mengatur region fungsi ke `sin1` (Singapura).

## Catatan Risiko

- **Batas waktu Vercel Hobby (10 detik):** setiap request fungsi harus selesai dalam 10 detik. Validasi membatasi maksimal 100 kriteria dan 500 alternatif; di luar batas itu API mengembalikan 400.
- **Region:** `sin1` dipilih agar dekat dengan database Turso di region `sin`. Bila database berada di region lain, sesuaikan `vercel.json` dan lokasi Turso.
- **Password admin:** tidak ada default di kode untuk `ADMIN_PASSWORD`; wajib diisi lewat env. Belum ada fitur ganti password di UI.
- **Rate limit belum ada:** endpoint login dan API belum memiliki pembatasan laju. Gunakan password kuat dan pertimbangkan rate limit di lapisan platform/proxy.
- **Tanpa data contoh:** aplikasi mulai kosong; tidak ada seed atau data bawaan. Semua data harus diinput pengguna.
- **Riwayat perhitungan:** snapshot disimpan saat sinkronisasi state dan dipangkas otomatis menjadi 50 terbaru.
