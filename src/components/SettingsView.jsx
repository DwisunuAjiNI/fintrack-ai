import React, { useState, useEffect } from 'react';
import {
  Mail,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Moon,
  Sun,
  Trash2,
  Download,
  Sliders,
  LogOut,
  Smartphone,
  BellRing,
  Copy,
  Check,
  RotateCcw,
  Globe,
} from 'lucide-react';
import { api } from '../utils/api.js';
import { t } from '../utils/i18n.js';

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default function SettingsView({
  user,
  googleOAuthReady,
  settings,
  darkMode,
  language = 'id',
  onLanguageChange,
  onToggleDarkMode,
  onSettingsSaved,
  onSyncGmail,
  onDataChanged,
  onLogout,
  onOpenInstall,
  onToast,
}) {
  const [authTab, setAuthTab] = useState('google');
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
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [demoCount, setDemoCount] = useState(0);
  const [webhookCfg, setWebhookCfg] = useState({ webhook_url: '' });
  const [copiedUrl, setCopiedUrl] = useState(false);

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
    api.getSyncLogs().then((r) => setDemoCount(r.demo_count || 0)).catch(() => {});
    api.getWebhookConfig().then((r) => setWebhookCfg(r)).catch(() => {});
  }, []);

  function copyUrl() {
    navigator.clipboard?.writeText(webhookCfg.webhook_url || '');
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  }

  async function handleRegenerateWebhook() {
    const res = await api.regenerateWebhookToken();
    setWebhookCfg((prev) => ({ ...prev, webhook_url: res.webhook_url }));
    onToast('Token Webhook berhasil diperbarui.', 'info');
  }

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

      await onSettingsSaved();
      onToast('Pengaturan berhasil disimpan!', 'success');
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
    <div className="max-w-3xl mx-auto space-y-4 animate-ios-in pb-8">
      {/* 1. User Account Card */}
      <div className="ios-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt={user.name} className="w-12 h-12 rounded-full border border-white/20 object-cover" />
          ) : (
            <div className="w-12 h-12 rounded-full liquid-btn-primary text-white font-bold text-lg flex items-center justify-center">
              {(user?.name || 'K').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <div className="text-[16px] font-bold tracking-tight flex items-center gap-2">
              {user?.name || 'Pengguna'}
              {user?.is_demo_user && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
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
            className="px-4 py-2 rounded-full text-[12px] font-semibold liquid-btn-glass flex items-center gap-1.5 ios-press"
          >
            <Smartphone size={14} className="text-[#A88DFC]" /> Install Aplikasi
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-4 py-2 rounded-full text-[12px] font-semibold text-red-400 bg-red-500/12 hover:bg-red-500/20 flex items-center gap-1.5 ios-press"
          >
            <LogOut size={14} /> Keluar
          </button>
        </div>
      </div>

      {/* 2. Gmail Auto-Tracking */}
      <div className="ios-card p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl liquid-btn-primary text-white flex items-center justify-center">
            <Mail size={19} />
          </div>
          <div>
            <h3 className="text-[16px] font-bold tracking-tight">Auto-Tracking Gmail</h3>
            <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Akses Read-Only notifikasi bank · Terenkripsi AES-256
            </p>
          </div>
        </div>

        <div className="ios-segmented grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setAuthTab('google')}
            className={`py-2 px-3 rounded-full text-[13px] font-semibold transition-all flex items-center justify-center gap-2 ${
              authTab === 'google' ? 'ios-segmented-active' : 'opacity-65 hover:opacity-100'
            }`}
          >
            <GoogleLogo />
            <span>Akun Google</span>
          </button>
          <button
            type="button"
            onClick={() => setAuthTab('imap')}
            className={`py-2 px-3 rounded-full text-[13px] font-semibold transition-all ${
              authTab === 'imap' ? 'ios-segmented-active' : 'opacity-65 hover:opacity-100'
            }`}
          >
            App Password
          </button>
        </div>

        {authTab === 'google' ? (
          user?.google_connected ? (
            <div className="tx-pill-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm">
                  <GoogleLogo />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#34D399]">
                    <CheckCircle2 size={15} /> Gmail Terhubung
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
                  className="px-4 py-2 rounded-full text-[12px] font-bold liquid-btn-primary flex items-center gap-1.5 ios-press"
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
                  className="px-3.5 py-2 rounded-full text-[12px] font-semibold text-red-400 bg-red-500/12 ios-press"
                >
                  Putuskan
                </button>
              </div>
            </div>
          ) : (
            <div className="tx-pill-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[13px]" style={{ color: 'var(--ios-text-secondary)' }}>
                Hubungkan Google dalam 1 klik untuk auto-track transaksi bank dari Gmail.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (!googleOAuthReady) {
                    onToast('Google OAuth belum diaktifkan di server.', 'error');
                    return;
                  }
                  window.location.href = '/api/auth/google/start';
                }}
                className="px-5 py-2.5 rounded-full text-[13px] font-bold bg-white text-[#141418] flex items-center gap-2.5 shrink-0 ios-press shadow-md"
              >
                <GoogleLogo />
                <span>Sign in with Google</span>
              </button>
            </div>
          )
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="email"
                value={gmailEmail}
                onChange={(e) => setGmailEmail(e.target.value)}
                placeholder="nama.kamu@gmail.com"
                className="w-full px-4 py-2.5 rounded-2xl text-[14px] ios-input"
              />
              <input
                type="password"
                value={gmailPassword}
                onChange={(e) => setGmailPassword(e.target.value)}
                placeholder="Google App Password (16 huruf)"
                className="w-full px-4 py-2.5 rounded-2xl text-[14px] ios-input"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTestGmail}
                disabled={testing}
                className="px-4 py-2 rounded-full text-[12px] font-semibold liquid-btn-glass flex items-center gap-1.5 ios-press"
              >
                <ShieldCheck size={14} className="text-emerald-400" />
                {testing ? 'Mengetes...' : 'Tes Koneksi'}
              </button>
              <button
                type="button"
                onClick={() => handleSaveAll(true)}
                disabled={saving}
                className="px-4 py-2 rounded-full text-[12px] font-bold liquid-btn-primary flex items-center gap-1.5 ios-press"
              >
                <RefreshCw size={13} /> Simpan &amp; Sync
              </button>
            </div>
          </div>
        )}

        {/* Auto Sync Scheduler */}
        <div className="tx-pill-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <div>
              <div className="text-[13px] font-bold">Auto-Sync di Latar Belakang</div>
              <div className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Cek email transaksi baru otomatis secara berkala
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoSync(!autoSync)}
              className={`w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
                autoSync ? 'bg-[#A88DFC]' : 'bg-white/15'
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
              className="px-3 py-1.5 rounded-full text-[12px] font-semibold ios-input"
            >
              <option value="15">Tiap 15 mnt</option>
              <option value="30">Tiap 30 mnt</option>
              <option value="60">Tiap 1 jam</option>
            </select>
            <select
              value={daysBack}
              onChange={(e) => setDaysBack(e.target.value)}
              className="px-3 py-1.5 rounded-full text-[12px] font-semibold ios-input"
            >
              <option value="30">30 hari</option>
              <option value="90">90 hari</option>
              <option value="180">180 hari</option>
              <option value="365">1 tahun</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. Gemini AI Key & Allocation Targets */}
      <div className="ios-card p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#A88DFC]/15 text-[#A88DFC] flex items-center justify-center">
            <Sliders size={19} />
          </div>
          <div>
            <h3 className="text-[16px] font-bold tracking-tight">Profil, Alokasi &amp; AI Key</h3>
            <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Atur nama panggilan, target alokasi (50/30/20), &amp; Gemini API Key
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11.5px] font-semibold mb-1.5" style={{ color: 'var(--ios-text-secondary)' }}>
              Nama Panggilan
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-[13.5px] ios-input"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-semibold mb-1.5 text-[#A88DFC]">Kebutuhan (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={needsPct}
              onChange={(e) => setNeedsPct(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-[13.5px] font-bold tabular-nums ios-input"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-semibold mb-1.5 text-purple-400">Gaya Hidup (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={wantsPct}
              onChange={(e) => setWantsPct(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-[13.5px] font-bold tabular-nums ios-input"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-semibold mb-1.5 text-emerald-400">Tabungan (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={savingsPct}
              onChange={(e) => setSavingsPct(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-[13.5px] font-bold tabular-nums ios-input"
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <KeyRound size={16} className="text-[#A88DFC] shrink-0" />
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="Gemini API Key Pribadi (AIzaSy... opsional)"
            className="flex-1 px-4 py-2.5 rounded-2xl text-[13.5px] ios-input"
          />
        </div>
      </div>

      {/* 5. Language Switcher, Liquid Glass Theme Toggle & Save */}
      <div className="ios-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full liquid-btn-glass flex items-center justify-center">
              <Globe size={16} className="text-[#A88DFC]" />
            </div>
            <div>
              <div className="text-[14px] font-bold">{t(language, 'app_language')}</div>
              <div className="text-[11.5px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                {t(language, 'app_language_desc')}
              </div>
            </div>
          </div>

          <div className="relative ios-segmented grid grid-cols-2 p-1 w-full sm:w-[230px] select-none">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full ios-segmented-active"
              style={{
                width: 'calc((100% - 8px) / 2)',
                transform: `translateX(${language === 'en' ? '100%' : '0%'})`,
                transition: 'transform 360ms cubic-bezier(0.32, 0.72, 0, 1)',
              }}
            />
            <button
              type="button"
              onClick={() => onLanguageChange?.('id')}
              className={`relative z-10 py-1.5 px-2 rounded-full text-[12px] font-bold transition-colors ${
                language === 'id' ? 'text-white' : 'opacity-70 hover:opacity-100'
              }`}
            >
              🇮🇩 Indonesia
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange?.('en')}
              className={`relative z-10 py-1.5 px-2 rounded-full text-[12px] font-bold transition-colors ${
                language === 'en' ? 'text-white' : 'opacity-70 hover:opacity-100'
              }`}
            >
              🇬🇧 English
            </button>
          </div>
        </div>

        <div className="pt-3 border-t flex items-center justify-between" style={{ borderColor: 'var(--ios-separator)' }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full liquid-btn-glass flex items-center justify-center">
              {darkMode ? <Moon size={16} className="text-[#A88DFC]" /> : <Sun size={16} className="text-amber-400" />}
            </div>
            <div>
              <div className="text-[14px] font-bold">{t(language, 'dark_appearance')}</div>
              <div className="text-[11.5px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                {t(language, 'dark_appearance_desc')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className={`w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
              darkMode ? 'bg-[#A88DFC]' : 'bg-black/20'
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
              className="px-4 py-2.5 rounded-full text-[12px] font-semibold liquid-btn-glass flex items-center gap-1.5 ios-press"
            >
              <Download size={14} /> Ekspor CSV
            </a>
            {demoCount > 0 && (
              <button
                type="button"
                onClick={handleClearDemo}
                className="px-4 py-2.5 rounded-full text-[12px] font-semibold text-red-400 bg-red-500/12 flex items-center gap-1.5 ios-press"
              >
                <Trash2 size={14} /> Hapus Demo ({demoCount})
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleSaveAll(false)}
            disabled={saving}
            className="px-6 py-2.5 rounded-full text-[13px] font-bold liquid-btn-primary flex items-center gap-1.5 ios-press"
          >
            <Sparkles size={14} /> {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>
    </div>
  );
}
