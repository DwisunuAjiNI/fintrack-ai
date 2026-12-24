import React, { useState } from 'react';
import { Globe, Check, ArrowRight } from 'lucide-react';

const LANGUAGES = [
  {
    id: 'id',
    name: 'Bahasa Indonesia',
    native: 'Indonesia',
    flag: '🇮🇩',
    desc: 'Antarmuka & AI Agent berbahasa Indonesia',
  },
  {
    id: 'en',
    name: 'English',
    native: 'International',
    flag: '🇬🇧',
    desc: 'English interface & AI Agent responses',
  },
];

export default function LanguagePickerModal({ initialLang = 'id', onSelect }) {
  const [selected, setSelected] = useState(initialLang || 'id');
  const [saving, setSaving] = useState(false);

  async function handleConfirm() {
    setSaving(true);
    try {
      await onSelect(selected);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="liquid-ambient" />

      <div className="ios-card max-w-md w-full p-6 sm:p-7 space-y-6 animate-ios-in">
        <div className="text-center space-y-2.5">
          <div className="w-14 h-14 rounded-2xl liquid-btn-primary text-white mx-auto flex items-center justify-center shadow-lg">
            <Globe size={26} />
          </div>
          <h1 className="text-[22px] font-extrabold tracking-tight">
            {selected === 'en' ? 'Choose Your Language' : 'Pilih Bahasa Aplikasi'}
          </h1>
          <p className="text-[13px]" style={{ color: 'var(--ios-text-secondary)' }}>
            {selected === 'en'
              ? 'You can change this anytime later in Settings.'
              : 'Kamu bisa mengganti bahasa ini kapan saja di menu Pengaturan.'}
          </p>
        </div>

        <div className="space-y-3">
          {LANGUAGES.map((item) => {
            const active = selected === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                className={`w-full p-4 tx-pill-card flex items-center justify-between gap-3 text-left ios-press ${
                  active ? 'ring-2 ring-[#A88DFC]' : ''
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <span className="text-[28px] leading-none">{item.flag}</span>
                  <div>
                    <div className="text-[15px] font-bold">{item.name}</div>
                    <div className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                      {item.desc}
                    </div>
                  </div>
                </div>
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                    active ? 'liquid-btn-primary text-white' : 'border border-white/25'
                  }`}
                >
                  {active && <Check size={14} strokeWidth={3} />}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          disabled={saving}
          className="w-full py-3.5 px-5 rounded-full text-[15px] font-bold liquid-btn-primary flex items-center justify-center gap-2 ios-press"
        >
          <span>{selected === 'en' ? 'Continue' : 'Lanjutkan'}</span>
          <ArrowRight size={17} />
        </button>
      </div>
    </div>
  );
}
