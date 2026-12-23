import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  RefreshCw,
  Mail,
  Trash2,
  CheckCircle2,
  XCircle,
  Wand2,
  FileText,
  Clock,
} from 'lucide-react';
import { api } from '../utils/api.js';
import { formatFullDateTime, formatRp } from '../utils/format.js';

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
  gmailConfigured,
  geminiConfigured,
  syncing,
  onSyncGmail,
  onRunDemo,
  onDataChanged,
  onToast,
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [logs, setLogs] = useState([]);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [parsingEmail, setParsingEmail] = useState(false);
  const chatEndRef = useRef(null);

  async function loadAgentData() {
    const [chatRes, logRes] = await Promise.all([api.getChatHistory(), api.getSyncLogs()]);
    setMessages(chatRes.messages || []);
    setLogs(logRes.logs || []);
  }

  useEffect(() => {
    loadAgentData();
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

  async function handleParseEmail(e) {
    e.preventDefault();
    if (!emailBody.trim() && !emailSubject.trim()) return;
    setParsingEmail(true);
    try {
      const res = await api.parseEmail({
        subject: emailSubject,
        text: emailBody,
      });
      if (res.ok) {
        onToast(
          res.duplicate
            ? 'Transaksi ini sudah tercatat sebelumnya (duplikat dihindari).'
            : `AI Agent mengekstrak: ${res.transaction.merchant} (${formatRp(res.transaction.amount)}) — ${res.transaction.bank_source}!`,
          'success'
        );
        setEmailSubject('');
        setEmailBody('');
        onDataChanged();
        loadAgentData();
      }
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setParsingEmail(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 animate-ios-in">
      {/* Left 2 Cols: iMessage-style AI Finance Assistant */}
      <div className="ios-card xl:col-span-2 flex flex-col h-[74vh] min-h-[540px] overflow-hidden">
        {/* Chat Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between ios-glass"
          style={{ borderColor: 'var(--ios-separator)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#007AFF] via-[#5856D6] to-[#AF52DE] text-white flex items-center justify-center shadow-md">
              <Sparkles size={19} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[16px] font-bold tracking-tight">FinTrack AI Agent</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  {geminiConfigured ? 'Gemini Flash + SQLite' : 'Smart Local AI'}
                </span>
              </div>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Tanya apa saja soal pengeluaran, pemasukan, Bank Jago, Livin&apos;, atau alokasi
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <button
              onClick={handleClearChat}
              className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-neutral-500"
              title="Bersihkan riwayat chat"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
              <div className="w-14 h-14 rounded-[18px] bg-gradient-to-br from-blue-500/15 to-purple-500/15 text-blue-500 flex items-center justify-center">
                <Sparkles size={26} />
              </div>
              <div>
                <h4 className="text-[17px] font-bold tracking-tight">Halo! Aku AI Agent Keuanganmu</h4>
                <p className="text-[13px] mt-1" style={{ color: 'var(--ios-text-secondary)' }}>
                  Aku terhubung langsung ke database SQLite transaksimu. Coba pilih pertanyaan cepat di bawah ini:
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => handleSend(s)}
                    className="px-3.5 py-2 rounded-full text-[12px] font-semibold border hover:border-blue-500/50 transition-all ios-press"
                    style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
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
                  className={`max-w-[85%] px-4 py-3 text-[14px] ${
                    isUser
                      ? 'bg-[#007AFF] text-white rounded-[20px] rounded-br-[6px] shadow-sm'
                      : 'rounded-[20px] rounded-bl-[6px] border'
                  }`}
                  style={
                    !isUser
                      ? { backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }
                      : undefined
                  }
                >
                  {isUser ? m.content : renderMarkdownBold(m.content)}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex justify-start">
              <div
                className="px-4 py-3 rounded-[20px] rounded-bl-[6px] border text-[13px] flex items-center gap-2"
                style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
              >
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:120ms]" />
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:240ms]" />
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
                  className="px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border hover:border-blue-500/40"
                  style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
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
              placeholder="Tanya keuanganmu, mis: Pengeluaran kopi bulan ini berapa?"
              className="flex-1 px-4 py-3 rounded-full text-[14px] ios-input"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="w-11 h-11 rounded-full bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-40 text-white flex items-center justify-center shadow-md shadow-blue-500/20 ios-press shrink-0"
            >
              <Send size={17} />
            </button>
          </form>
        </div>
      </div>

      {/* Right Col: Gmail Auto-Tracker Control & Email Paste Parser */}
      <div className="space-y-4">
        {/* Gmail Sync Control */}
        <div className="ios-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[11px] bg-blue-500/15 text-blue-500 flex items-center justify-center">
                <Mail size={18} />
              </div>
              <div>
                <h4 className="text-[15px] font-bold">Gmail Auto-Scanner</h4>
                <p className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                  Bank Jago &amp; Livin&apos; by Mandiri
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                gmailConfigured
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              }`}
            >
              {gmailConfigured ? 'Terhubung' : 'Belum Setup'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onSyncGmail}
              disabled={syncing}
              className="py-2.5 px-3 rounded-2xl text-[12px] font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-50 flex items-center justify-center gap-1.5 ios-press"
            >
              <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
              Sync Gmail
            </button>
            <button
              onClick={onRunDemo}
              disabled={syncing}
              className="py-2.5 px-3 rounded-2xl text-[12px] font-semibold border flex items-center justify-center gap-1.5 ios-press"
              style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
            >
              <Wand2 size={14} className="text-purple-500" />
              Simulasi Demo
            </button>
          </div>
        </div>

        {/* Direct Paste Bank Email Tester */}
        <div className="ios-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-indigo-500" />
            <h4 className="text-[14px] font-bold">Impor / Tes Email Bank</h4>
          </div>
          <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
            Paste isi email notifikasi dari Bank Jago atau Livin&apos; untuk langsung diekstrak oleh AI Agent ke database.
          </p>
          <form onSubmit={handleParseEmail} className="space-y-2.5">
            <input
              type="text"
              placeholder="Subjek email (mis: Pembayaran QRIS berhasil - Bank Jago)"
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-[12px] ios-input"
            />
            <textarea
              rows={3}
              placeholder="Paste teks email notifikasi di sini (termasuk Merchant & Rp)..."
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-[12px] ios-input resize-none"
            />
            <button
              type="submit"
              disabled={parsingEmail}
              className="w-full py-2.5 rounded-xl text-[12px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white ios-press"
            >
              {parsingEmail ? 'Mengekstrak...' : 'Ekstrak & Simpan Transaksi'}
            </button>
          </form>
        </div>

        {/* Sync History Logs */}
        <div className="ios-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Clock size={15} className="text-neutral-500" />
            <h4 className="text-[14px] font-bold">Riwayat Sinkronisasi</h4>
          </div>

          {logs.length === 0 ? (
            <div className="text-[12px] py-3" style={{ color: 'var(--ios-text-tertiary)' }}>
              Belum ada aktivitas sinkronisasi.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
              {logs.slice(0, 8).map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl border text-[11px] space-y-1"
                  style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1">
                      {log.status === 'success' ? (
                        <CheckCircle2 size={12} className="text-emerald-500" />
                      ) : (
                        <XCircle size={12} className="text-red-500" />
                      )}
                      {log.mode === 'demo_sync'
                        ? 'Simulasi Demo'
                        : log.mode === 'phone_webhook'
                        ? 'Notifikasi HP'
                        : log.mode === 'auto_cron'
                        ? 'Auto-Sync'
                        : 'Gmail Sync'}
                    </span>
                    <span style={{ color: 'var(--ios-text-tertiary)' }}>
                      {formatFullDateTime(log.finished_at)}
                    </span>
                  </div>
                  <p style={{ color: 'var(--ios-text-secondary)' }}>{log.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
