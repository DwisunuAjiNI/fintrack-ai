# FinTrack AI — Smart Finance Agent (Bank Jago & Livin' by Mandiri)

Aplikasi pelacak keuangan pribadi bergaya **iOS / Apple Wallet** dengan **AI Agent** dan database **SQLite permanen** yang otomatis membaca email notifikasi transaksi **Bank Jago** dan **Livin' by Mandiri** dari Gmail.

## Cara Menjalankan (Kapan Saja)

Cukup klik dua kali file **[start-fintrack.bat](start-fintrack.bat)** di folder ini, atau jalankan lewat terminal:

```powershell
npm start
```

Lalu buka: **http://localhost:3456**

## Fitur Utama

1. **Auto-Sync Gmail (Bank Jago & Livin' by Mandiri)**:
   - Terhubung aman via Gmail IMAP + Google App Password 16 digit (terenkripsi AES-256 lokal).
   - Otomatis mendeteksi pemasukan & pengeluaran, nominal Rp, merchant, metode pembayaran (QRIS, BI-FAST, Virtual Account, Kartu Debit), dan Kantong Jago.
   - Deduplikasi otomatis sehingga sinkronisasi berulang tidak pernah membuat data ganda.
   - Background auto-sync scheduler (setiap 5 / 15 / 30 / 60 menit).
2. **Dashboard Lengkap (Harian · Mingguan · Bulanan · Tahunan)**:
   - Grafik arus kas interaktif, kartu rekening Bank Jago vs Livin' by Mandiri, rasio tabungan, dan rata-rata pengeluaran harian.
3. **Alokasi Dana & Budget (50/30/20)**:
   - Memetakan alokasi dana ke **Kebutuhan Pokok**, **Gaya Hidup**, dan **Tabungan & Investasi**.
   - Atur batas budget bulanan per kategori langsung di UI.
4. **AI Financial Agent**:
   - Chat interaktif berbahasa Indonesia yang terhubung langsung ke database SQLite transaksimu.
   - Belajar otomatis dari koreksi kategori merchant kamu (*Ajari AI Agent*).
   - Opsional: tambahkan Gemini API Key di Pengaturan untuk analisis Gemini 2.5 Flash.
5. **Database Permanen (SQLite)**:
   - Semua data tersimpan lokal dan aman di `data/fintrack.db`.
   - Mendukung ekspor CSV kapan saja.
