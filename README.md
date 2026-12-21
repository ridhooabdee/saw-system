# SPK Metode SAW

Aplikasi Sistem Pendukung Keputusan (SPK) multi-pengguna dengan metode Simple Additive Weighting (SAW), dibangun dengan Next.js App Router, TypeScript, Tailwind CSS v4, Drizzle ORM, Turso (libSQL), dan Better Auth.

Aplikasi **mulai dalam keadaan kosong** — tidak ada data contoh, seed, atau mock di dalam kode aplikasi. Setiap pengguna memiliki proyek dan data sendiri; kriteria, bobot, alternatif, dan nilai diisi oleh pengguna.

## Fitur

- Autentikasi multi-pengguna dengan Better Auth: daftar/masuk memakai username atau email, serta login/daftar dengan Google OAuth.
- Password disimpan sebagai hash (scrypt) dan tidak pernah ditampilkan kembali di UI.
- Halaman profil (`/app/profil`): lihat username/email/metode masuk, ubah username (unik tanpa memandang huruf besar-kecil), ubah password dengan verifikasi password saat ini dan pencabutan sesi lain, atur password untuk pengguna Google-only, serta tautkan akun Google secara eksplisit.
- Penautan Google bersifat eksplisit dari halaman profil (`disableImplicitLinking`); email yang sudah terdaftar dengan metode lain tidak ditautkan otomatis.
- Proyek per pengguna: buat, pilih, ubah nama, dan hapus proyek (proyek terakhir dilindungi). Setiap proyek memiliki kriteria, alternatif, nilai, riwayat perhitungan, dan versi state sendiri.
- Kelola kriteria & bobot (Benefit/Cost) dengan peringatan bila total bobot ≠ 100%.
- Matriks keputusan (X) dengan input nilai per alternatif × kriteria.
- Perhitungan real-time normalisasi (R), pembobotan (w × r), nilai preferensi (Vi), dan peringkat.
- Audit konsistensi data (bobot, jumlah alternatif, nilai Cost nol/kosong, nilai negatif, kode duplikat).
- Sinkronisasi otomatis ke server (debounce 600 ms) dengan antrean terserialisasi, versi state untuk mencegah tabrakan antar-tab, dan indikator simpan.
- Semua penulisan data proyek menyertakan header `x-project-id` eksplisit agar tab lama tidak menulis ke proyek yang salah.
- Perubahan tertunda di-flush saat tab disembunyikan/ditutup, sebelum berpindah/mengelola proyek, dan sebelum logout.
- Riwayat perhitungan di server (50 snapshot terbaru per proyek).
- Tombol "Data Baru" untuk mengosongkan seluruh data dan riwayat proyek aktif.

## Prasyarat

- Node.js 20.9 atau lebih baru dan npm.
- Akun Turso serta Turso CLI (`turso`) untuk database produksi (opsional untuk dev lokal dengan SQLite file).
- Akun Vercel untuk deploy.
- (Opsional) Proyek Google Cloud dengan OAuth Client ID untuk login Google.

## Variabel Lingkungan

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | Ya | URL database Turso (`libsql://...`). Untuk dev lokal boleh `file:./local.db`. |
| `TURSO_AUTH_TOKEN` | Ya untuk Turso | Token akses database dari `turso db tokens create`. Tidak dipakai untuk `file:`. |
| `BETTER_AUTH_SECRET` | Ya* | String acak minimal 32 karakter untuk Better Auth. `AUTH_SECRET` tetap didukung sebagai fallback. |
| `BETTER_AUTH_URL` | Disarankan | URL publik aplikasi, misalnya `https://domain-anda.vercel.app`. Di production wajib diisi agar callback OAuth dan cookie benar; di luar production default `http://localhost:<PORT>`. |
| `GOOGLE_CLIENT_ID` | Tidak | Client ID Google OAuth. Google aktif hanya bila ID dan secret keduanya diisi. |
| `GOOGLE_CLIENT_SECRET` | Tidak | Client Secret Google OAuth. |
| `ADMIN_EMAIL` | Tidak | Email akun admin untuk bootstrap otomatis. |
| `ADMIN_USERNAME` | Tidak | Default `admin`. |
| `ADMIN_PASSWORD` | Tidak | Password akun admin. Di production wajib minimal 8 karakter; bila kosong/pendek, bootstrap admin dilewati dan login admin gagal. |
| `BETTER_AUTH_RATE_LIMIT` | Tidak | `0` menonaktifkan rate limit, `1` memaksa aktif. Default aktif di luar `NODE_ENV=test`. |

