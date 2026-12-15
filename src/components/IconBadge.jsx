import React from 'react';
import {
  Utensils,
  ShoppingCart,
  Car,
  Zap,
  HeartPulse,
  Home,
  Coffee,
  ShoppingBag,
  Tv,
  Plane,
  Wallet,
  MoreHorizontal,
  TrendingUp,
  GraduationCap,
  HeartHandshake,
  Briefcase,
  Laptop,
  Sparkles,
  Gift,
  ArrowDownLeft,
  ArrowLeftRight,
} from 'lucide-react';

const ICON_MAP = {
  Utensils,
  ShoppingCart,
  Car,
  Zap,
  HeartPulse,
  Home,
  Coffee,
  ShoppingBag,
  Tv,
  Plane,
  Wallet,
  MoreHorizontal,
  TrendingUp,
  GraduationCap,
  HeartHandshake,
  Briefcase,
  Laptop,
  Sparkles,
  Gift,
  ArrowDownLeft,
  ArrowLeftRight,
};

export function CategoryIconBadge({ icon, color = '#007AFF', size = 'md' }) {
  const Icon = ICON_MAP[icon] || MoreHorizontal;
  const dims =
    size === 'sm'
      ? 'w-8 h-8 rounded-[10px]'
      : size === 'lg'
      ? 'w-12 h-12 rounded-[15px]'
      : 'w-10 h-10 rounded-[12px]';
  const iconSize = size === 'sm' ? 15 : size === 'lg' ? 22 : 18;

  return (
    <div
      className={`${dims} flex items-center justify-center shrink-0`}
      style={{
        backgroundColor: `${color}1D`,
        color,
      }}
    >
      <Icon size={iconSize} strokeWidth={2.2} />
    </div>
  );
}

export function BankBadge({ bankSource, size = 'sm' }) {
  const isJago = String(bankSource || '').toLowerCase().includes('jago');
  const isLivin = String(bankSource || '').toLowerCase().includes('livin') || String(bankSource || '').toLowerCase().includes('mandiri');

  const styles = isJago
    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
    : isLivin
    ? 'bg-blue-600/12 text-blue-700 dark:text-blue-300 border-blue-500/25'
    : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';

  const dot = isJago ? 'bg-amber-500' : isLivin ? 'bg-blue-600' : 'bg-emerald-500';
  const pad = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-tight ${styles} ${pad}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {isJago ? 'Bank Jago' : isLivin ? "Livin'" : bankSource || 'Manual'}
    </span>
  );
}
