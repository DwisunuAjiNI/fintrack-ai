import React, { useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { ChevronLeft, ChevronRight, Pencil, Check, PieChart as PieIcon, Sparkles, X } from 'lucide-react';
import { api } from '../utils/api.js';
import { CategoryIconBadge, BankBadge } from './IconBadge.jsx';
import PeriodSegmentedControl from './PeriodSegmentedControl.jsx';
import { formatRp, formatCompactRp, formatShortDate, formatTime } from '../utils/format.js';

const PERIODS = [
  { id: 'day', label: 'Harian' },
  { id: 'week', label: 'Mingguan' },
  { id: 'month', label: 'Bulanan' },
  { id: 'year', label: 'Tahunan' },
];

export default function AllocationView({
  dashboard,
  language = 'id',
  period,
  onPeriodChange,
  onShiftDate,
  onResetToday,
  onUpdateCategoryBudget,
  onSelectTx,
}) {
  const [editingCatId, setEditingCatId] = useState(null);
  const [budgetInput, setBudgetInput] = useState('');
  const [filterGroup, setFilterGroup] = useState('all');
  const [activeCategory, setActiveCategory] = useState(null);
  const [catTransactions, setCatTransactions] = useState([]);
  const [loadingCatTx, setLoadingCatTx] = useState(false);

  if (!dashboard) return null;

  async function openCategoryTransactions(cat) {
    setActiveCategory(cat);
    setLoadingCatTx(true);
    setCatTransactions([]);
    try {
      const startDate = dashboard.period?.start ? String(dashboard.period.start).slice(0, 10) : '';
      const endDate = dashboard.period?.end ? String(dashboard.period.end).slice(0, 10) : '';
      const res = await api.getTransactions({
        category: cat.id,
        startDate,
        endDate,
        limit: '200',
      });
      setCatTransactions(res.transactions || []);
    } finally {
      setLoadingCatTx(false);
    }
  }

  const { allocation, category_breakdown, income_breakdown, summary } = dashboard;
  const isLimitBasis = allocation.basis_type === 'limit' && Number(allocation.basis_amount || 0) > 0;
  const totalAllocated = allocation.groups.reduce((s, g) => s + Number(g.amount || 0), 0);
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
      {/* Header Controls (Smooth Sliding Liquid Glass Pill Bar) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <PeriodSegmentedControl
          value={period}
          onChange={onPeriodChange}
          language={language}
          className="w-full sm:w-[360px]"
        />

        <div className="liquid-btn-glass flex items-center justify-between sm:justify-end gap-1 px-2 py-1 rounded-full">
          <button
            onClick={() => onShiftDate(-1)}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 ios-press"
          >
            <ChevronLeft size={16} />
          </button>
          <button onClick={onResetToday} className="px-3 text-[13px] font-bold hover:text-[#A88DFC]">
            {dashboard.period.label}
          </button>
          <button
            onClick={() => onShiftDate(1)}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 ios-press"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Allocation Hero: Liquid Glass Donut + 3 Pillar Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Donut Card */}
        <div className="ios-card p-5 lg:col-span-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <div>
              <h3 className="text-[16px] font-bold tracking-tight">Peta Alokasi</h3>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                {isLimitBasis
                  ? `Acuan Batas Dana (${formatCompactRp(allocation.basis_amount)})`
                  : `Proporsi ${allocation.basis_type === 'income' ? 'Pemasukan' : 'Pengeluaran'}`}
              </p>
            </div>
            <div className="w-9 h-9 rounded-full bg-[#A88DFC]/15 text-[#A88DFC] flex items-center justify-center">
              <PieIcon size={17} />
            </div>
          </div>

          <div className="w-full h-52 relative flex items-center justify-center">
            {donutData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={62}
                    outerRadius={86}
                    paddingAngle={5}
                    cornerRadius={10}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '16px',
                      border: '1px solid rgba(255,255,255,0.16)',
                      backgroundColor: 'rgba(20,20,26,0.92)',
                      color: '#fff',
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
                  {isLimitBasis ? 'Batas Dana' : 'Total Terpakai'}
                </span>
                <span className="text-[18px] font-extrabold tabular-nums mt-0.5">
                  {formatCompactRp(isLimitBasis ? allocation.basis_amount : totalAllocated)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 3 Liquid Glass Pillar Cards (Horizontal swipe on mobile, 3-col grid on tablet/desktop) */}
        <div className="lg:col-span-8 flex overflow-x-auto no-scrollbar gap-3 pb-1 sm:grid sm:grid-cols-3 sm:gap-4">
          {allocation.groups.map((g) => {
            const targetAmt = Number(g.target_amount || 0);
            const displayPct = isLimitBasis
              ? Math.round(Number(g.pct || 0))
              : totalAllocated > 0
              ? Math.round((Number(g.amount || 0) / totalAllocated) * 100)
              : 0;
            const barWidth = isLimitBasis && targetAmt > 0
              ? Math.min(100, Math.round((Number(g.amount || 0) / targetAmt) * 100))
              : Math.min(100, displayPct);
            const isOverTarget = g.id !== 'savings' && (isLimitBasis ? Number(g.amount || 0) > targetAmt : g.pct > g.target_pct);
            const isHealthySavings = g.id === 'savings' && g.pct >= g.target_pct;

            return (
              <div key={g.id} className="min-w-[215px] sm:min-w-0 shrink-0 sm:shrink ios-card p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="w-3 h-3 rounded-full shadow-sm"
                      style={{ backgroundColor: g.color }}
                    />
                    <span
                      className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full ${
                        isOverTarget
                          ? 'bg-red-500/15 text-red-400'
                          : isHealthySavings
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-[#A88DFC]/15 text-[#A88DFC]'
                      }`}
                    >
                      Target {g.target_pct}%
                    </span>
                  </div>

                  <h4 className="mt-3 text-[15px] font-bold tracking-tight">{g.name}</h4>
                  <p className="text-[11.5px] mt-0.5 leading-snug" style={{ color: 'var(--ios-text-tertiary)' }}>
                    {g.subtitle}
                  </p>
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[21px] font-extrabold tabular-nums tracking-tight">
                      {formatCompactRp(g.amount)}
                    </span>
                    <span
                      className="text-[13px] font-extrabold tabular-nums"
                      style={{ color: isOverTarget ? '#F87171' : g.color }}
                    >
                      {displayPct}%
                    </span>
                  </div>
                  <div className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--ios-text-tertiary)' }}>
                    {isLimitBasis && targetAmt > 0
                      ? `Batas ${formatCompactRp(targetAmt)}${isOverTarget ? ' · Melebihi' : ''}`
                      : isOverTarget
                      ? 'Melebihi target'
                      : formatRp(g.amount)}
                  </div>

                  <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ios-fill)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: isOverTarget ? '#F87171' : g.color,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Budgets (Floating Pill Cards) + Income Sources */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="ios-card p-5 xl:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[16px] font-bold tracking-tight">Anggaran per Kategori</h3>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Ketuk ikon pensil untuk atur batas budget bulanan
              </p>
            </div>
            {(() => {
              const catTabs = [
                { id: 'all', label: 'Semua' },
                { id: 'needs', label: 'Kebutuhan' },
                { id: 'wants', label: 'Gaya Hidup' },
                { id: 'savings', label: 'Tabungan' },
              ];
              const activeCatIdx = Math.max(0, catTabs.findIndex((f) => f.id === filterGroup));
              return (
                <div className="relative ios-segmented grid grid-cols-4 p-1 w-full sm:w-[330px] select-none">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full ios-segmented-active"
                    style={{
                      width: 'calc((100% - 8px) / 4)',
                      transform: `translateX(${activeCatIdx * 100}%)`,
                      transition: 'transform 360ms cubic-bezier(0.32, 0.72, 0, 1)',
                    }}
                  />
                  {catTabs.map((f) => {
                    const active = filterGroup === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFilterGroup(f.id)}
                        className={`relative z-10 py-1.5 px-2 rounded-full text-[11.5px] font-bold transition-colors duration-200 ${
                          active ? 'text-white' : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          <div className="space-y-2.5">
            {filteredCats.map((cat) => {
              const isEditing = editingCatId === cat.id;
              const pct = Math.min(100, cat.budget_pct);
              const barColor =
                cat.budget_pct >= 100
                  ? '#F87171'
                  : cat.budget_pct >= 80
                  ? '#FBBF24'
                  : cat.color;

              const ringRadius = 17;
              const ringCirc = 2 * Math.PI * ringRadius;
              const ringOffset = ringCirc * (1 - pct / 100);

              return (
                <div
                  key={cat.id}
                  onClick={() => {
                    if (!isEditing) openCategoryTransactions(cat);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !isEditing) {
                      e.preventDefault();
                      openCategoryTransactions(cat);
                    }
                  }}
                  className="tx-pill-card p-3.5 sm:p-4 space-y-2.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIconBadge icon={cat.icon} color={cat.color} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13.5px] sm:text-[14px] font-bold truncate">{cat.name}</span>
                        </div>
                        <div className="text-[11px] mt-0.5 tabular-nums" style={{ color: 'var(--ios-text-tertiary)' }}>
                          {formatCompactRp(cat.total)} / {formatCompactRp(cat.period_budget)} · {cat.count}x
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      {isEditing ? (
                        <div className="flex items-center gap-1">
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
                            className="p-1.5 rounded-lg bg-[#22C55E] text-white"
                          >
                            <Check size={12} />
                          </button>
                        </div>
                      ) : (
                        <>
                          {/* Circular Progress Ring (Image 1 Right Phone reference) */}
                          <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
                            <svg className="w-10 h-10 -rotate-90" viewBox="0 0 42 42">
                              <circle
                                cx="21"
                                cy="21"
                                r={ringRadius}
                                fill="none"
                                stroke="var(--ios-fill)"
                                strokeWidth="3.5"
                              />
                              <circle
                                cx="21"
                                cy="21"
                                r={ringRadius}
                                fill="none"
                                stroke={barColor}
                                strokeWidth="3.5"
                                strokeLinecap="round"
                                strokeDasharray={ringCirc}
                                strokeDashoffset={ringOffset}
                              />
                            </svg>
                            <span className="absolute text-[9.5px] font-extrabold tabular-nums">
                              {Math.min(999, cat.budget_pct)}%
                            </span>
                          </div>
                          <button
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setBudgetInput(String(Math.round(cat.monthly_budget || 0)));
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10"
                            title="Ubah budget bulanan"
                          >
                            <Pencil size={13} style={{ color: 'var(--ios-text-tertiary)' }} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ios-fill)' }}>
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

        {/* Income Sources */}
        <div className="ios-card p-5 space-y-4 h-fit">
          <div>
            <h3 className="text-[16px] font-bold tracking-tight">Sumber Pemasukan</h3>
            <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Total masuk: <strong className="tabular-nums text-[#34D399]">{formatRp(summary.income)}</strong>
            </p>
          </div>

          {income_breakdown.length === 0 ? (
            <div className="py-10 text-center text-[13px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Belum ada pemasukan di periode ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {income_breakdown.map((inc) => (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => openCategoryTransactions(inc)}
                  className="w-full text-left tx-pill-card p-3.5 space-y-2 ios-press"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CategoryIconBadge icon={inc.icon} color={inc.color} size="sm" />
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-bold truncate">{inc.name}</div>
                        <div className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                          {inc.count}x masuk
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[13px] font-extrabold tabular-nums text-[#34D399]">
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
                </button>
              ))}
            </div>
          )}

          <div className="tx-pill-card p-3.5 text-[12px] space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-[#A88DFC]">
              <Sparkles size={13} /> Alokasi 50 / 30 / 20
            </div>
            <p style={{ color: 'var(--ios-text-secondary)' }}>
              Sesuaikan target persentase alokasi kapan saja di menu <strong>Pengaturan</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Category Transactions Drill-Down Modal */}
      {activeCategory && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveCategory(null)}
        >
          <div
            className="ios-card w-full sm:max-w-lg max-h-[82vh] flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] animate-ios-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-4 border-b flex items-center justify-between gap-3"
              style={{ borderColor: 'var(--ios-separator)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <CategoryIconBadge icon={activeCategory.icon} color={activeCategory.color} />
                <div className="min-w-0">
                  <h4 className="text-[16px] font-extrabold truncate">{activeCategory.name}</h4>
                  <p className="text-[11.5px] tabular-nums" style={{ color: 'var(--ios-text-tertiary)' }}>
                    {dashboard.period.label} · Total {formatRp(activeCategory.total)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCategory(null)}
                className="w-9 h-9 rounded-full liquid-btn-glass flex items-center justify-center shrink-0 ios-press"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {loadingCatTx ? (
                <div className="space-y-2.5">
                  <div className="h-16 tx-pill-card animate-pulse" />
                  <div className="h-16 tx-pill-card animate-pulse" />
                  <div className="h-16 tx-pill-card animate-pulse" />
                </div>
              ) : catTransactions.length === 0 ? (
                <div className="py-10 text-center text-[13px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                  Belum ada transaksi di kategori ini pada periode {dashboard.period.label}.
                </div>
              ) : (
                catTransactions.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(null);
                      onSelectTx?.(tx);
                    }}
                    className="w-full p-3.5 tx-pill-card flex items-center justify-between gap-2.5 text-left ios-press"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-bold truncate">{tx.merchant}</div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <BankBadge bankSource={tx.bank_source} size="xs" />
                        <span className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                          {formatShortDate(tx.occurred_at)} · {formatTime(tx.occurred_at)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-[13.5px] font-extrabold tabular-nums ${
                          tx.type === 'income' ? 'text-[#34D399]' : ''
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatRp(tx.amount)}
                      </div>
                      <div className="text-[10.5px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                        {tx.payment_method || (tx.is_manual ? 'Manual' : 'Gmail')}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
