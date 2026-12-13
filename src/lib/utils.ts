export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

let counter = 0;
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36).slice(-5).toUpperCase()}${counter.toString(36).toUpperCase()}`;
}

export function nextRequestId(existing: Array<{ id: string }>): string {
  const max = existing.reduce((acc, r) => {
    const n = Number(r.id.replace(/[^0-9]/g, ''));
    return Number.isFinite(n) ? Math.max(acc, n) : acc;
  }, 1000);
  return `EG-${max + 1}`;
}

export function loadColor(pct: number): string {
  if (pct >= 85) return '#e11d48';
  if (pct >= 50) return '#f59e0b';
  return '#059669';
}

export function loadLabel(pct: number): string {
  if (pct >= 85) return 'Overloaded';
  if (pct >= 50) return 'Filling up';
  return 'Healthy';
}

export function progressWidth(pct: number): number {
  return Math.min(100, Math.max(0, Math.round(pct)));
}
