# FinTrack AI — Flutter Template

Template Flutter yang menggabungkan **tampilan UI & animasi dari video referensi** (Splash Royal Blue, Onboarding 3D Globe, Header Gradasi Navy→Royal Blue, Horizontal Ruler Nominal + Numeric Keypad, Pilih Rekening, Confirm Sheet & Success Dialog) dengan **seluruh fitur asli repo [fintrack-ai](https://github.com/DwisunuAjiNI/fintrack-ai.git)**.

## Fitur FinTrack AI yang Sudah Terintegrasi

1. **Onboarding & Auth**: Mode Demo, Gmail IMAP, dan Sign in with Google (Auto-Track Gmail).
2. **Ringkasan (Dashboard)**:
   - Filter periode **Harian · Mingguan · Bulanan · Tahunan** + navigator tanggal.
   - Total Saldo, Cashflow Bersih, Pemasukan, Pengeluaran, dan Rasio Tabungan.
   - **Rekening Terpantau** (*Bank Jago*, *Livin' by Mandiri*, *BCA*, *BNI*, *BSI*, *Tunai*) yang bisa diklik untuk filter dashboard.
   - **Insight AI Agent** otomatis + **Sync Gmail / Simulasi Sync**.
3. **Catat Transaksi (UI Ruler & Keypad dari Video)**:
   - Pilih tipe (**Pengeluaran / Pemasukan / Transfer**), geser **Ruler Nominal** atau pakai **Numeric Keypad**, pilih rekening bank, lalu konfirmasi kategori, metode pembayaran (**QRIS, BI-FAST, Virtual Account, Kartu Debit**), dan **Kantong Jago**.
4. **Alokasi Dana (50 / 30 / 20)**:
   - Stacked bar alokasi (**Kebutuhan Pokok**, **Gaya Hidup**, **Tabungan & Investasi**).
   - Filter kategori + **edit batas budget bulanan langsung di UI** + Sumber Pemasukan.
5. **Transaksi Explorer & Ajari AI Agent**:
   - Pencarian merchant/Kantong Jago/catatan, filter Rekening, Tipe, dan Kategori.
   - Ketuk transaksi untuk edit/hapus dan aktifkan **Ajari AI Agent** (pelajari kategori merchant).
6. **AI Agent (Tombol Tengah Biru Melayang)**:
   - Chat asisten keuangan + **catat transaksi 2 detik via chat** (mis: `beli kopi 38rb jago`, `masuk 5jt bca gaji`).
   - **Gmail Auto-Scanner**, **Impor / Tes Email Bank** (paste teks email), dan **Riwayat Sinkronisasi**.
7. **Pengaturan**:
   - Auto-Tracking Gmail (Google OAuth / Auto-Sync), **Webhook Notifikasi HP** + **Tes Parser Notifikasi**, **Saldo Awal Rekening**, **Target Alokasi 50/30/20**, **Gemini AI Key**, dan **Mode Gelap (OLED Dark Mode)**.

## Cara Menjalankan

```powershell
cd e:\Software\Fintrack\flutter_app
flutter create . --project-name fintrack_ai_flutter
flutter pub get
flutter run
```

Client REST API yang cocok dengan backend Express (`server/index.js`) tersedia di `lib/services/fintrack_api_service.dart`.
