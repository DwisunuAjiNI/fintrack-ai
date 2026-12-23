import React from 'react';
import { X, Download, Smartphone, Share, PlusSquare, Laptop } from 'lucide-react';

export default function InstallModal({ open, deferredPrompt, onInstallPrompt, onClose }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-sm animate-ios-in">
      <div
        className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] p-5 border shadow-2xl space-y-4"
        style={{ backgroundColor: 'var(--ios-card)', borderColor: 'var(--ios-border)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="FinTrack AI" className="w-11 h-11 rounded-[13px] shadow-md" />
            <div>
              <h3 className="text-[17px] font-bold tracking-tight">Install FinTrack AI</h3>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Buka full-screen seperti aplikasi native
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center ios-press"
            style={{ backgroundColor: 'var(--ios-fill)' }}
          >
            <X size={16} />
          </button>
        </div>

        {deferredPrompt && (
          <button
            onClick={onInstallPrompt}
            className="w-full py-3 rounded-2xl text-[15px] font-bold text-white bg-[#007AFF] hover:bg-[#0066D6] flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 ios-press"
          >
            <Download size={18} /> Install Web App Sekarang
          </button>
        )}

        <a
          href="https://github.com/DwisunuAjiNI/fintrack-ai/releases/latest"
          target="_blank"
          rel="noreferrer"
          className="w-full py-3 rounded-2xl text-[14px] font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-95 flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 ios-press"
        >
          <Smartphone size={17} /> Download APK Android (Auto-Baca Notifikasi)
        </a>

        <div className="space-y-3 text-[13px]">
          <div
            className="p-3.5 rounded-2xl border space-y-1.5"
            style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
          >
            <div className="font-bold flex items-center gap-2">
              <Smartphone size={15} className="text-blue-500" /> iPhone / iPad (Safari)
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[12px]" style={{ color: 'var(--ios-text-secondary)' }}>
              <li>
                Ketuk tombol <strong>Share</strong> <Share size={12} className="inline mx-0.5 text-blue-500" /> di bagian bawah Safari.
              </li>
              <li>
                Pilih <strong>Add to Home Screen</strong> <PlusSquare size={12} className="inline mx-0.5 text-blue-500" />.
              </li>
              <li>Ketuk <strong>Add</strong> — ikon FinTrack AI langsung muncul di Home Screen!</li>
            </ol>
          </div>

          <div
            className="p-3.5 rounded-2xl border space-y-1.5"
            style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
          >
            <div className="font-bold flex items-center gap-2">
              <Laptop size={15} className="text-emerald-500" /> Android, Windows &amp; Mac (Chrome / Edge)
            </div>
            <p className="text-[12px]" style={{ color: 'var(--ios-text-secondary)' }}>
              Klik ikon <strong>Install / Download</strong> di kanan address bar browser (atau menu ⋮ → <em>Install FinTrack AI</em>).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
