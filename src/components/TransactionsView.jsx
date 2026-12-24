import React, { useState, useEffect, useMemo } from 'react';
import { Search, Plus, Download, Mail } from 'lucide-react';
import { api } from '../utils/api.js';
import { CategoryIconBadge, BankBadge } from './IconBadge.jsx';
import { formatRp, formatTime, getDateGroupLabel } from '../utils/format.js';

export default function TransactionsView({
  categories = [],
  accounts = [],
  refreshKey,
  onOpenNewTx,
  onSelectTx,
}) {
  const [search, setSearch] = useState('');
  const [account, setAccount] = useState('all');
  const [type, setType] = useState('all');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    transactions: [],
    summary: { total_count: 0, total_income: 0, total_expense: 0 },
  });

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.getTransactions({
          search,
          account,
          type,
          category,
          limit: '300',
        });
        if (active) setData(res);
      } finally {
        if (active) setLoading(false);
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, account, type, category, refreshKey]);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const tx of data.transactions) {
      const label = getDateGroupLabel(tx.occurred_at);
      if (!map.has(label)) {
        map.set(label, { label, items: [], net: 0 });
      }
      const g = map.get(label);
      g.items.push(tx);
      if (tx.type === 'income') g.net += Number(tx.amount);
      if (tx.type === 'expense') g.net -= Number(tx.amount);
    }
    return Array.from(map.values());
  }, [data.transactions]);

  return (
    <div className="space-y-5 animate-ios-in">
      {/* Liquid Glass Search & Pill Filter Bar */}
      <div className="ios-card p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari merchant, kantong Jago, atau catatan..."
              className="w-full pl-11 pr-4 py-2.5 rounded-full text-[14px] ios-input"
            />
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/api/export/csv"
              className="px-4 py-2.5 rounded-full text-[13px] font-semibold flex items-center gap-1.5 liquid-btn-glass ios-press"
            >
              <Download size={15} /> CSV
            </a>
            <button
              onClick={onOpenNewTx}
              className="px-4 py-2.5 rounded-full text-[13px] font-bold liquid-btn-primary flex items-center gap-1.5 ios-press"
            >
              <Plus size={15} strokeWidth={2.5} /> Catat
            </button>
          </div>
        </div>

        {/* Smooth Sliding Type Filter Pills (Image 6) */}
        <div className="flex flex-wrap items-center gap-2.5">
          {(() => {
            const typeTabs = [
              { id: 'all', label: 'Semua' },
              { id: 'expense', label: 'Pengeluaran' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'transfer', label: 'Transfer' },
            ];
            const activeTypeIdx = Math.max(0, typeTabs.findIndex((t) => t.id === type));
            return (
              <div className="relative ios-segmented grid grid-cols-4 p-1 w-full sm:w-[370px] select-none">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full ios-segmented-active"
                  style={{
                    width: 'calc((100% - 8px) / 4)',
                    transform: `translateX(${activeTypeIdx * 100}%)`,
                    transition: 'transform 360ms cubic-bezier(0.32, 0.72, 0, 1)',
                  }}
                />
                {typeTabs.map((t) => {
                  const active = type === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setType(t.id)}
                      className={`relative z-10 py-1.5 px-2 rounded-full text-[12px] font-bold transition-colors duration-200 ${
                        active ? 'text-white' : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            );
          })()}

          <select
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            className="px-3.5 py-2 rounded-full text-[12px] font-semibold ios-input"
          >
            <option value="all">Semua Rekening</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3.5 py-2 rounded-full text-[12px] font-semibold ios-input"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-[12px] tabular-nums" style={{ borderColor: 'var(--ios-separator)' }}>
          <span style={{ color: 'var(--ios-text-tertiary)' }}>
            {data.summary.total_count} transaksi ditemukan
          </span>
          <div className="flex items-center gap-3">
            <span className="font-bold text-[#34D399]">+{formatRp(data.summary.total_income)}</span>
            <span className="font-bold text-[#F87171]">-{formatRp(data.summary.total_expense)}</span>
          </div>
        </div>
      </div>

      {/* Floating Separated Transaction Pill Cards (Image 3 style) */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-20 tx-pill-card animate-pulse" />
          <div className="h-20 tx-pill-card animate-pulse" />
          <div className="h-20 tx-pill-card animate-pulse" />
        </div>
      ) : grouped.length === 0 ? (
        <div className="ios-card p-12 text-center space-y-2">
          <div className="text-[15px] font-bold">Tidak ada transaksi ditemukan</div>
          <p className="text-[13px]" style={{ color: 'var(--ios-text-tertiary)' }}>
            Coba ubah kata kunci pencarian atau sinkronkan Gmail kamu.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <div key={group.label} className="space-y-2.5">
              <div className="flex items-center justify-between px-2">
                <span className="text-[13px] font-bold" style={{ color: 'var(--ios-text-secondary)' }}>
                  {group.label}
                </span>
                <span
                  className={`text-[12px] font-bold tabular-nums ${
                    group.net >= 0 ? 'text-[#34D399]' : 'text-[var(--ios-text-tertiary)]'
                  }`}
                >
                  {formatRp(group.net, true)}
                </span>
              </div>

              <div className="space-y-2.5">
                {group.items.map((tx) => (
                  <button
                    key={tx.id}
                    onClick={() => onSelectTx(tx)}
                    className="w-full p-3.5 sm:p-4 tx-pill-card flex items-center justify-between gap-2.5 sm:gap-3 text-left ios-press"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIconBadge icon={tx.category_icon} color={tx.category_color} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13.5px] sm:text-[14.5px] font-bold truncate">{tx.merchant}</span>
                          {!tx.is_manual && (
                            <span title="Terdeteksi otomatis dari Gmail" className="text-[#A88DFC] shrink-0">
                              <Mail size={12} />
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <BankBadge bankSource={tx.bank_source} size="xs" />
                          <span className="text-[11px] sm:text-[11.5px] truncate" style={{ color: 'var(--ios-text-tertiary)' }}>
                            {tx.category_name}
                            {tx.pocket_name ? ` · ${tx.pocket_name}` : ''}
                            {` · ${formatTime(tx.occurred_at)}`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-[13.5px] sm:text-[14.5px] font-extrabold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-[#34D399]'
                            : tx.type === 'transfer'
                            ? 'text-neutral-400'
                            : ''
                        }`}
                      >
                        {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                        {formatRp(tx.amount)}
                      </div>
                      <div className="text-[10.5px] sm:text-[11px] mt-0.5" style={{ color: 'var(--ios-text-tertiary)' }}>
                        {tx.payment_method || (tx.is_manual ? 'Manual' : 'Gmail')}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
