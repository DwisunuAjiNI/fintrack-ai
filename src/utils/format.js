export function formatRp(value, showSign = false) {
  const num = Math.round(Number(value || 0));
  const abs = Math.abs(num).toLocaleString('id-ID');
  if (num < 0) return `-Rp ${abs}`;
  if (showSign && num > 0) return `+Rp ${abs}`;
  return `Rp ${abs}`;
}

export function formatCompactRp(value) {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.0', '')}M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  if (abs >= 1_000) return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  return `${sign}Rp ${Math.round(abs)}`;
}

export function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function formatShortDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function formatFullDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getDateGroupLabel(iso) {
  const dt = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(dt, today)) return 'Hari Ini';
  if (sameDay(dt, yesterday)) return 'Kemarin';
  return dt.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: dt.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  });
}

export function toInputDate(date = new Date()) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftAnchorDate(dateStr, period, direction) {
  const d = new Date(`${dateStr}T12:00:00`);
  if (period === 'day') d.setDate(d.getDate() + direction);
  else if (period === 'week') d.setDate(d.getDate() + 7 * direction);
  else if (period === 'month') d.setMonth(d.getMonth() + direction);
  else if (period === 'year') d.setFullYear(d.getFullYear() + direction);
  return toInputDate(d);
}
