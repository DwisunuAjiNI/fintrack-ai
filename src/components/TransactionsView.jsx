import React, { useState, useEffect, useMemo } from 'react';
import { Search, Plus, Download, Filter, Mail } from 'lucide-react';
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
  const [data, setData] = useState({ transactions: [], summary: { total_count: 0, total_income: 0, total_expense: 0 } });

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
    <div className="space-y-4 animate-ios-in">
      {/* Search & Filters Card */}
      <div className="ios-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          {/* iOS Search Bar */}
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-45" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari merchant, kantong Jago, catatan, atau subjek email..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl text-[14px] ios-input"
            />
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/api/export/csv"
              className="px-3.5 py-2.5 rounded-2xl text-[13px] font-semibold flex items-center gap-1.5 border ios-press"
              style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
            >
              <Download size={15} /> CSV
            </a>
            <button
              onClick={onOpenNewTx}
              className="px-4 py-2.5 rounded-2xl text-[13px] font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] flex items-center gap-1.5 shadow-md shadow-blue-500/20 ios-press"
            >
              <Plus size={15} strokeWidth={2.5} /> Catat
            </button>
          </div>
        </div>

        {/* Filter Pills Row */}
        <div className="flex flex-wrap items-center gap-2">
          <Filter size={14} className="opacity-45 mr-0.5" />
          <select
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-[12px] font-semibold ios-input"
          >
            <option value="all">Semua Rekening</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-[12px] font-semibold ios-input"
          >
            <option value="all">Semua Tipe</option>
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
            <option value="transfer">Transfer</option>
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-[12px] font-semibold ios-input"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="ml-auto flex items-center gap-3 text-[12px] tabular-nums">
            <span style={{ color: 'var(--ios-text-tertiary)' }}>
              {data.summary.total_count} transaksi
            </span>
            <span className="font-semibold text-[#24A148] dark:text-[#30D158]">
              +{formatRp(data.summary.total_income)}
            </span>
            <span className="font-semibold text-[#FF3B30]">
              -{formatRp(data.summary.total_expense)}
            </span>
          </div>
        </div>
      </div>

      {/* Date-Grouped iOS Inset Transaction List */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-24 ios-card animate-pulse" />
          <div className="h-36 ios-card animate-pulse" />
        </div>
      ) : grouped.length === 0 ? (
        <div className="ios-card p-12 text-center space-y-2">
          <div className="text-[15px] font-bold">Tidak ada transaksi ditemukan</div>
          <p className="text-[13px]" style={{ color: 'var(--ios-text-tertiary)' }}>
            Coba ubah kata kunci pencarian atau sinkronkan Gmail kamu.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => (
            <div key={group.label} className="space-y-1.5">
              <div className="flex items-center justify-between px-2">
                <span className="text-[13px] font-bold" style={{ color: 'var(--ios-text-secondary)' }}>
                  {group.label}
                </span>
                <span
                  className={`text-[12px] font-semibold tabular-nums ${
                    group.net >= 0 ? 'text-[#24A148] dark:text-[#30D158]' : 'text-[var(--ios-text-tertiary)]'
                  }`}
                >
                  {formatRp(group.net, true)}
                </span>
              </div>

              <div className="ios-card divide-y overflow-hidden" style={{ borderColor: 'var(--ios-separator)' }}>
                {group.items.map((tx) => (
                  <button
                    key={tx.id}
                    onClick={() => onSelectTx(tx)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-black/[0.025] dark:hover:bg-white/[0.03] transition-colors text-left ios-press"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <CategoryIconBadge icon={tx.category_icon} color={tx.category_color} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[14px] font-semibold truncate">{tx.merchant}</span>
                          {!tx.is_manual && (
                            <span
                              title="Terdeteksi otomatis dari Gmail"
                              className="text-blue-500 shrink-0"
                            >
                              <Mail size={12} />
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <BankBadge bankSource={tx.bank_source} size="xs" />
                          <span className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                            {tx.category_name}
                            {tx.pocket_name ? ` · ${tx.pocket_name}` : ''}
                            {` · ${formatTime(tx.occurred_at)}`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-[14px] font-bold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-[#24A148] dark:text-[#30D158]'
                            : tx.type === 'transfer'
                            ? 'text-neutral-500'
                            : ''
                        }`}
                      >
                        {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                        {formatRp(tx.amount)}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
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
