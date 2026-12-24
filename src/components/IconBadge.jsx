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
  const s = String(bankSource || '').toLowerCase();
  const isJago = s.includes('jago');
  const isLivin = s.includes('livin') || s.includes('mandiri');
  const isBca = s.includes('bca');
  const isBni = s.includes('bni') || s.includes('wondr');
  const isBsi = s.includes('bsi') || s.includes('byond');

  const styles = isJago
    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
    : isLivin
    ? 'bg-blue-700/12 text-blue-800 dark:text-blue-300 border-blue-600/25'
    : isBca
    ? 'bg-sky-600/12 text-sky-700 dark:text-sky-300 border-sky-500/25'
    : isBni
    ? 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/25'
    : isBsi
    ? 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25'
    : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';

  const dot = isJago
    ? 'bg-amber-500'
    : isLivin
    ? 'bg-blue-700'
    : isBca
    ? 'bg-sky-600'
    : isBni
    ? 'bg-orange-500'
    : isBsi
    ? 'bg-teal-500'
    : 'bg-emerald-500';

  const label = isJago
    ? 'Bank Jago'
    : isLivin
    ? "Livin'"
    : isBca
    ? 'BCA'
    : isBni
    ? 'BNI'
    : isBsi
    ? 'BSI'
    : bankSource || 'Manual';

  const pad = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-tight ${styles} ${pad}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

/**
 * Official bank logos provided by user
 * (Bank Jago, Livin' by Mandiri, BYOND by BSI, myBCA, BTN Mobile, BRImo, wondr by BNI).
 */
export function BankLogo({ accountId, size = 44 }) {
  const id = String(accountId || '').toLowerCase();

  const logoMap = {
    bank_jago: { src: '/banks/jago.png', alt: 'Bank Jago', bg: '#FFFFFF', pad: true },
    livin_mandiri: { src: '/banks/mandiri.jpg', alt: "Livin' by Mandiri", bg: '#FFB800', pad: false },
    bsi: { src: '/banks/bsi.png', alt: 'BYOND by BSI', bg: '#FFFFFF', pad: true },
    bca: { src: '/banks/bca.png', alt: 'myBCA', bg: '#0066CC', pad: false },
    btn: { src: '/banks/btn.jpg', alt: 'BTN Mobile', bg: '#FFFFFF', pad: false },
    bri: { src: '/banks/bri.png', alt: 'BRImo', bg: '#00529C', pad: false },
    bni: { src: '/banks/bni.png', alt: 'wondr by BNI', bg: '#D9EE46', pad: false },
  };

  const entry = logoMap[id];
  if (entry) {
    return (
      <div
        className="rounded-[14px] overflow-hidden shrink-0 shadow-md flex items-center justify-center border border-white/30"
        style={{
          width: size,
          height: size,
          backgroundColor: entry.bg,
          padding: entry.pad ? 5 : 0,
        }}
      >
        <img
          src={entry.src}
          alt={entry.alt}
          className={entry.pad ? 'w-full h-full object-contain' : 'w-full h-full object-cover'}
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className="rounded-[14px] overflow-hidden shrink-0 shadow-md flex items-center justify-center text-white"
      style={{ width: size, height: size, background: 'linear-gradient(145deg, #10B981 0%, #059669 100%)' }}
    >
      <Wallet size={20} strokeWidth={2.3} />
    </div>
  );
}
