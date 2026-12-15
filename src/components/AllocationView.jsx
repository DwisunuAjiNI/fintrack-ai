import React, { useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { ChevronLeft, ChevronRight, Pencil, Check, PieChart as PieIcon, Sparkles } from 'lucide-react';
import { CategoryIconBadge } from './IconBadge.jsx';
import { formatRp, formatCompactRp } from '../utils/format.js';

const PERIODS = [
  { id: 'day', label: 'Harian' },
  { id: 'week', label: 'Mingguan' },
  { id: 'month', label: 'Bulanan' },
  { id: 'year', label: 'Tahunan' },
];

export default function AllocationView({
  dashboard,
  period,
  onPeriodChange,
  onShiftDate,
  onResetToday,
  onUpdateCategoryBudget,
}) {
  const [editingCatId, setEditingCatId] = useState(null);
  const [budgetInput, setBudgetInput] = useState('');
  const [filterGroup, setFilterGroup] = useState('all');

  if (!dashboard) return null;

  const { allocation, category_breakdown, income_breakdown, summary } = dashboard;
  const donutData = allocation.groups.filter((g) => g.amount > 0);
  const filteredCats =
    filterGroup === 'all'
      ? category_breakdown
      : category_breakdown.filter((c) => c.allocation_group === filterGroup);

  async function saveBudget(catId) {
    const val = Number(String(budgetInput).replace(/[^0-9]/g, '')) || 0;
    await onUpdateCategoryBudget(catId, { monthly_budget: val });
    setEditingCatId(null);
  }

  return (
    <div className="space-y-5 animate-ios-in">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="ios-segmented inline-grid grid-cols-4 gap-1 w-full sm:w-[340px]">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => onPeriodChange(p.id)}
              className={`py-2 px-3 rounded-[9px] text-[13px] font-semibold transition-all ${
                period === p.id ? 'ios-segmented-active' : 'opacity-65 hover:opacity-100'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div
          className="flex items-center justify-between sm:justify-end gap-1 px-1.5 py-1 rounded-2xl border"
          style={{ backgroundColor: 'var(--ios-card)', borderColor: 'var(--ios-border)' }}
        >
          <button
            onClick={() => onShiftDate(-1)}
            className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 ios-press"
          >
            <ChevronLeft size={16} />
          </button>
          <button onClick={onResetToday} className="px-3 text-[13px] font-semibold hover:text-blue-500">
            {dashboard.period.label}
          </button>
          <button
            onClick={() => onShiftDate(1)}
            className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 ios-press"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Allocation Hero: Donut + 3 Pillar Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Donut Card */}
        <div className="ios-card p-5 flex flex-col items-center justify-center">
          <div className="w-full flex items-center justify-between mb-2">
            <div>
              <h3 className="text-[16px] font-bold tracking-tight">Peta Alokasi</h3>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Basis {allocation.basis_type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
              </p>
            </div>
            <PieIcon size={18} className="text-blue-500" />
          </div>

          <div className="w-full h-56 relative flex items-center justify-center">
            {donutData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={64}
                    outerRadius={92}
                    paddingAngle={4}
                    cornerRadius={8}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid rgba(142,142,147,0.2)',
                      backgroundColor: 'var(--ios-card)',
                      color: 'var(--ios-text)',
                      fontSize: '12px',
                    }}
                    formatter={(val) => formatRp(val)}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-[13px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Belum ada data alokasi
              </div>
            )}
            {donutData.length > 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--ios-text-tertiary)' }}>
                  Total Dana
                </span>
                <span className="text-[17px] font-extrabold tabular-nums mt-0.5">
                  {formatCompactRp(allocation.basis_amount)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 3 Allocation Pillar Cards */}
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
          {allocation.groups.map((g) => {
            const isOverTarget = g.id !== 'savings' && g.pct > g.target_pct;
            const isHealthySavings = g.id === 'savings' && g.pct >= g.target_pct;

            return (
              <div key={g.id} className="ios-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: g.color }}
                    />
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        isOverTarget
                          ? 'bg-red-500/12 text-red-500'
                          : isHealthySavings
                          ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                          : 'bg-blue-500/10 text-blue-500'
                      }`}
                    >
                      Target {g.target_pct}%
                    </span>
                  </div>

                  <h4 className="mt-3 text-[15px] font-bold tracking-tight">{g.name}</h4>
                  <p className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--ios-text-tertiary)' }}>
                    {g.subtitle}
                  </p>
                </div>

                <div className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[20px] font-extrabold tabular-nums tracking-tight">
                      {formatCompactRp(g.amount)}
                    </span>
                    <span className="text-[15px] font-extrabold tabular-nums" style={{ color: g.color }}>
                      {g.pct}%
                    </span>
                  </div>
                  <div className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--ios-text-tertiary)' }}>
                    {formatRp(g.amount)}
                  </div>

                  {/* Progress bar relative to target */}
                  <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ios-fill)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, (g.pct / Math.max(1, g.target_pct)) * 100)}%`,
                        backgroundColor: isOverTarget ? '#FF3B30' : g.color,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Budgets + Income Sources */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Per-Category Budget Tracker */}
        <div className="ios-card p-5 xl:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[16px] font-bold tracking-tight">Anggaran &amp; Rincian Kategori</h3>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Klik ikon pensil untuk menyesuaikan batas budget bulanan tiap kategori
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'needs', label: 'Kebutuhan' },
                { id: 'wants', label: 'Gaya Hidup' },
                { id: 'savings', label: 'Tabungan' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilterGroup(f.id)}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all ${
                    filterGroup === f.id
                      ? 'bg-[#007AFF] text-white'
                      : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                  style={filterGroup !== f.id ? { backgroundColor: 'var(--ios-fill)' } : undefined}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--ios-separator)' }}>
            {filteredCats.map((cat) => {
              const isEditing = editingCatId === cat.id;
              const pct = Math.min(100, cat.budget_pct);
              const barColor =
                cat.budget_pct >= 100
                  ? '#FF3B30'
                  : cat.budget_pct >= 80
                  ? '#FF9500'
                  : cat.color;

              return (
                <div key={cat.id} className="py-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIconBadge icon={cat.icon} color={cat.color} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold truncate">{cat.name}</span>
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase"
                            style={{ backgroundColor: 'var(--ios-fill)', color: 'var(--ios-text-secondary)' }}
                          >
                            {cat.allocation_group === 'needs'
                              ? 'Kebutuhan'
                              : cat.allocation_group === 'wants'
                              ? 'Gaya Hidup'
                              : 'Tabungan'}
                          </span>
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                          {cat.count} transaksi · {cat.share_pct}% dari pengeluaran
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-2">
                      <div>
                        <div className="text-[14px] font-bold tabular-nums">{formatRp(cat.total)}</div>
                        {isEditing ? (
                          <div className="flex items-center gap-1 mt-1">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={budgetInput}
                              onChange={(e) => setBudgetInput(e.target.value.replace(/[^0-9]/g, ''))}
                              className="w-24 px-2 py-1 text-[12px] rounded-lg ios-input text-right tabular-nums"
                              placeholder="Budget/bln"
                              autoFocus
                            />
                            <button
                              onClick={() => saveBudget(cat.id)}
                              className="p-1.5 rounded-lg bg-[#34C759] text-white"
                            >
                              <Check size={12} />
                            </button>
                          </div>
                        ) : (
                          <div className="text-[11px] tabular-nums" style={{ color: 'var(--ios-text-tertiary)' }}>
                            dari {formatRp(cat.period_budget)} ({cat.budget_pct}%)
                          </div>
                        )}
                      </div>
                      {!isEditing && (
                        <button
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setBudgetInput(String(Math.round(cat.monthly_budget || 0)));
                          }}
                          className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                          title="Ubah budget bulanan"
                        >
                          <Pencil size={13} style={{ color: 'var(--ios-text-tertiary)' }} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Budget Progress Bar */}
                  <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ios-fill)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: barColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Income Sources Breakdown */}
        <div className="ios-card p-5 space-y-4 h-fit">
          <div>
            <h3 className="text-[16px] font-bold tracking-tight">Sumber Pemasukan</h3>
            <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Total masuk: <strong className="tabular-nums text-[#24A148] dark:text-[#30D158]">{formatRp(summary.income)}</strong>
            </p>
          </div>

          {income_breakdown.length === 0 ? (
            <div className="py-10 text-center text-[13px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Belum ada pemasukan di periode ini.
            </div>
          ) : (
            <div className="space-y-3.5">
              {income_breakdown.map((inc) => (
                <div key={inc.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CategoryIconBadge icon={inc.icon} color={inc.color} size="sm" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold truncate">{inc.name}</div>
                        <div className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                          {inc.count}x masuk
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[13px] font-bold tabular-nums text-[#24A148] dark:text-[#30D158]">
                        +{formatRp(inc.total)}
                      </div>
                      <div className="text-[11px] font-semibold" style={{ color: 'var(--ios-text-tertiary)' }}>
                        {inc.share_pct}%
                      </div>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ios-fill)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${inc.share_pct}%`, backgroundColor: inc.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div
            className="p-3.5 rounded-2xl border text-[12px] space-y-1"
            style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
          >
            <div className="font-bold flex items-center gap-1.5 text-blue-500">
              <Sparkles size={13} /> Tips Alokasi 50 / 30 / 20
            </div>
            <p style={{ color: 'var(--ios-text-secondary)' }}>
              Kamu bisa mengubah persentase target alokasi sesuai gaya keuanganmu di menu <strong>Pengaturan</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
