# Panduan Deploy FinTrack AI ke Vercel (Gratis + Database Cloud Postgres Permanen)

FinTrack AI mendukung **Dual Database Engine**:
- **Di Vercel (Cloud):** otomatis memakai **Cloud PostgreSQL** (`POSTGRES_URL` / `DATABASE_URL` dari Neon di Vercel Marketplace — 100% gratis & permanen!).
- **Di Lokal:** otomatis memakai **SQLite** lokal.

---

## Langkah 1: Import ke Vercel (1 Menit)
1. Buka **https://vercel.com/new** → login dengan GitHub.
2. Pilih repository **`DwisunuAjiNI/fintrack-ai`** → klik **Import**.
3. Langsung klik **Deploy** dulu agar kamu dapat domain publik (misal `https://fintrack-ai-xxx.vercel.app`).

---

## Langkah 2: Pasang Database Postgres Permanen di Vercel (30 Detik, Gratis)
1. Di halaman project Vercel kamu → klik tab **Storage** → **Create Database** → pilih **Neon (Serverless Postgres)** → klik **Create / Connect** ke project `fintrack-ai`.
2. Vercel otomatis menambahkan variabel `POSTGRES_URL` & `DATABASE_URL` ke project kamu! Semua tabel akan dibuat otomatis saat web pertama kali dibuka.

---

## Langkah 3: Aktifkan "Sign in with Google" untuk Semua Pengguna
1. Buka **Google Cloud Console**:
   - Aktifkan **Gmail API**: https://console.cloud.google.com/apis/library/gmail.googleapis.com
   - Atur **OAuth Consent Screen** (External): https://console.cloud.google.com/auth/overview
     - Homepage: `https://DOMAIN-VERCEL-KAMU`
     - Privacy Policy: `https://DOMAIN-VERCEL-KAMU/privacy`
     - Terms: `https://DOMAIN-VERCEL-KAMU/terms`
   - Buat **OAuth Client ID (Web Application)**: https://console.cloud.google.com/apis/credentials
     - Tambahkan **Authorized Redirect URI**:
       `https://DOMAIN-VERCEL-KAMU/api/auth/google/callback`
2. Di Vercel Project → **Settings → Environment Variables**, tambahkan:
   - `APP_URL` = `https://DOMAIN-VERCEL-KAMU`
   - `ENCRYPTION_KEY` = *(string acak 64 huruf)*
   - `GOOGLE_CLIENT_ID` = *(dari Google Cloud)*
   - `GOOGLE_CLIENT_SECRET` = *(dari Google Cloud)*
   - `GEMINI_API_KEY` = *(opsional)*
3. Klik tab **Deployments** → klik **Redeploy** pada deployment terbaru.

Selesai! Bagikan link Vercel kamu — siapa saja bisa buka di iPhone/Android/Laptop, klik **Download / Install Aplikasi**, dan **Sign in with Google**!
