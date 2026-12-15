import React, { useState, useEffect } from 'react';
import { X, Trash2, Sparkles, Mail, Check, Calendar, CreditCard } from 'lucide-react';
import { CategoryIconBadge, BankBadge } from './IconBadge.jsx';
import { formatFullDateTime, toInputDate } from '../utils/format.js';

export default function TransactionModal({
  open,
  transaction, // null when creating new
  categories = [],
  accounts = [],
  onClose,
  onSave,
  onDelete,
}) {
  const isEdit = Boolean(transaction);
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [accountId, setAccountId] = useState('bank_jago');
  const [categoryId, setCategoryId] = useState('food');
  const [dateStr, setDateStr] = useState(toInputDate());
  const [learnRule, setLearnRule] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (transaction) {
      setType(transaction.type || 'expense');
      setAmount(String(Math.round(transaction.amount || 0)));
      setMerchant(transaction.merchant || '');
      setDescription(transaction.description || '');
      setAccountId(transaction.account_id || 'bank_jago');
      setCategoryId(transaction.category_id || 'food');
      setDateStr(toInputDate(transaction.occurred_at));
      setLearnRule(true);
    } else {
      setType('expense');
      setAmount('');
      setMerchant('');
      setDescription('');
      setAccountId('bank_jago');
      setCategoryId('food');
      setDateStr(toInputDate());
      setLearnRule(false);
    }
  }, [open, transaction]);

  const filteredCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!filteredCategories.some((c) => c.id === categoryId) && filteredCategories[0]) {
      setCategoryId(filteredCategories[0].id);
    }
  }, [type, categories]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const numeric = Number(String(amount).replace(/[^0-9]/g, ''));
    if (!numeric || !merchant.trim()) return;
    setSaving(true);
    try {
      const occurred_at =
        isEdit && transaction.occurred_at && toInputDate(transaction.occurred_at) === dateStr
          ? transaction.occurred_at
          : new Date(`${dateStr}T12:00:00`).toISOString();

      await onSave({
        id: transaction?.id,
        type,
        amount: numeric,
        merchant: merchant.trim(),
        description: description.trim(),
        account_id: accountId,
        category_id: categoryId,
        occurred_at,
        learn_rule: isEdit ? learnRule : false,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm animate-ios-in">
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] shadow-2xl border"
        style={{ backgroundColor: 'var(--ios-card)', borderColor: 'var(--ios-border)' }}
      >
        {/* Top handle (iPhone sheet feel) */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="w-10 h-1.5 rounded-full bg-neutral-400/40" />
        </div>

        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b sticky top-0 z-10 ios-glass"
          style={{ borderColor: 'var(--ios-separator)' }}
        >
          <div>
            <h3 className="text-[17px] font-bold tracking-tight">
              {isEdit ? 'Detail & Edit Transaksi' : 'Catat Transaksi Baru'}
            </h3>
            {isEdit && (
              <div className="flex items-center gap-2 mt-0.5">
                <BankBadge bankSource={transaction.bank_source} size="xs" />
                <span className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                  {formatFullDateTime(transaction.occurred_at)}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center ios-press"
            style={{ backgroundColor: 'var(--ios-fill)' }}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Segmented Type Selector */}
          <div className="ios-segmented grid grid-cols-3 gap-1">
            {[
              { id: 'expense', label: 'Pengeluaran' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'transfer', label: 'Transfer' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setType(item.id)}
                className={`py-2 text-[13px] font-semibold rounded-[9px] transition-all ${
                  type === item.id ? 'ios-segmented-active' : 'opacity-65 hover:opacity-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Big Apple Wallet-style Amount Input */}
          <div className="text-center py-2">
            <label className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ios-text-tertiary)' }}>
              Nominal (Rupiah)
            </label>
            <div className="mt-1 flex items-center justify-center gap-1.5">
              <span
                className="text-2xl font-bold"
                style={{
                  color:
                    type === 'income'
                      ? 'var(--ios-green)'
                      : type === 'expense'
                      ? 'var(--ios-red)'
                      : 'var(--ios-text-secondary)',
                }}
              >
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="0"
                value={amount ? Number(String(amount).replace(/[^0-9]/g, '')).toLocaleString('id-ID') : ''}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-48 text-center text-3xl font-extrabold tracking-tight tabular-nums bg-transparent border-b-2 border-transparent focus:border-blue-500 focus:outline-none py-1"
              />
            </div>
          </div>

          {/* Merchant & Account & Date */}
          <div className="space-y-3">
            <div>
              <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--ios-text-secondary)' }}>
                Merchant / Sumber
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Kopi Kenangan, Indomaret, Gaji Bulanan..."
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl text-[14px] ios-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1.5 text-[12px] font-semibold mb-1.5" style={{ color: 'var(--ios-text-secondary)' }}>
                  <CreditCard size={13} /> Rekening
                </label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl text-[14px] ios-input"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-[12px] font-semibold mb-1.5" style={{ color: 'var(--ios-text-secondary)' }}>
                  <Calendar size={13} /> Tanggal
                </label>
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl text-[14px] ios-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1.5" style={{ color: 'var(--ios-text-secondary)' }}>
                Catatan / Keterangan
              </label>
              <input
                type="text"
                placeholder="Opsional..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl text-[14px] ios-input"
              />
            </div>
          </div>

          {/* Category Picker Grid */}
          <div>
            <label className="block text-[12px] font-semibold mb-2" style={{ color: 'var(--ios-text-secondary)' }}>
              Kategori & Alokasi
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-1">
              {filteredCategories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border text-center transition-all ios-press ${
                      selected
                        ? 'border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/30'
                        : 'border-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <CategoryIconBadge icon={cat.icon} color={cat.color} size="sm" />
                    <span className="text-[11px] font-medium leading-tight line-clamp-2">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* AI Learning Switch when Editing */}
          {isEdit && (
            <div
              className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border"
              style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[10px] bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                  <Sparkles size={16} />
                </div>
                <div>
                  <div className="text-[13px] font-semibold">Ajari AI Agent</div>
                  <div className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                    Otomatis pakai kategori ini jika email dari &ldquo;{merchant || 'merchant ini'}&rdquo; masuk lagi
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLearnRule(!learnRule)}
                className={`w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
                  learnRule ? 'bg-[#34C759]' : 'bg-neutral-400/40'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                    learnRule ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          )}

          {/* Original Gmail Metadata Viewer */}
          {isEdit && transaction.raw_email_subject && (
            <div
              className="p-3.5 rounded-2xl border space-y-1.5"
              style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-500">
                  <Mail size={12} /> Sumber Email Gmail
                </span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  AI Confidence {Math.round((transaction.ai_confidence || 1) * 100)}%
                </span>
              </div>
              <div className="text-[12px] font-semibold">{transaction.raw_email_subject}</div>
              {transaction.raw_email_snippet && (
                <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: 'var(--ios-text-secondary)' }}>
                  {transaction.raw_email_snippet}
                </p>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-1">
            {isEdit && (
              <button
                type="button"
                onClick={async () => {
                  await onDelete(transaction.id);
                  onClose();
                }}
                className="px-4 py-3 rounded-2xl text-[14px] font-semibold text-red-500 bg-red-500/10 hover:bg-red-500/15 flex items-center gap-1.5 ios-press"
              >
                <Trash2 size={16} /> Hapus
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3 rounded-2xl text-[15px] font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-60 flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 ios-press"
            >
              <Check size={17} strokeWidth={2.5} />
              {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
