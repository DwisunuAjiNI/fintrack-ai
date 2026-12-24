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
    <div
      className="min-h-screen flex flex-col justify-between px-4 py-8 sm:py-12 relative overflow-hidden text-white"
      style={{
        background: 'linear-gradient(160deg, #1A28E2 0%, #1F2EE8 55%, #121DB4 100%)',
      }}
    >
      {/* Stylized 3D Globe Glow Accent (matching video onboarding) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-20 -right-24 w-[360px] h-[360px] sm:w-[460px] sm:h-[460px] rounded-full opacity-90 shadow-2xl"
          style={{
            background:
              'radial-gradient(circle at 35% 35%, #7DD3FC 0%, #38BDF8 35%, #0284C7 70%, #1D4ED8 100%)',
            boxShadow: '0 0 90px rgba(96, 165, 250, 0.45)',
          }}
        >
          <div
            className="absolute top-12 left-10 w-36 h-28 rounded-[48%] opacity-90"
            style={{ background: 'linear-gradient(135deg, #BEF264, #4ADE80, #16A34A)' }}
          />
          <div
            className="absolute bottom-14 right-14 w-44 h-32 rounded-[45%] opacity-90"
            style={{ background: 'linear-gradient(135deg, #4ADE80, #16A34A)' }}
          />
          <div className="absolute top-1/2 -left-6 w-24 h-10 rounded-full bg-white/90 blur-[1px]" />
          <div className="absolute bottom-12 left-16 w-20 h-8 rounded-full bg-white/85 blur-[1px]" />
        </div>
      </div>

      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="FinTrack AI" className="w-9 h-9 rounded-[11px] shadow-sm" />
          <span className="text-[19px] font-extrabold tracking-tight text-white">FinTrack AI</span>
        </div>

        <button
          onClick={onOpenInstall}
          className="px-3.5 py-2 rounded-full text-[12px] font-semibold border border-white/30 bg-white/15 hover:bg-white/25 text-white backdrop-blur-md flex items-center gap-1.5 ios-press"
        >
          <Download size={14} className="text-white" />
          Download Aplikasi
        </button>
      </div>

      {/* Main Hero & Auth Card */}
      <div className="max-w-md w-full mx-auto my-8 space-y-6 animate-ios-in relative z-10">
        <div className="text-left space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white/15 text-white border border-white/25 backdrop-blur-md">
            <Sparkles size={12} /> AI Finance Agent · Jago, Livin&apos;, BCA, BNI &amp; BSI
          </div>
          <h1 className="text-[36px] sm:text-[42px] font-extrabold tracking-tight leading-[1.08] text-white">
            Smart Finance for Everyday Life.
          </h1>
          <p className="text-[14px] leading-relaxed text-white/80">
            Pantau pemasukan &amp; pengeluaran Bank Jago, Livin&apos;, BCA, BNI, dan BSI secara otomatis di Android, iPhone, &amp; Laptop.
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-[26px] p-5 space-y-3 bg-white/12 backdrop-blur-xl border border-white/25 shadow-2xl">
          <button
            type="button"
            onClick={handleGoogleClick}
            className="w-full py-3.5 px-5 rounded-full text-[15px] font-bold shadow-lg hover:bg-white/95 transition-all flex items-center justify-center gap-3 ios-press bg-white text-[#1F2EE8]"
          >
            <GoogleLogo />
            <span>Sign in with Google</span>
          </button>

          <button
            type="button"
            onClick={handleDemoClick}
            disabled={loadingDemo}
            className="w-full py-3 px-5 rounded-full text-[14px] font-semibold flex items-center justify-center gap-2 transition-all ios-press bg-white/15 hover:bg-white/25 text-white border border-white/35"
          >
            <Wand2 size={15} className="text-white" />
            <span>{loadingDemo ? 'Menyiapkan Demo...' : 'Coba Mode Demo (Tanpa Login)'}</span>
          </button>

          {/* Feature Highlights */}
          <div className="pt-3 border-t border-white/20 grid grid-cols-3 gap-2 text-center text-white/90">
            <div className="space-y-1">
              <MailCheck size={16} className="mx-auto text-white" />
              <div className="text-[11px] font-semibold">Auto Real-Time</div>
            </div>
            <div className="space-y-1">
              <PieChart size={16} className="mx-auto text-white" />
              <div className="text-[11px] font-semibold">Alokasi 50/30/20</div>
            </div>
            <div className="space-y-1">
              <ShieldCheck size={16} className="mx-auto text-white" />
              <div className="text-[11px] font-semibold">Privat &amp; Aman</div>
            </div>
          </div>

          {/* Owner Setup Drawer (Only shown when server Google OAuth isn't configured yet) */}
          {!googleOAuthReady && (
            <div className="pt-2 border-t border-white/20">
              <button
                type="button"
                onClick={() => setShowOwnerSetup(!showOwnerSetup)}
                className="w-full flex items-center justify-between text-[12px] font-semibold text-amber-200"
              >
                <span>Pemilik server? Aktifkan Google Sign-In di sini</span>
                {showOwnerSetup ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {showOwnerSetup && (
                <div className="mt-3 space-y-2.5 text-[12px] text-white/85">
                  <p>
                    Agar semua pengguna bisa 1-klik <strong>Sign in with Google</strong>, upload file{' '}
                    <code>client_secret_...json</code> dari Google Cloud Console (atau isi <code>GOOGLE_CLIENT_ID</code> &amp;{' '}
                    <code>GOOGLE_CLIENT_SECRET</code> di server cloud).
                  </p>
                  <div className="flex items-center gap-1.5">
                    <code className="flex-1 px-2 py-1.5 rounded-lg text-[10px] font-mono truncate border border-white/25 bg-black/20 text-white">
                      {redirectUri}
                    </code>
                    <button
                      type="button"
                      onClick={copyUri}
                      className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-white text-[#1F2EE8] flex items-center gap-1"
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
                    className="w-full py-2.5 rounded-full bg-white text-[#1F2EE8] font-bold text-[12px] flex items-center justify-center gap-2 ios-press"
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
      <footer className="max-w-5xl w-full mx-auto text-center text-[12px] space-x-4 text-white/70 relative z-10">
        <span>FinTrack AI · Multi-User Cloud PWA</span>
        <a href="/privacy" className="hover:underline text-white">Kebijakan Privasi</a>
        <a href="/terms" className="hover:underline text-white">Ketentuan Layanan</a>
      </footer>
    </div>
  );
}
