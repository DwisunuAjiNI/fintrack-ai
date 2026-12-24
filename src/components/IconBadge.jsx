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
 * Authentic-style vector brand emblems for Indonesian banks
 * (Bank Jago, Livin' by Mandiri, BCA, BNI, BSI, Tunai).
 */
export function BankLogo({ accountId, size = 44 }) {
  const id = String(accountId || '').toLowerCase();

  if (id === 'bank_jago') {
    return (
      <div
        className="rounded-[14px] overflow-hidden shrink-0 shadow-md flex items-center justify-center"
        style={{ width: size, height: size, background: 'linear-gradient(145deg, #FFB800 0%, #F59E0B 100%)' }}
      >
        <svg viewBox="0 0 64 64" width={size} height={size} aria-label="Bank Jago">
          {/* Jago signature bold lowercase wordmark + smile arc */}
          <text
            x="32"
            y="34"
            textAnchor="middle"
            fill="#141418"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="18"
            letterSpacing="-0.8"
          >
            Jago
          </text>
          <path
            d="M 16 42 Q 32 52 48 42"
            fill="none"
            stroke="#141418"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <circle cx="48" cy="18" r="4" fill="#FFFFFF" opacity="0.9" />
        </svg>
      </div>
    );
  }

  if (id === 'livin_mandiri') {
    return (
      <div
        className="rounded-[14px] overflow-hidden shrink-0 shadow-md flex items-center justify-center"
        style={{ width: size, height: size, background: 'linear-gradient(145deg, #003D79 0%, #005BB5 100%)' }}
      >
        <svg viewBox="0 0 64 64" width={size} height={size} aria-label="Livin by Mandiri">
          {/* Mandiri signature golden sweeping ribbon wave */}
          <path
            d="M 8 22 C 20 10, 38 28, 56 15 L 56 22 C 38 35, 20 17, 8 29 Z"
            fill="#FBBF24"
          />
          <text
            x="32"
            y="45"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="800"
            fontSize="16"
            letterSpacing="-0.5"
          >
            livin&apos;
          </text>
        </svg>
      </div>
    );
  }

  if (id === 'bca') {
    return (
      <div
        className="rounded-[14px] overflow-hidden shrink-0 shadow-md flex items-center justify-center"
        style={{ width: size, height: size, background: 'linear-gradient(145deg, #00529C 0%, #0066CC 100%)' }}
      >
        <svg viewBox="0 0 64 64" width={size} height={size} aria-label="BCA">
          {/* BCA emblem floral diamond + bold BCA */}
          <path d="M 32 10 L 38 18 L 32 26 L 26 18 Z" fill="#FFFFFF" opacity="0.92" />
          <path d="M 22 18 L 30 22 L 24 28 Z" fill="#93C5FD" />
          <path d="M 42 18 L 34 22 L 40 28 Z" fill="#93C5FD" />
          <text
            x="32"
            y="47"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="17"
            letterSpacing="0.5"
          >
            BCA
          </text>
        </svg>
      </div>
    );
  }

  if (id === 'bni') {
    return (
      <div
        className="rounded-[14px] overflow-hidden shrink-0 shadow-md flex items-center justify-center"
        style={{ width: size, height: size, background: 'linear-gradient(145deg, #005E6A 0%, #00434C 100%)' }}
      >
        <svg viewBox="0 0 64 64" width={size} height={size} aria-label="BNI">
          <rect x="8" y="42" width="48" height="8" rx="4" fill="#F15A23" />
          <text
            x="32"
            y="34"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="19"
            letterSpacing="0.5"
          >
            BNI
          </text>
        </svg>
      </div>
    );
  }

  if (id === 'bsi') {
    return (
      <div
        className="rounded-[14px] overflow-hidden shrink-0 shadow-md flex items-center justify-center"
        style={{ width: size, height: size, background: 'linear-gradient(145deg, #00A39D 0%, #007F7A 100%)' }}
      >
        <svg viewBox="0 0 64 64" width={size} height={size} aria-label="BSI">
          {/* BSI signature golden star */}
          <path
            d="M 46 12 L 48.5 17.5 L 54 20 L 48.5 22.5 L 46 28 L 43.5 22.5 L 38 20 L 43.5 17.5 Z"
            fill="#FBBF24"
          />
          <text
            x="28"
            y="45"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="18"
          >
            BSI
          </text>
        </svg>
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
