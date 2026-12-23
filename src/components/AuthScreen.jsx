import React, { useState, useRef } from 'react';
import {
  Sparkles,
  ShieldCheck,
  PieChart,
  MailCheck,
  Download,
  Wand2,
  Upload,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '../utils/api.js';

function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 12 4.75z" />
    </svg>
  );
}

export default function AuthScreen({
  googleOAuthReady,
  redirectUri,
  onDemoLogin,
  onOAuthConfigured,
  onOpenInstall,
  onToast,
}) {
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [showOwnerSetup, setShowOwnerSetup] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef(null);

  async function handleDemoClick() {
    setLoadingDemo(true);
    try {
      await onDemoLogin();
    } finally {
      setLoadingDemo(false);
    }
  }

  function handleGoogleClick() {
    if (!googleOAuthReady) {
      setShowOwnerSetup(true);
      onToast('Server ini belum dikonfigurasi Google OAuth. Upload JSON Google Cloud di bawah atau isi .env.', 'info');
      return;
    }
    window.location.href = '/api/auth/google/start';
  }

  async function handleUploadJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await api.uploadGoogleJson(text);
      onToast(res.message, 'success');
      setShowOwnerSetup(false);
      await onOAuthConfigured();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function copyUri() {
    navigator.clipboard?.writeText(redirectUri || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-8 sm:py-12 relative overflow-hidden">
      {/* Subtle Apple-style Ambient Mesh Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[420px] rounded-full bg-blue-500/12 blur-[110px]" />
        <div className="absolute bottom-0 right-0 w-[420px] h-[360px] rounded-full bg-emerald-500/10 blur-[100px]" />
      </div>

      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="FinTrack AI" className="w-9 h-9 rounded-[11px] shadow-sm" />
          <span className="text-[17px] font-extrabold tracking-tight">FinTrack AI</span>
        </div>

        <button
          onClick={onOpenInstall}
          className="px-3.5 py-2 rounded-full text-[12px] font-semibold border flex items-center gap-1.5 ios-press"
          style={{ backgroundColor: 'var(--ios-card)', borderColor: 'var(--ios-border)' }}
        >
          <Download size={14} className="text-blue-500" />
          Download Aplikasi
        </button>
      </div>

      {/* Main Hero & Auth Card */}
      <div className="max-w-md w-full mx-auto my-8 space-y-6 animate-ios-in">
        <div className="text-center space-y-3">
          <img
            src="/icon.svg"
            alt="FinTrack AI"
            className="w-20 h-20 rounded-[22px] mx-auto shadow-xl shadow-blue-500/20"
          />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <Sparkles size={12} /> AI Finance Agent · Jago, Livin&apos;, BCA, BNI &amp; BSI
          </div>
          <h1 className="text-[30px] sm:text-[34px] font-extrabold tracking-tight leading-[1.12]">
            Keuanganmu tercatat otomatis real-time.
          </h1>
          <p className="text-[14px] leading-relaxed" style={{ color: 'var(--ios-text-secondary)' }}>
            Pantau pemasukan &amp; pengeluaran Bank Jago, Livin&apos;, BCA, BNI, dan BSI secara harian, mingguan, hingga bulanan di Android, iPhone, &amp; Laptop.
          </p>
        </div>

        {/* Auth Card */}
        <div className="ios-card p-6 space-y-3.5">
          <button
            type="button"
            onClick={handleGoogleClick}
            className="w-full py-3.5 px-5 rounded-2xl text-[15px] font-bold border shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-3 ios-press bg-white text-[#1C1C1E] border-neutral-200 dark:bg-[#2C2C2E] dark:text-white dark:border-white/15"
          >
            <GoogleLogo />
            <span>Sign in with Google</span>
          </button>

          <button
            type="button"
            onClick={handleDemoClick}
            disabled={loadingDemo}
            className="w-full py-3 px-5 rounded-2xl text-[14px] font-semibold flex items-center justify-center gap-2 transition-all ios-press"
            style={{ backgroundColor: 'var(--ios-fill)' }}
          >
            <Wand2 size={15} className="text-indigo-500" />
            <span>{loadingDemo ? 'Menyiapkan Demo...' : 'Coba Mode Demo (Tanpa Login)'}</span>
          </button>

          {/* Feature Highlights */}
          <div className="pt-3 border-t grid grid-cols-3 gap-2 text-center" style={{ borderColor: 'var(--ios-separator)' }}>
            <div className="space-y-1">
              <MailCheck size={16} className="mx-auto text-blue-500" />
              <div className="text-[11px] font-semibold">Auto Real-Time</div>
            </div>
            <div className="space-y-1">
              <PieChart size={16} className="mx-auto text-purple-500" />
              <div className="text-[11px] font-semibold">Alokasi 50/30/20</div>
            </div>
            <div className="space-y-1">
              <ShieldCheck size={16} className="mx-auto text-emerald-500" />
              <div className="text-[11px] font-semibold">Privat &amp; Aman</div>
            </div>
          </div>

          {/* Owner Setup Drawer (Only shown when server Google OAuth isn't configured yet) */}
          {!googleOAuthReady && (
            <div className="pt-2 border-t" style={{ borderColor: 'var(--ios-separator)' }}>
              <button
                type="button"
                onClick={() => setShowOwnerSetup(!showOwnerSetup)}
                className="w-full flex items-center justify-between text-[12px] font-semibold text-amber-600 dark:text-amber-400"
              >
                <span>Pemilik server? Aktifkan Google Sign-In di sini</span>
                {showOwnerSetup ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {showOwnerSetup && (
                <div className="mt-3 space-y-2.5 text-[12px]" style={{ color: 'var(--ios-text-secondary)' }}>
                  <p>
                    Agar semua pengguna bisa 1-klik <strong>Sign in with Google</strong>, upload file{' '}
                    <code>client_secret_...json</code> dari Google Cloud Console (atau isi <code>GOOGLE_CLIENT_ID</code> &amp;{' '}
                    <code>GOOGLE_CLIENT_SECRET</code> di server cloud).
                  </p>
                  <div className="flex items-center gap-1.5">
                    <code
                      className="flex-1 px-2 py-1.5 rounded-lg text-[10px] font-mono truncate border"
                      style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
                    >
                      {redirectUri}
                    </code>
                    <button
                      type="button"
                      onClick={copyUri}
                      className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-500/12 text-blue-500 flex items-center gap-1"
                    >
                      {copied ? <Check size={11} /> : <Copy size={11} />}
                      {copied ? 'Disalin' : 'Salin URI'}
                    </button>
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleUploadJson}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full py-2.5 rounded-xl bg-[#007AFF] text-white font-semibold text-[12px] flex items-center justify-center gap-2 ios-press"
                  >
                    <Upload size={14} /> Upload JSON Google OAuth Client
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer with Privacy & Terms (Required for Google OAuth Verification) */}
      <footer className="max-w-5xl w-full mx-auto text-center text-[12px] space-x-4" style={{ color: 'var(--ios-text-tertiary)' }}>
        <span>FinTrack AI · Multi-User Cloud PWA</span>
        <a href="/privacy" className="hover:underline">Kebijakan Privasi</a>
        <a href="/terms" className="hover:underline">Ketentuan Layanan</a>
      </footer>
    </div>
  );
}