\* Isi `BETTER_AUTH_SECRET` (atau `AUTH_SECRET`). Buat dengan `openssl rand -base64 32` atau `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

### Bootstrap admin

Akun admin dari environment dibuat secara lazy saat ada percobaan sign-in ke Better Auth, bukan saat modul dimuat. Bootstrap tidak membuat sesi/cookie dan tidak pernah menimpa akun yang sudah ada dengan email atau username sama. Di production, password admin kurang dari 8 karakter membuat bootstrap dilewati dengan aman.

### Google OAuth

1. Buat OAuth 2.0 Client ID (Web application) di Google Cloud Console.
2. Tambahkan Authorized redirect URI: `<BETTER_AUTH_URL>/api/auth/callback/google`.
3. Isi `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`.

Bila kedua variabel kosong, tombol Google disembunyikan dan login hanya memakai username/email + password. Pengguna yang masuk lewat Google dapat mengatur password dari halaman profil. Menautkan Google untuk akun yang sudah ada hanya dilakukan dari halaman profil.

## Menyiapkan Database Turso

```bash
turso auth login
turso db create spk-saw --location sin
turso db show spk-saw --url
turso db tokens create spk-saw
```

Buat `.env.local` di root proyek (atau salin `.env.example` lalu isi):

```dotenv
TURSO_DATABASE_URL=libsql://spk-saw-<organisasi>.turso.io
TURSO_AUTH_TOKEN=<token-dari-turso>
BETTER_AUTH_SECRET=<string-acak-minimal-32-karakter>
BETTER_AUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
ADMIN_EMAIL=admin@domain-anda.com
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<password-admin-anda-minimal-8-karakter>
```

Alternatif untuk pengembangan lokal tanpa Turso:

```dotenv
TURSO_DATABASE_URL=file:./local.db
BETTER_AUTH_SECRET=rahasia-lokal-panjang-minimal-32-karakter
ADMIN_EMAIL=admin@lokal.test
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin
```

## Migrasi & Menjalankan Lokal

```bash
npm install
npm run db:migrate
npm run dev
```

Buka `http://localhost:3000`, lalu daftar akun lewat `/register` atau masuk lewat `/login` (username/email atau Google bila dikonfigurasi).

> **Catatan migrasi fresh multi-user:** migrasi `drizzle/0002_multi_user_proyek.sql` sengaja menghapus tabel/ data lama (`kriteria`, `alternatif`, `nilai`, `perhitungan`, `state_versi`) dan membuat skema multi-pengguna baru. Tidak ada migrasi data lama maupun seed; semua pengguna dan proyek dimulai dari kosong. Pengguna baru otomatis mendapat proyek awal (`Proyek Pertama`) saat pertama membuka aplikasi.

Skrip lain:

```bash
npm test            # unit & integration test (Vitest)
npm run typecheck   # TypeScript strict
npm run build       # build produksi
npm run db:generate # buat migrasi baru dari perubahan schema Drizzle
```

## Deploy ke Vercel

1. Push repositori ke GitHub/GitLab lalu impor proyek di Vercel.
2. Tambahkan variabel lingkungan `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `BETTER_AUTH_SECRET` (atau `AUTH_SECRET`), `BETTER_AUTH_URL`, `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, serta `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` bila memakai Google, di Project Settings → Environment Variables.
3. Jalankan migrasi ke database produksi dari mesin lokal dengan env Turso produksi:
   ```bash
   npm run db:migrate
   ```
4. Deploy. `vercel.json` mengatur region fungsi ke `sin1` (Singapura).

## Catatan Risiko

- **Batas waktu Vercel Hobby (10 detik):** setiap request fungsi harus selesai dalam 10 detik. Validasi membatasi maksimal 100 kriteria dan 500 alternatif; di luar batas itu API mengembalikan 400.
- **Region:** `sin1` dipilih agar dekat dengan database Turso di region `sin`. Bila database berada di region lain, sesuaikan `vercel.json` dan lokasi Turso.
- **Password & sesi:** password di-hash Better Auth dan tidak pernah ditampilkan kembali. Mengubah password mencabut seluruh sesi lain milik pengguna tersebut dan menerbitkan cookie sesi baru. Untuk produksi publik tetap gunakan password kuat dan HTTPS (`BETTER_AUTH_URL` https).
- **Rate limit:** Better Auth memakai penyimpanan database untuk rate limit dan aktif di luar test. Nilai `BETTER_AUTH_RATE_LIMIT=0` menonaktifkannya; untuk produksi publik tetap pertimbangkan rate limit/WAF di platform.
- **Konflik versi state:** setiap `PUT /api/state` dan `POST /api/data/kosongkan` mengirim header `x-state-version`. Bila state di server sudah berubah (misalnya diedit di tab/perangkat lain), server menolak dengan 409 `KONFLIK`; klien menghentikan sinkronisasi dan meminta halaman dimuat ulang. Tanpa header versi, penulisan tetap dilakukan untuk kompatibilitas.
- **Proyek & isolasi data:** data hanya dapat diakses pemilik proyek. Penulisan wajib menyertakan `x-project-id` yang valid dan milik pengguna; permintaan tanpa header atau dengan proyek pengguna lain ditolak.
- **Tanpa data contoh:** aplikasi mulai kosong; tidak ada seed atau data bawaan. Semua data harus diinput pengguna.
- **Riwayat perhitungan:** snapshot disimpan saat sinkronisasi state dan dipangkas otomatis menjadi 50 terbaru per proyek.
