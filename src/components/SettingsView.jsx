import React, { useState, useEffect } from 'react';
import {
  Mail,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Wallet,
  Moon,
  Sun,
  Trash2,
  Download,
  Sliders,
  LogOut,
  Smartphone,
} from 'lucide-react';
import { api } from '../utils/api.js';

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

export default function SettingsView({
  user,
  googleOAuthReady,
  settings,
  accounts = [],
  darkMode,
  onToggleDarkMode,
  onSettingsSaved,
  onSyncGmail,
  onDataChanged,
  onLogout,
  onOpenInstall,
  onToast,
}) {
  const [authTab, setAuthTab] = useState('google'); // 'google' | 'imap'
  const [gmailEmail, setGmailEmail] = useState('');
  const [gmailPassword, setGmailPassword] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [autoSync, setAutoSync] = useState(true);
  const [intervalMin, setIntervalMin] = useState('15');
  const [daysBack, setDaysBack] = useState('90');
  const [needsPct, setNeedsPct] = useState('50');
  const [wantsPct, setWantsPct] = useState('30');
  const [savingsPct, setSavingsPct] = useState('20');
  const [userName, setUserName] = useState('Kamu');
  const [balances, setBalances] = useState({});
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [demoCount, setDemoCount] = useState(0);

  useEffect(() => {
    if (!settings) return;
    setGmailEmail(settings.gmail_email || '');
    setGmailPassword(settings.gmail_app_password || '');
    setGeminiKey(settings.gemini_api_key || '');
    setAutoSync(settings.auto_sync_enabled === 'true');
    setIntervalMin(settings.auto_sync_interval_min || '15');
    setDaysBack(settings.sync_days_back || '90');
    setNeedsPct(settings.alloc_needs_pct || '50');
    setWantsPct(settings.alloc_wants_pct || '30');
    setSavingsPct(settings.alloc_savings_pct || '20');
    setUserName(settings.user_name || user?.name || 'Kamu');
  }, [settings, user]);

  useEffect(() => {
    const map = {};
    for (const a of accounts) map[a.id] = String(Math.round(a.initial_balance || 0));
    setBalances(map);
  }, [accounts]);

  useEffect(() => {
    api.getSyncLogs().then((r) => setDemoCount(r.demo_count || 0)).catch(() => {});
  }, []);

  async function handleTestGmail() {
    if (!gmailEmail || !gmailPassword || gmailPassword.includes('••••')) {
      onToast('Masukkan alamat Gmail dan App Password 16 huruf.', 'error');
      return;
    }
    setTesting(true);
    try {
      const res = await api.testGmail({ email: gmailEmail, app_password: gmailPassword });
      onToast(res.message, res.ok ? 'success' : 'error');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setTesting(false);
    }
  }

  async function handleSaveAll(andSync = false) {
    setSaving(true);
    try {
      await api.updateSettings({
        gmail_email: gmailEmail.trim(),
        gmail_app_password: gmailPassword,
        gemini_api_key: geminiKey,
        auto_sync_enabled: String(autoSync),
        auto_sync_interval_min: intervalMin,
        sync_days_back: daysBack,
        alloc_needs_pct: needsPct,
        alloc_wants_pct: wantsPct,
        alloc_savings_pct: savingsPct,
        user_name: userName.trim() || 'Kamu',
      });

      for (const a of accounts) {
        const val = Number(String(balances[a.id] || '0').replace(/[^0-9-]/g, '')) || 0;
        if (val !== Math.round(a.initial_balance || 0)) {
          await api.updateAccount(a.id, { initial_balance: val });
        }
      }

      await onSettingsSaved();
      onToast('Pengaturan berhasil disimpan ke akun kamu!', 'success');
      if (andSync) await onSyncGmail();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleClearDemo() {
    const res = await api.clearDemo();
    setDemoCount(0);
    onDataChanged();
    onToast(`Berhasil menghapus ${res.deleted} transaksi simulasi demo.`, 'success');
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-ios-in pb-6">
      {/* 0. User Account & App Install Card */}
      <div className="ios-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt={user.name} className="w-12 h-12 rounded-full border object-cover" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-white font-bold text-lg flex items-center justify-center">
              {(user?.name || 'K').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <div className="text-[16px] font-bold tracking-tight flex items-center gap-2">
              {user?.name || 'Pengguna'}
              {user?.is_demo_user && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  Mode Demo
                </span>
              )}
            </div>
            <div className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              {user?.email}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenInstall}
            className="px-3.5 py-2 rounded-xl text-[12px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center gap-1.5 ios-press"
          >
            <Smartphone size={14} /> Install di HP / Laptop
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2 rounded-xl text-[12px] font-semibold text-red-500 bg-red-500/10 hover:bg-red-500/15 flex items-center gap-1.5 ios-press"
          >
            <LogOut size={14} /> Keluar
          </button>
        </div>
      </div>

      {/* 1. Gmail Auto-Tracking Connection */}
      <div className="ios-card p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-white flex items-center justify-center shadow-sm">
            <Mail size={19} />
          </div>
          <div>
            <h3 className="text-[16px] font-bold tracking-tight">Auto-Tracking Gmail (Bank Jago &amp; Livin&apos;)</h3>
            <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Akses Read-Only (hanya baca notifikasi bank) · Terenkripsi AES-256 per akun
            </p>
          </div>
        </div>

        <div className="ios-segmented grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setAuthTab('google')}
            className={`py-2 px-3 rounded-[9px] text-[13px] font-semibold transition-all flex items-center justify-center gap-2 ${
              authTab === 'google' ? 'ios-segmented-active' : 'opacity-65 hover:opacity-100'
            }`}
          >
            <GoogleLogo />
            <span>Akun Google</span>
          </button>
          <button
            type="button"
            onClick={() => setAuthTab('imap')}
            className={`py-2 px-3 rounded-[9px] text-[13px] font-semibold transition-all ${
              authTab === 'imap' ? 'ios-segmented-active' : 'opacity-65 hover:opacity-100'
            }`}
          >
            App Password (Alternatif)
          </button>
        </div>

        {authTab === 'google' ? (
          user?.google_connected ? (
            <div
              className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ backgroundColor: 'rgba(52, 199, 89, 0.08)', borderColor: 'rgba(52, 199, 89, 0.28)' }}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-white dark:bg-neutral-800 flex items-center justify-center shadow-sm">
                  <GoogleLogo />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#1E8E3E] dark:text-[#30D158]">
                    <CheckCircle2 size={15} /> Gmail Terhubung Otomatis
                  </div>
                  <div className="text-[12px]" style={{ color: 'var(--ios-text-secondary)' }}>
                    {user.email}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSyncGmail}
                  className="px-4 py-2 rounded-xl text-[12px] font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] flex items-center gap-1.5 ios-press"
                >
                  <RefreshCw size={13} /> Sync Sekarang
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.disconnectGoogle();
                    await onSettingsSaved();
                    onToast('Akses Gmail Google diputuskan.', 'info');
                  }}
                  className="px-3 py-2 rounded-xl text-[12px] font-semibold text-red-500 bg-red-500/10 hover:bg-red-500/15 ios-press"
                >
                  Putuskan
                </button>
              </div>
            </div>
          ) : (
            <div
              className="p-4 rounded-2xl border space-y-3"
              style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
            >
              <p className="text-[13px]" style={{ color: 'var(--ios-text-secondary)' }}>
                Hubungkan akun Google kamu dalam 1 klik agar FinTrack AI langsung melacak transaksi{' '}
                <strong>Bank Jago</strong> &amp; <strong>Livin&apos; by Mandiri</strong> dari Gmail-mu.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (!googleOAuthReady) {
                    onToast('Google OAuth belum diaktifkan oleh pemilik server (lihat DEPLOY.md).', 'error');
                    return;
                  }
                  window.location.href = '/api/auth/google/start';
                }}
                className="px-5 py-3 rounded-2xl text-[14px] font-bold border shadow-sm hover:shadow-md flex items-center gap-3 ios-press bg-white text-[#1C1C1E] border-neutral-200 dark:bg-[#2C2C2E] dark:text-white dark:border-white/15"
              >
                <GoogleLogo />
                <span>Sign in with Google</span>
              </button>
            </div>
          )
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1" style={{ color: 'var(--ios-text-secondary)' }}>
                  Alamat Gmail
                </label>
                <input
                  type="email"
                  value={gmailEmail}
                  onChange={(e) => setGmailEmail(e.target.value)}
                  placeholder="nama.kamu@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-2xl text-[14px] ios-input"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1" style={{ color: 'var(--ios-text-secondary)' }}>
                  Google App Password (16 huruf)
                </label>
                <input
                  type="password"
                  value={gmailPassword}
                  onChange={(e) => setGmailPassword(e.target.value)}
                  placeholder="abcd efgh ijkl mnop"
                  className="w-full px-3.5 py-2.5 rounded-2xl text-[14px] ios-input"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTestGmail}
                disabled={testing}
                className="px-4 py-2 rounded-xl text-[12px] font-semibold border flex items-center gap-1.5 ios-press"
                style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
              >
                <ShieldCheck size={14} className="text-emerald-500" />
                {testing ? 'Mengetes...' : 'Tes Koneksi'}
              </button>
              <button
                type="button"
                onClick={() => handleSaveAll(true)}
                disabled={saving}
                className="px-4 py-2 rounded-xl text-[12px] font-semibold text-white bg-[#007AFF] flex items-center gap-1.5 ios-press"
              >
                <RefreshCw size={13} /> Simpan &amp; Sync
              </button>
            </div>
          </div>
        )}

        {/* Auto Sync Scheduler */}
        <div
          className="p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
        >
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <div>
              <div className="text-[13px] font-semibold">Auto-Sync AI Agent di Latar Belakang</div>
              <div className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Otomatis cek email transaksi baru secara berkala
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoSync(!autoSync)}
              className={`w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
                autoSync ? 'bg-[#34C759]' : 'bg-neutral-400/40'
              }`}
            >
              <div
                className={`w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                  autoSync ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={intervalMin}
              onChange={(e) => setIntervalMin(e.target.value)}
              className="px-3 py-1.5 rounded-xl text-[12px] font-semibold ios-input"
            >
              <option value="15">Tiap 15 menit</option>
              <option value="30">Tiap 30 menit</option>
              <option value="60">Tiap 1 jam</option>
            </select>
            <select
              value={daysBack}
              onChange={(e) => setDaysBack(e.target.value)}
              className="px-3 py-1.5 rounded-xl text-[12px] font-semibold ios-input"
            >
              <option value="30">Pindai 30 hari</option>
              <option value="90">Pindai 90 hari</option>
              <option value="180">Pindai 180 hari</option>
              <option value="365">Pindai 1 tahun</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Optional Personal Gemini AI Key */}
      <div className="ios-card p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center shadow-sm">
            <Sparkles size={19} />
          </div>
          <div>
            <h3 className="text-[16px] font-bold tracking-tight">Gemini AI Key Pribadi (Opsional)</h3>
            <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Isi jika ingin memakai kuota Gemini API pribadimu sendiri
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <KeyRound size={16} className="opacity-45 shrink-0" />
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="AIzaSy... (opsional)"
            className="flex-1 px-3.5 py-2.5 rounded-2xl text-[14px] ios-input"
          />
        </div>
      </div>

      {/* 3. Account Starting Balances */}
      <div className="ios-card p-5 space-y-3.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[13px] bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <Wallet size={19} />
          </div>
          <div>
            <h3 className="text-[16px] font-bold tracking-tight">Saldo Awal Rekening</h3>
            <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Sesuaikan saldo awal Bank Jago &amp; Livin&apos; kamu
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {accounts.map((a) => (
            <div key={a.id}>
              <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--ios-text-secondary)' }}>
                {a.name}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={
                  balances[a.id]
                    ? Number(String(balances[a.id]).replace(/[^0-9-]/g, '')).toLocaleString('id-ID')
                    : '0'
                }
                onChange={(e) =>
                  setBalances((prev) => ({ ...prev, [a.id]: e.target.value.replace(/[^0-9-]/g, '') }))
                }
                className="w-full px-3.5 py-2.5 rounded-2xl text-[14px] font-semibold tabular-nums ios-input"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 4. Allocation Targets */}
      <div className="ios-card p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[13px] bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
            <Sliders size={19} />
          </div>
          <div>
            <h3 className="text-[16px] font-bold tracking-tight">Target Alokasi &amp; Profil</h3>
            <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Atur target alokasi (default 50 / 30 / 20)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--ios-text-secondary)' }}>
              Nama Panggilan
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-[14px] ios-input"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5 text-blue-500">Kebutuhan (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={needsPct}
              onChange={(e) => setNeedsPct(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-[14px] font-bold tabular-nums ios-input"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5 text-purple-500">Gaya Hidup (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={wantsPct}
              onChange={(e) => setWantsPct(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-[14px] font-bold tabular-nums ios-input"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5 text-emerald-500">Tabungan (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={savingsPct}
              onChange={(e) => setSavingsPct(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-[14px] font-bold tabular-nums ios-input"
            />
          </div>
        </div>
      </div>

      {/* 5. Appearance & Save */}
      <div className="ios-card p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[11px] bg-neutral-500/15 flex items-center justify-center">
              {darkMode ? <Moon size={17} /> : <Sun size={17} />}
            </div>
            <div>
              <div className="text-[14px] font-semibold">Mode Gelap (iOS Dark Mode)</div>
              <div className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Tampilan OLED hitam pekat nyaman di mata
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className={`w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
              darkMode ? 'bg-[#34C759]' : 'bg-neutral-400/40'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                darkMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2.5" style={{ borderColor: 'var(--ios-separator)' }}>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/export/csv"
              className="px-3.5 py-2 rounded-xl text-[12px] font-semibold border flex items-center gap-1.5 ios-press"
              style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
            >
              <Download size={14} /> Backup CSV
            </a>
            {demoCount > 0 && (
              <button
                type="button"
                onClick={handleClearDemo}
                className="px-3.5 py-2 rounded-xl text-[12px] font-semibold text-red-500 bg-red-500/10 hover:bg-red-500/15 flex items-center gap-1.5 ios-press"
              >
                <Trash2 size={14} /> Hapus {demoCount} Data Demo
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleSaveAll(false)}
            disabled={saving}
            className="px-5 py-2.5 rounded-2xl text-[14px] font-semibold text-white bg-[#34C759] hover:bg-[#2DB84E] flex items-center gap-2 shadow-md shadow-emerald-500/20 ios-press"
          >
            <CheckCircle2 size={16} />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>
    </div>
  );
}
