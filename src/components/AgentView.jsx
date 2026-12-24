import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Send, Trash2 } from 'lucide-react';
import { api } from '../utils/api.js';

const SUGGESTIONS = [
  'Pengeluaran terbesar bulan ini apa?',
  'Alokasi gajiku udah sehat belum?',
  "Bandingkan pengeluaran Bank Jago vs Livin'",
  'Ringkasan pengeluaran minggu ini',
  'Kenapa aku boros dan gimana hematnya?',
];

function renderMarkdownBold(text) {
  return String(text || '')
    .split('\n')
    .map((line, idx) => {
      const parts = line.split(/(\*\*.*?\*\*)/g);
      return (
        <div key={idx} className={line === '' ? 'h-2' : 'leading-relaxed'}>
          {parts.map((part, i) =>
            part.startsWith('**') && part.endsWith('**') ? (
              <strong key={i} className="font-semibold">
                {part.slice(2, -2)}
              </strong>
            ) : (
              <span key={i}>{part}</span>
            )
          )}
        </div>
      );
    });
}

export default function AgentView({
  geminiConfigured,
  syncing,
  onDataChanged,
  onToast,
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    api
      .getChatHistory()
      .then((chatRes) => setMessages(chatRes.messages || []))
      .catch(() => {});
  }, [syncing]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function handleSend(promptText) {
    const q = (promptText ?? input).trim();
    if (!q || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: 'user', content: q }]);
    setSending(true);
    try {
      const res = await api.sendChat(q);
      setMessages((prev) => [...prev, { id: `ai-${Date.now()}`, role: 'assistant', content: res.reply }]);
      if (res.created_transaction) {
        onDataChanged();
      }
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  }

  async function handleClearChat() {
    await api.clearChat();
    setMessages([]);
  }

  return (
    <div className="max-w-4xl mx-auto animate-ios-in">
      <div className="ios-card flex flex-col h-[76vh] min-h-[540px] overflow-hidden">
        {/* Liquid Glass Chat Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between ios-glass"
          style={{ borderColor: 'var(--ios-separator)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl liquid-btn-primary text-white flex items-center justify-center">
              <Sparkles size={19} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[16px] font-bold tracking-tight">FinTrack AI Agent</h3>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                  {geminiConfigured ? 'Gemini Flash + SQLite' : 'Smart Local AI'}
                </span>
              </div>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Tanya kondisi keuangan atau catat transaksi cepat lewat chat
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <button
              onClick={handleClearChat}
              className="w-9 h-9 rounded-full liquid-btn-glass flex items-center justify-center ios-press"
              title="Bersihkan riwayat chat"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl liquid-btn-primary text-white flex items-center justify-center">
                <Sparkles size={26} />
              </div>
              <div>
                <h4 className="text-[17px] font-bold tracking-tight">Halo! Aku AI Agent Keuanganmu</h4>
                <p className="text-[13px] mt-1" style={{ color: 'var(--ios-text-secondary)' }}>
                  Aku terhubung langsung ke database transaksimu. Pilih pertanyaan cepat di bawah ini:
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => handleSend(s)}
                    className="px-3.5 py-2 rounded-full text-[12px] font-semibold liquid-btn-glass ios-press"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[84%] px-4 py-3 text-[14px] ${
                    isUser
                      ? 'liquid-btn-primary text-white rounded-[22px] rounded-br-[6px]'
                      : 'tx-pill-card rounded-[22px] rounded-bl-[6px]'
                  }`}
                >
                  {isUser ? m.content : renderMarkdownBold(m.content)}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex justify-start">
              <div className="tx-pill-card px-4 py-3 rounded-[22px] rounded-bl-[6px] text-[13px] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#9A7BFF] animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-[#9A7BFF] animate-bounce [animation-delay:120ms]" />
                <span className="w-2 h-2 rounded-full bg-[#9A7BFF] animate-bounce [animation-delay:240ms]" />
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Quick Chips + Input Bar */}
        <div className="p-3.5 border-t space-y-2.5" style={{ borderColor: 'var(--ios-separator)' }}>
          {messages.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {SUGGESTIONS.slice(0, 3).map((s) => (
                <button
                  key={s}
                  onClick={() => handleSend(s)}
                  className="px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap liquid-btn-glass ios-press"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanya keuanganmu atau ketik 'beli kopi 38rb jago'..."
              className="flex-1 px-4 py-3 rounded-full text-[14px] ios-input"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="w-11 h-11 rounded-full liquid-btn-primary disabled:opacity-40 text-white flex items-center justify-center ios-press shrink-0"
            >
              <Send size={17} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
