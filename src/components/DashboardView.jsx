import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  Sparkles,
  Wallet,
  TrendingUp,
  MailCheck,
  AlertTriangle,
  Info,
  CheckCircle2,
  ArrowRight,
  Wand2,
  Pencil,
  Check,
  Target,
  Moon,
  Sun,
} from 'lucide-react';
import { CategoryIconBadge, BankBadge, BankLogo } from './IconBadge.jsx';
import PeriodSegmentedControl from './PeriodSegmentedControl.jsx';
import { formatRp, formatCompactRp, formatShortDate, formatTime } from '../utils/format.js';

const PERIODS = [
  { id: 'day', label: 'Harian' },
  { id: 'week', label: 'Mingguan' },
  { id: 'month', label: 'Bulanan' },
  { id: 'year', label: 'Tahunan' },
];

export default function DashboardView({
  user,
  darkMode,
  onToggleDarkMode,
  dashboard,
  insights = [],
  installedBanks = null,
  language = 'id',
  period,
  onPeriodChange,
  onShiftDate,
  onResetToday,
  selectedAccount,
  onSelectAccount,
  syncing,
  gmailConfigured,
  onSyncGmail,
  onRunDemo,
  onOpenNewTx,
  onSelectTx,
  onUpdateMonthlyLimit,
  onNavigate,
}) {
  const [showAllBanks, setShowAllBanks] = useState(false);
  const [editingLimit, setEditingLimit] = useState(false);
  const [limitInput, setLimitInput] = useState('');
  const [savingLimit, setSavingLimit] = useState(false);

  async function handleSaveLimit(e) {
    e?.preventDefault();
    const val = Number(String(limitInput).replace(/[^0-9]/g, '')) || 0;
    setSavingLimit(true);
    try {
      await onUpdateMonthlyLimit?.(val);
      setEditingLimit(false);
    } finally {
      setSavingLimit(false);
    }
  }

  if (!dashboard) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-36 ios-card" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-28 ios-card" />
          <div className="h-28 ios-card" />
          <div className="h-28 ios-card" />
        </div>
      </div>
    );
  }

  const { summary, accounts, allocation, category_breakdown, series, recent_transactions } = dashboard;
  const activeCategories = category_breakdown.filter((c) => c.total > 0).slice(0, 5);
  const useBarChart = period === 'week' || period === 'year' || period === 'day';

  // Only show banks detected as installed on the phone OR that have real transactions
  const detectedAccounts = accounts.filter((acc) => {
    if (Array.isArray(installedBanks)) {
      return installedBanks.includes(acc.id) || acc.period_count > 0;
    }
    return acc.period_count > 0 || acc.period_income > 0 || acc.period_expense > 0;
  });
  const visibleAccounts = showAllBanks
    ? accounts
    : detectedAccounts.length > 0
    ? detectedAccounts
    : accounts.slice(0, 2);
  const hiddenBankCount = Math.max(0, accounts.length - visibleAccounts.length);

  return (
    <div className="space-y-4 sm:space-y-5 animate-ios-in">
      {/* === MOBILE-ONLY HERO & 2-COLUMN SUMMARY (Image 1 Left Phone Reference) === */}
      <div className="lg:hidden space-y-3.5">
        {/* Curved Purple Gradient Balance Hero */}
        <div className="mobile-hero-purple rounded-[28px] p-4 pt-4 pb-5 text-white relative overflow-hidden">
          <div className="absolute -top-12 -right-10 w-36 h-36 rounded-full bg-white/15 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-14 -left-10 w-36 h-36 rounded-full bg-indigo-900/25 blur-2xl pointer-events-none" />

          {/* Top Bar inside Hero: Avatar | Date Pill | Sync & Theme */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            {user?.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.name}
                className="w-9 h-9 rounded-full object-cover ring-2 ring-white/40 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-white/20 ring-2 ring-white/35 flex items-center justify-center font-extrabold text-[13px] shrink-0">
                {(user?.name || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="flex items-center gap-0.5 bg-white/18 backdrop-blur-md border border-white/25 rounded-full px-1.5 py-1">
              <button
                type="button"
                onClick={() => onShiftDate(-1)}
                className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-white/20 ios-press"
                aria-label="Sebelumnya"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={onResetToday}
                className="px-2 text-[12px] font-bold tracking-tight whitespace-nowrap"
              >
                {dashboard.period.label}
              </button>
              <button
                type="button"
                onClick={() => onShiftDate(1)}
                className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-white/20 ios-press"
                aria-label="Berikutnya"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={gmailConfigured ? onSyncGmail : () => onNavigate('settings')}
                disabled={syncing}
                className="w-9 h-9 rounded-full bg-white/18 border border-white/25 flex items-center justify-center ios-press"
                aria-label="Sync Gmail"
              >
                <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />
              </button>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="w-9 h-9 rounded-full bg-white/18 border border-white/25 flex items-center justify-center ios-press"
                aria-label="Toggle Theme"
              >
                {darkMode ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </div>
          </div>

          {/* Centered Balance */}
          <div className="relative z-10 text-center mt-5 mb-1">
            <div className="text-[12px] font-semibold text-white/80">
              {language === 'en' ? 'Current Balance' : 'Estimasi Total Saldo'}
            </div>
            <div className="text-[30px] font-extrabold tracking-tight tabular-nums leading-tight mt-1">
              {formatRp(summary.total_balance)}
            </div>
            <div className="mt-2.5 flex items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/18 border border-white/25 text-[11.5px] font-semibold tabular-nums">
                <span>{language === 'en' ? 'Net' : 'Cashflow'}:</span>
                <span className="font-extrabold">{formatRp(summary.net_cashflow, true)}</span>
              </div>
              <button
                type="button"
                onClick={onOpenNewTx}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-[#7C5CFA] text-[11.5px] font-extrabold shadow-sm ios-press"
              >
                <Plus size={13} strokeWidth={2.8} />
                <span>{language === 'en' ? 'Add' : 'Catat'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Sliding Period Selector */}
        <PeriodSegmentedControl value={period} onChange={onPeriodChange} language={language} className="w-full" />

        {/* Mobile 2-Column Side-by-Side Income & Expense ("Your Money" from Image 1) */}
        <div className="grid grid-cols-2 gap-3">
          <div className="ios-card p-3.5 space-y-2">
            <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <ArrowDownLeft size={17} strokeWidth={2.4} />
            </div>
            <div>
              <div className="text-[11.5px] font-semibold" style={{ color: 'var(--ios-text-secondary)' }}>
                {language === 'en' ? 'Income' : 'Pemasukan'}
              </div>
              <div className="text-[16px] font-extrabold tabular-nums tracking-tight mt-0.5 text-[#16A34A] dark:text-[#34D399]">
                {formatCompactRp(summary.income)}
              </div>
            </div>
          </div>

          <div className="ios-card p-3.5 space-y-2">
            <div className="w-9 h-9 rounded-full bg-red-500/15 text-red-500 flex items-center justify-center">
              <ArrowUpRight size={17} strokeWidth={2.4} />
            </div>
            <div>
              <div className="text-[11.5px] font-semibold" style={{ color: 'var(--ios-text-secondary)' }}>
                {language === 'en' ? 'Expenses' : 'Pengeluaran'}
              </div>
              <div className="text-[16px] font-extrabold tabular-nums tracking-tight mt-0.5">
                {formatCompactRp(summary.expense)}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Dark Pill AI Insight Bar ("✨ Your insight is ready | Tanya AI >" from Image 1) */}
        <button
          type="button"
          onClick={() => onNavigate('agent')}
          className="w-full rounded-full px-4 py-3 flex items-center justify-between gap-2.5 text-left ios-press shadow-lg border border-white/15"
          style={{ background: 'linear-gradient(135deg, #161622 0%, #241F3A 100%)', color: '#FFFFFF' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full bg-[#A88DFC]/25 text-[#C4B0FF] flex items-center justify-center shrink-0">
              <Sparkles size={14} />
            </div>
            <span className="text-[12.5px] font-semibold truncate">
              {insights[0]?.title || (language === 'en' ? 'Your AI insight is ready' : 'Insight AI Agent siap dilihat')}
            </span>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/12 text-[#C4B0FF] shrink-0 flex items-center gap-0.5">
            {language === 'en' ? 'Ask AI' : 'Tanya AI'} <ChevronRight size={12} />
          </span>
        </button>
      </div>

      {/* === DESKTOP Top Action & Timeframe Bar === */}
      <div className="hidden lg:flex lg:items-center justify-between gap-3">
        {/* Smooth Sliding Liquid Glass Segmented Control (Video reference) */}
        <PeriodSegmentedControl
          value={period}
          onChange={onPeriodChange}
          language={language}
          className="w-full lg:w-[370px]"
        />

        {/* Date Navigator + Sync + Add */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2">
          <div className="liquid-btn-glass flex items-center gap-1 px-2 py-1 rounded-full">
            <button
              onClick={() => onShiftDate(-1)}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 ios-press"
              title="Periode sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={onResetToday}
              className="px-2.5 text-[13px] font-bold tracking-tight whitespace-nowrap hover:text-[#7C5CFA] transition-colors"
              title="Kembali ke hari ini"
            >
              {dashboard.period.label}
            </button>
            <button
              onClick={() => onShiftDate(1)}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 ios-press"
              title="Periode berikutnya"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={gmailConfigured ? onSyncGmail : () => onNavigate('settings')}
              disabled={syncing}
              className="px-4 py-2.5 rounded-full text-[13px] font-semibold flex items-center gap-2 liquid-btn-glass ios-press"
            >
              <RefreshCw size={14} className={syncing ? 'animate-spin text-[#7C5CFA]' : 'text-[#7C5CFA]'} />
              <span>{syncing ? 'Sync...' : gmailConfigured ? 'Sync Gmail' : 'Hubungkan Gmail'}</span>
            </button>

            <button
              onClick={onOpenNewTx}
              className="px-4 py-2.5 rounded-full text-[13px] font-bold liquid-btn-primary flex items-center gap-1.5 ios-press"
            >
              <Plus size={15} strokeWidth={2.5} />
              <span>Catat</span>
            </button>
          </div>
        </div>
      </div>

      {/* Onboarding Banner if database is still empty */}
      {summary.tx_count === 0 && (
        <div
          className="ios-card p-5 border-blue-500/25 relative overflow-hidden"
          style={{
            background:
              'linear-gradient(135deg, rgba(0,122,255,0.09) 0%, rgba(88,86,214,0.08) 50%, rgba(52,199,89,0.07) 100%)',
          }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[12px] font-bold text-blue-600 dark:text-blue-400">
                <Sparkles size={14} /> FinTrack AI Agent Siap Bekerja
              </div>
              <h2 className="text-[18px] font-bold tracking-tight">
                Mulai auto-track Bank Jago &amp; Livin&apos; by Mandiri dari Gmail kamu
              </h2>
              <p className="text-[13px] max-w-2xl" style={{ color: 'var(--ios-text-secondary)' }}>
                Hubungkan Gmail sekali di Pengaturan agar AI Agent memindai notifikasi bank otomatis, atau coba
                Simulasi Gmail sekarang untuk langsung melihat dashboard, alokasi, dan AI chat beraksi.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={onRunDemo}
                disabled={syncing}
                className="px-4 py-2.5 rounded-2xl text-[13px] font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] flex items-center gap-2 shadow-lg shadow-blue-500/20 ios-press"
              >
                <Wand2 size={15} /> Simulasi Sync Gmail
              </button>
              <button
                onClick={() => onNavigate('settings')}
                className="px-4 py-2.5 rounded-2xl text-[13px] font-semibold border ios-press"
                style={{ backgroundColor: 'var(--ios-card)', borderColor: 'var(--ios-border)' }}
              >
                Setup Gmail Asli
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batas Penggunaan Dana Bulanan (Acuan Alokasi 50/30/20) */}
      <div className="ios-card p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl liquid-btn-primary text-white flex items-center justify-center shrink-0">
              <Target size={19} />
            </div>
            <div>
              <div className="text-[14.5px] font-bold tracking-tight">
                Batas Penggunaan Dana Bulanan
              </div>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                {summary.monthly_limit > 0
                  ? `Alokasi 50/30/20 mengacu pada batas ${formatRp(summary.monthly_limit)}/bulan`
                  : 'Atur batas pengeluaran bulanan sebagai acuan otomatis menu Alokasi'}
              </p>
            </div>
          </div>

          {editingLimit ? (
            <form onSubmit={handleSaveLimit} className="flex items-center gap-2">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-bold opacity-60">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={limitInput ? Number(limitInput).toLocaleString('id-ID') : ''}
                  onChange={(e) => setLimitInput(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="5.000.000"
                  autoFocus
                  className="w-40 pl-9 pr-3 py-2 rounded-full text-[13.5px] font-bold tabular-nums ios-input"
                />
              </div>
              <button
                type="submit"
                disabled={savingLimit}
                className="px-4 py-2 rounded-full text-[12.5px] font-bold liquid-btn-primary flex items-center gap-1 ios-press"
              >
                <Check size={14} /> Simpan
              </button>
              <button
                type="button"
                onClick={() => setEditingLimit(false)}
                className="px-3 py-2 rounded-full text-[12px] font-semibold liquid-btn-glass ios-press"
              >
                Batal
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-3">
              {summary.monthly_limit > 0 && (
                <div className="text-right">
                  <div className="text-[16px] font-extrabold tabular-nums">
                    {formatRp(summary.monthly_limit)}
                  </div>
                  <div className="text-[11px] tabular-nums" style={{ color: 'var(--ios-text-tertiary)' }}>
                    Terpakai {formatCompactRp(summary.expense)} dari {formatCompactRp(summary.period_limit)}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setLimitInput(summary.monthly_limit > 0 ? String(Math.round(summary.monthly_limit)) : '');
                  setEditingLimit(true);
                }}
                className="px-4 py-2 rounded-full text-[12.5px] font-bold liquid-btn-glass flex items-center gap-1.5 ios-press shrink-0"
              >
                <Pencil size={13} className="text-[#8E75FF]" />
                <span>{summary.monthly_limit > 0 ? 'Ubah Batas' : 'Atur Batas'}</span>
              </button>
            </div>
          )}
        </div>

        {summary.period_limit > 0 && (() => {
          const usedPct = Math.round((summary.expense / summary.period_limit) * 100);
          const barPct = Math.min(100, usedPct);
          const barColor = usedPct >= 100 ? '#F87171' : usedPct >= 80 ? '#FBBF24' : '#A88DFC';
          const remaining = Math.max(0, summary.period_limit - summary.expense);
          return (
            <div className="space-y-1.5 pt-1">
              <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ios-fill)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${barPct}%`, backgroundColor: barColor }}
                />
              </div>
              <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                <span style={{ color: 'var(--ios-text-secondary)' }}>
                  {usedPct >= 100
                    ? `Melebihi batas ${formatRp(summary.expense - summary.period_limit)}`
                    : `Sisa batas periode ini: ${formatRp(remaining)}`}
                </span>
                <span className="font-bold" style={{ color: barColor }}>
                  {usedPct}%
                </span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Hero Summary + 3 Apple Health-style KPI Cards (Desktop only — Mobile uses curved purple hero + 2-col cards above) */}
      <div className="hidden lg:grid lg:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Net Cashflow Hero Card (Apple Liquid Glass Obsidian + Lavender from Images 5-7) */}
        <div
          className="rounded-[28px] p-5 text-white relative overflow-hidden border border-white/20 shadow-2xl"
          style={{
            background:
              'linear-gradient(145deg, rgba(36, 30, 62, 0.92) 0%, rgba(112, 86, 214, 0.85) 55%, rgba(168, 141, 252, 0.92) 100%)',
            boxShadow: '0 18px 42px rgba(124, 92, 250, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.35)',
          }}
        >
          <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10 blur-xl" />
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-white/80">Cashflow Bersih</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/15 px-2.5 py-0.5 rounded-full backdrop-blur-md">
              <MailCheck size={12} /> {gmailConfigured ? 'Auto-Sync Aktif' : 'Siap Sync'}
            </span>
          </div>
          <div className="mt-3 text-[26px] font-extrabold tracking-tight tabular-nums leading-none">
            {formatRp(summary.net_cashflow, true)}
          </div>
          <div className="mt-3 pt-3 border-t border-white/15 flex items-center justify-between text-[12px] text-white/85">
            <span>Estimasi Total Saldo</span>
            <span className="font-bold tabular-nums">{formatRp(summary.total_balance)}</span>
          </div>
        </div>

        {/* Income KPI */}
        <div className="ios-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold" style={{ color: 'var(--ios-text-secondary)' }}>
              Pemasukan
            </span>
            <div className="w-9 h-9 rounded-[11px] bg-[#34C759]/15 text-[#34C759] flex items-center justify-center">
              <ArrowDownLeft size={18} strokeWidth={2.4} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-[24px] font-extrabold tracking-tight tabular-nums text-[#24A148] dark:text-[#30D158]">
              {formatRp(summary.income)}
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              {summary.income_delta_pct !== null ? (
                <span className={summary.income_delta_pct >= 0 ? 'text-[#34C759] font-semibold' : 'text-[#FF3B30] font-semibold'}>
                  {summary.income_delta_pct >= 0 ? '+' : ''}
                  {summary.income_delta_pct}% vs lalu
                </span>
              ) : (
                <span>Periode {dashboard.period.label}</span>
              )}
            </div>
          </div>
        </div>

        {/* Expense KPI */}
        <div className="ios-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold" style={{ color: 'var(--ios-text-secondary)' }}>
              Pengeluaran
            </span>
            <div className="w-9 h-9 rounded-[11px] bg-[#FF3B30]/15 text-[#FF3B30] flex items-center justify-center">
              <ArrowUpRight size={18} strokeWidth={2.4} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-[24px] font-extrabold tracking-tight tabular-nums">
              {formatRp(summary.expense)}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              <span>Rata-rata {formatCompactRp(summary.avg_daily_expense)}/hr</span>
              {summary.expense_delta_pct !== null && (
                <span className={summary.expense_delta_pct <= 0 ? 'text-[#34C759] font-semibold' : 'text-[#FF3B30] font-semibold'}>
                  {summary.expense_delta_pct > 0 ? '+' : ''}
                  {summary.expense_delta_pct}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Savings Rate KPI */}
        <div className="ios-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold" style={{ color: 'var(--ios-text-secondary)' }}>
              Rasio Tabungan
            </span>
            <div className="w-9 h-9 rounded-[11px] bg-[#AF52DE]/15 text-[#AF52DE] flex items-center justify-center">
              <TrendingUp size={18} strokeWidth={2.4} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-[24px] font-extrabold tracking-tight tabular-nums">
              {summary.savings_rate}%
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              <span>{summary.tx_count} transaksi tercatat</span>
              <span className="font-semibold text-[#AF52DE]">
                {summary.savings_rate >= 20 ? 'Sehat ✨' : 'Tingkatkan'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Rekening Terpantau (Auto-detected installed / active banks only) */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-2">
            <h3 className="text-[14px] font-bold tracking-tight flex items-center gap-2">
              <Wallet size={15} className="text-[#A88DFC]" />
              Rekening Terdeteksi
            </h3>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#A88DFC]/15 text-[#A88DFC]">
              {Array.isArray(installedBanks) ? 'Auto-Detect HP' : `${visibleAccounts.length} Aktif`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {selectedAccount !== 'all' && (
              <button
                onClick={() => onSelectAccount('all')}
                className="text-[12px] font-semibold text-[#A88DFC] hover:underline"
              >
                Reset Filter
              </button>
            )}
            {(hiddenBankCount > 0 || showAllBanks) && (
              <button
                onClick={() => setShowAllBanks((v) => !v)}
                className="text-[12px] font-semibold opacity-70 hover:opacity-100"
              >
                {showAllBanks ? 'Sembunyikan Kosong' : `+${hiddenBankCount} Bank Lain`}
              </button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
          {visibleAccounts.map((acc) => {
            const isSelected = selectedAccount === acc.id;
            return (
              <button
                key={acc.id}
                onClick={() => onSelectAccount(isSelected ? 'all' : acc.id)}
                className={`text-left ios-card p-4 transition-all ios-press relative overflow-hidden ${
                  isSelected ? 'ring-2 ring-[#A88DFC]' : 'hover:border-[#A88DFC]/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <BankLogo accountId={acc.id} size={40} />
                    <div>
                      <div className="text-[13.5px] sm:text-[14.5px] font-bold tracking-tight">{acc.name}</div>
                      <div className="text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                        {acc.period_count}x transaksi
                      </div>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#A88DFC]/20 text-[#A88DFC]">
                      Filter
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 mt-3.5 pt-3 border-t" style={{ borderColor: 'var(--ios-separator)' }}>
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ios-text-tertiary)' }}>
                      Masuk
                    </div>
                    <div className="text-[13px] font-bold tabular-nums text-[#24A148] dark:text-[#30D158] mt-0.5">
                      +{formatCompactRp(acc.period_income)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ios-text-tertiary)' }}>
                      Keluar
                    </div>
                    <div className="text-[13px] font-bold tabular-nums text-[#FF3B30] mt-0.5">
                      -{formatCompactRp(acc.period_expense)}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Analytics Grid: Cashflow Chart + Allocation Snapshot */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Interactive Chart */}
        <div className="ios-card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-[16px] font-bold tracking-tight">Arus Kas {PERIODS.find((p) => p.id === period)?.label}</h3>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Perbandingan pemasukan &amp; pengeluaran ({dashboard.period.label})
              </p>
            </div>
            <div className="flex items-center gap-3 text-[12px] font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#34C759]" /> Masuk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#007AFF]" /> Keluar
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {useBarChart ? (
                <BarChart data={series} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(142,142,147,0.16)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8E8E93' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => (v === 0 ? '0' : `${Math.round(v / 1000)}k`)}
                    tick={{ fontSize: 11, fill: '#8E8E93' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(120,120,128,0.08)' }}
                    contentStyle={{
                      borderRadius: '16px',
                      border: '1px solid rgba(142,142,147,0.2)',
                      backgroundColor: 'var(--ios-card)',
                      color: 'var(--ios-text)',
                      fontSize: '12px',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                    }}
                    formatter={(val, name) => [formatRp(val), name === 'income' ? 'Pemasukan' : 'Pengeluaran']}
                  />
                  <Bar dataKey="income" fill="#34C759" radius={[7, 7, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="expense" fill="#007AFF" radius={[7, 7, 0, 0]} maxBarSize={24} />
                </BarChart>
              ) : (
                <AreaChart data={series} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#34C759" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#34C759" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="gradExpense" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#007AFF" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#007AFF" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(142,142,147,0.16)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8E8E93' }} axisLine={false} tickLine={false} interval={2} />
                  <YAxis
                    tickFormatter={(v) => (v === 0 ? '0' : v >= 1000000 ? `${(v / 1000000).toFixed(1)}jt` : `${Math.round(v / 1000)}k`)}
                    tick={{ fontSize: 11, fill: '#8E8E93' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '16px',
                      border: '1px solid rgba(142,142,147,0.2)',
                      backgroundColor: 'var(--ios-card)',
                      color: 'var(--ios-text)',
                      fontSize: '12px',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                    }}
                    formatter={(val, name) => [formatRp(val), name === 'income' ? 'Pemasukan' : 'Pengeluaran']}
                    labelFormatter={(lbl) => `Tanggal ${lbl}`}
                  />
                  <Area type="monotone" dataKey="income" stroke="#34C759" strokeWidth={2.5} fill="url(#gradIncome)" />
                  <Area type="monotone" dataKey="expense" stroke="#007AFF" strokeWidth={2.5} fill="url(#gradExpense)" />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Allocation Summary Card */}
        <div className="ios-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-[16px] font-bold tracking-tight">Alokasi Dana</h3>
                <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                  Pemasukan dialokasikan ke mana aja
                </p>
              </div>
              <button
                onClick={() => onNavigate('allocation')}
                className="text-[12px] font-semibold text-blue-500 flex items-center gap-0.5 hover:underline"
              >
                Detail <ArrowRight size={13} />
              </button>
            </div>

            {/* Stacked Apple Storage-style Bar */}
            <div className="h-3.5 rounded-full overflow-hidden flex gap-0.5 mb-5" style={{ backgroundColor: 'var(--ios-fill)' }}>
              {allocation.groups.map((g) => (
                <div
                  key={g.id}
                  style={{
                    width: `${Math.max(0, Math.min(100, g.pct))}%`,
                    backgroundColor: g.color,
                  }}
                  className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full"
                  title={`${g.name}: ${g.pct}%`}
                />
              ))}
            </div>

            <div className="space-y-4">
              {allocation.groups.map((g) => (
                <div key={g.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <div className="flex items-center gap-2 font-semibold">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: g.color }} />
                      {g.name}
                    </div>
                    <span className="font-bold tabular-nums">{formatCompactRp(g.amount)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                    <span>Target ideal {g.target_pct}%</span>
                    <span className="font-semibold tabular-nums" style={{ color: g.color }}>
                      {g.pct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Categories Mini List */}
          {activeCategories.length > 0 && (
            <div className="mt-5 pt-4 border-t space-y-2" style={{ borderColor: 'var(--ios-separator)' }}>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--ios-text-tertiary)' }}>
                Top Pengeluaran
              </div>
              {activeCategories.slice(0, 3).map((c) => (
                <div key={c.id} className="flex items-center justify-between text-[12px]">
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="font-bold tabular-nums">{formatCompactRp(c.total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Grid: AI Insights + Recent Transactions */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* AI Agent Insights (Title-only compact Liquid Glass cards) */}
        <div className="ios-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[10px] liquid-btn-primary text-white flex items-center justify-center shadow-sm">
                <Sparkles size={15} />
              </div>
              <h3 className="text-[15px] font-bold tracking-tight">Insight AI Agent</h3>
            </div>
            <button
              onClick={() => onNavigate('agent')}
              className="text-[12px] font-semibold text-[#8E75FF] hover:underline"
            >
              Tanya AI
            </button>
          </div>

          <div className="space-y-2.5">
            {insights.map((ins) => {
              const Icon =
                ins.type === 'danger' || ins.type === 'warning'
                  ? AlertTriangle
                  : ins.type === 'success'
                  ? CheckCircle2
                  : Info;
              const tone =
                ins.type === 'danger'
                  ? 'text-red-500 bg-red-500/12'
                  : ins.type === 'warning'
                  ? 'text-amber-500 bg-amber-500/12'
                  : ins.type === 'success'
                  ? 'text-emerald-500 bg-emerald-500/12'
                  : 'text-[#8E75FF] bg-[#A88DFC]/15';

              return (
                <div
                  key={ins.id}
                  className="tx-pill-card p-3.5 space-y-1.5"
                >
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${tone}`}>
                    <Icon size={11} /> {ins.badge}
                  </span>
                  <div className="text-[13.5px] font-bold leading-snug">{ins.title}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Transactions (iOS Inset Grouped List) */}
        <div className="ios-card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-[16px] font-bold tracking-tight">Transaksi Terbaru</h3>
              <p className="text-[12px]" style={{ color: 'var(--ios-text-tertiary)' }}>
                Klik transaksi untuk lihat detail email atau ubah kategori
              </p>
            </div>
            <button
              onClick={() => onNavigate('transactions')}
              className="text-[12px] font-semibold text-blue-500 flex items-center gap-0.5 hover:underline"
            >
              Lihat Semua <ArrowRight size={13} />
            </button>
          </div>

          {recent_transactions.length === 0 ? (
            <div className="py-12 text-center text-[13px]" style={{ color: 'var(--ios-text-tertiary)' }}>
              Belum ada transaksi di periode ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recent_transactions.slice(0, 8).map((tx) => (
                <button
                  key={tx.id}
                  onClick={() => onSelectTx(tx)}
                  className="w-full p-3.5 tx-pill-card flex items-center justify-between gap-3 text-left ios-press"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <CategoryIconBadge icon={tx.category_icon} color={tx.category_color} />
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold truncate">{tx.merchant}</div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <BankBadge bankSource={tx.bank_source} size="xs" />
                        <span className="text-[11px] truncate" style={{ color: 'var(--ios-text-tertiary)' }}>
                          {tx.category_name} · {formatShortDate(tx.occurred_at)} {formatTime(tx.occurred_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-[14px] font-extrabold tabular-nums ${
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
                    {tx.payment_method && (
                      <div className="text-[10.5px] font-medium mt-0.5" style={{ color: 'var(--ios-text-tertiary)' }}>
                        {tx.payment_method}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
