# SPK Metode SAW

Aplikasi Sistem Pendukung Keputusan (SPK) dengan metode Simple Additive Weighting (SAW), dibangun dengan Next.js App Router, TypeScript, Tailwind CSS v4, Drizzle ORM, dan Turso (libSQL).

Aplikasi **mulai dalam keadaan kosong** — tidak ada data contoh, seed, atau mock di dalam kode aplikasi. Seluruh kriteria, bobot, alternatif, dan nilai diisi oleh pengguna.

## Fitur

- Autentikasi admin berbasis cookie sesi (HMAC-SHA256, `httpOnly`, `SameSite=Lax`) dengan validasi konfigurasi dan rate limit login best-effort.
- Kelola kriteria & bobot (Benefit/Cost) dengan peringatan bila total bobot ≠ 100%.
- Matriks keputusan (X) dengan input nilai per alternatif × kriteria.
- Perhitungan real-time normalisasi (R), pembobotan (w × r), nilai preferensi (Vi), dan peringkat.
- Audit konsistensi data (bobot, jumlah alternatif, nilai Cost nol/kosong, nilai negatif, kode duplikat).
- Sinkronisasi otomatis ke server (debounce 600 ms) dengan antrean terserialisasi, versi state untuk mencegah tabrakan antar-tab, dan indikator simpan.
- Perubahan tertunda di-flush saat tab disembunyikan/ditutup dan sebelum logout.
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
| `AUTH_SECRET` | Ya | String acak minimal 32 karakter untuk menandatangani cookie sesi. Nilai kosong, terlalu pendek, atau placeholder contoh (`ganti-dengan-string-acak-panjang`) ditolak. |
| `ADMIN_USERNAME` | Tidak | Default `admin` bila kosong. |
| `ADMIN_PASSWORD` | Ya | Password admin. Di production wajib minimal 8 karakter; nilai kosong/pendek membuat login ditolak dengan 500 (fail closed). Saat development, password pendek seperti `admin` masih diizinkan untuk demo. |

Kredensial admin tidak pernah ditulis di kode server; semuanya berasal dari env. Form login hanya menampilkan prefill dan kotak "Akun Demo" `admin`/`admin` di luar production (`NODE_ENV !== "production"`); di production keduanya disembunyikan dan pesan gagal login bersifat generik. Buat `AUTH_SECRET` dengan `openssl rand -base64 32` atau `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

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
AUTH_SECRET=<string-acak-minimal-32-karakter>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<password-admin-anda-minimal-8-karakter>
```

Alternatif untuk pengembangan lokal tanpa Turso:

```dotenv
TURSO_DATABASE_URL=file:./local.db
AUTH_SECRET=rahasia-lokal-panjang-minimal-32-karakter
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin
```

Contoh `ADMIN_PASSWORD=admin` hanya untuk development; di production password tersebut ditolak. Anda juga dapat menyalin `.env.example` ke `.env.local` lalu mengisi nilainya.

## Migrasi & Menjalankan Lokal

```bash
npm install
npm run db:migrate
npm run dev
```

Buka `http://localhost:3000`. Di luar production (`npm run dev`), form login menampilkan prefill dan kotak "Akun Demo" `admin`/`admin` seperti desain, tetapi kredensial yang berlaku tetap mengikuti `ADMIN_USERNAME` dan `ADMIN_PASSWORD` di env. Di production, prefill/kotak demo disembunyikan dan login memakai password env minimal 8 karakter.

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
- **Password admin:** tidak ada default di kode untuk `ADMIN_PASSWORD`; wajib diisi lewat env dan minimal 8 karakter di production. Belum ada fitur ganti password di UI.
- **Rate limit login best-effort:** route login membatasi 5 percobaan gagal per IP per 15 menit (respons 429 dengan `Retry-After`); login berhasil mereset hitungan. IP diambil dari `x-forwarded-for` pertama, lalu `x-real-ip`, lalu `"lokal"`. Penghitung disimpan in-memory per instance sehingga tidak dibagi antar-instance serverless dan dapat di-bypass dengan banyak IP; untuk produksi publik tetap pasang rate limit/WAF di platform (misalnya Vercel Firewall) dan gunakan password kuat.
- **Konflik versi state:** setiap `PUT /api/state` dan `POST /api/data/kosongkan` mengirim header `x-state-version`. Bila state di server sudah berubah (misalnya diedit di tab/perangkat lain), server menolak dengan 409 `KONFLIK`; klien menghentikan sinkronisasi dan meminta halaman dimuat ulang. Tanpa header versi, penulisan tetap dilakukan untuk kompatibilitas.
- **Tanpa data contoh:** aplikasi mulai kosong; tidak ada seed atau data bawaan. Semua data harus diinput pengguna.
- **Riwayat perhitungan:** snapshot disimpan saat sinkronisasi state dan dipangkas otomatis menjadi 50 terbaru.
