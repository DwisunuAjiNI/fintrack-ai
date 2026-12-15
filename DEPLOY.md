# Panduan Deploy FinTrack AI ke Cloud (Bisa Dipakai & Di-Download Orang Lain)

FinTrack AI kini sudah **Multi-User SaaS + Installable PWA (iPhone, Android, Windows, Mac)** dengan **1-Klik Sign in with Google**. Setiap pengguna punya ruang data & database transaksi yang terpisah total dan aman.

---

## Langkah 1: Push Kode ke GitHub

```bash
git init
git add .
git commit -m "FinTrack AI Multi-User PWA"
# Buat repo baru di github.com lalu push:
git remote add origin https://github.com/USERNAME/fintrack-ai.git
git branch -M main
git push -u origin main
```

---

## Langkah 2: Deploy ke Cloud (Pilih Railway atau Render — 3 Menit)

### Opsi A: Railway (Paling Cepat & Mendukung Persistent Volume)
1. Buka **https://railway.app** → **New Project → Deploy from GitHub Repo** → pilih repo `fintrack-ai`.
2. Railway otomatis mendeteksi **[Dockerfile](Dockerfile)**.
3. Tambahkan **Volume** → Mount Path: `/var/data` (agar database SQLite permanen & tidak hilang saat redeploy).
4. Buka tab **Settings → Networking → Generate Domain** (misalnya: `https://fintrack-ai.up.railway.app`).
5. Buka tab **Variables**, tambahkan:
   - `APP_URL` = `https://fintrack-ai.up.railway.app`
   - `DATA_DIR` = `/var/data`
   - `ENCRYPTION_KEY` = string acak 32+ karakter
   - `GOOGLE_CLIENT_ID` = *(dari Langkah 3)*
   - `GOOGLE_CLIENT_SECRET` = *(dari Langkah 3)*
   - `GEMINI_API_KEY` = *(opsional)*

### Opsi B: Render (1-Klik via `render.yaml`)
1. Buka **https://dashboard.render.com** → **New → Blueprint** → hubungkan repo `fintrack-ai`.
2. Render otomatis membaca **[render.yaml](render.yaml)** termasuk disk `/var/data`.
3. Isi variabel `APP_URL`, `GOOGLE_CLIENT_ID`, dan `GOOGLE_CLIENT_SECRET`.

---

## Langkah 3: Aktifkan "Sign in with Google" untuk Semua Pengguna (Sekali Saja)

1. Buka **Google Cloud Console** → aktifkan **Gmail API**.
2. Di **Google Auth Platform / OAuth Consent Screen**:
   - Pilih **External**.
   - Isi Homepage: `https://DOMAIN-KAMU`
   - Isi Privacy Policy: `https://DOMAIN-KAMU/privacy` (halaman ini sudah otomatis tersedia di FinTrack AI!)
   - Isi Terms of Service: `https://DOMAIN-KAMU/terms`
   - Tambahkan scope `gmail.readonly`.
3. Di **Credentials → Create OAuth Client ID (Web Application)**:
   - Tambahkan **Authorized Redirect URI**:
     `https://DOMAIN-KAMU/api/auth/google/callback`
   - Salin `Client ID` & `Client Secret` ke Environment Variables server kamu.
4. **Catatan penting untuk publik (>100 pengguna):**
   - Awalnya Google OAuth berada di mode **Testing** (bisa langsung dipakai hingga **100 orang** yang emailnya kamu daftarkan di *Test Users*).
   - Untuk membuka akses ke **semua orang tanpa batas** tanpa layar peringatan Google, klik **Publish App → Submit for Verification** di Google Cloud Console (halaman `/privacy` & `/terms` sudah siap untuk proses verifikasi tersebut).

---

## Cara Orang Lain "Download / Install" FinTrack AI di HP & Laptop

Begitu sudah online di `https://DOMAIN-KAMU`:
- **iPhone (Safari):** Buka link → klik tombol **Install Aplikasi** di FinTrack AI (atau ikon Share `↑` → **Add to Home Screen**). Ikon FinTrack AI muncul di Home Screen iPhone & terbuka full-screen seperti aplikasi App Store!
- **Android (Chrome) & Laptop (Chrome/Edge):** Buka link → klik tombol **Download / Install Aplikasi** di dalam app → otomatis terpasang sebagai aplikasi mandiri!
