import type { ReactNode } from 'react';
import type { RequestStatus, HubStatus } from '../types';
import { cn, loadColor } from '../lib/utils';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-card backdrop-blur-sm transition-shadow duration-300 hover:shadow-lift',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  icon,
  title,
  subtitle,
  action,
}: {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {icon ? (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm ring-1 ring-inset ring-white/25">
            {icon}
          </div>
        ) : null}
        <div>
          <h2 className="font-heading text-base font-semibold text-slate-900">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

const toneMap = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-rose-50 text-rose-700 border-rose-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
} as const;

export type Tone = keyof typeof toneMap;

const toneGradient: Record<Tone, string> = {
  emerald: 'from-emerald-500 to-teal-600',
  amber: 'from-amber-400 to-orange-500',
  red: 'from-rose-500 to-red-600',
  sky: 'from-sky-500 to-indigo-500',
  cyan: 'from-cyan-500 to-sky-600',
  slate: 'from-slate-400 to-slate-600',
  indigo: 'from-indigo-500 to-violet-600',
};

export function Badge({
  children,
  tone = 'slate',
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        toneMap[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  unit,
  hint,
  icon,
  tone = 'emerald',
}: {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  icon?: ReactNode;
  tone?: Tone;
}) {
  return (
    <Card className="relative flex items-start justify-between gap-3 overflow-hidden">
      <span
        className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r', toneGradient[tone])}
        aria-hidden
      />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="mt-2 font-heading text-2xl font-bold text-slate-900">
          {value}
          {unit ? <span className="ml-1 text-sm font-medium text-slate-500">{unit}</span> : null}
        </p>
        {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
      </div>
      {icon ? (
        <div
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm',
            toneGradient[tone],
          )}
        >
          {icon}
        </div>
      ) : null}
    </Card>
  );
}

export function LoadBar({ pct, className }: { pct: number; className?: string }) {
  const clamped = Math.min(100, Math.max(0, pct));
  const fill =
    clamped >= 85
      ? 'linear-gradient(90deg,#fb7185,#e11d48)'
      : clamped >= 50
        ? 'linear-gradient(90deg,#fbbf24,#f97316)'
        : 'linear-gradient(90deg,#34d399,#059669)';
  return (
    <div
      className={cn(
        'h-2 w-full overflow-hidden rounded-full bg-slate-100 shadow-inner ring-1 ring-inset ring-slate-200/70',
        className,
      )}
    >
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${clamped}%`, backgroundImage: fill, backgroundColor: loadColor(pct) }}
      />
    </div>
  );
}

export function CapacityGauge({
  used,
  capacity,
  size = 160,
  label = 'Current load',
}: {
  used: number;
  capacity: number;
  size?: number;
  label?: string;
}) {
  const pct = capacity > 0 ? Math.round((used / capacity) * 100) : 0;
  const radius = size / 2 - 12;
  const circumference = 2 * Math.PI * radius;
  const dash = (Math.min(100, Math.max(0, pct)) / 100) * circumference;
  const level = pct >= 85 ? 'high' : pct >= 50 ? 'mid' : 'low';
  const gradientId = `gauge-grad-${level}`;
  const stops: Record<string, [string, string]> = {
    low: ['#6ee7b7', '#059669'],
    mid: ['#fcd34d', '#f97316'],
    high: ['#fda4af', '#e11d48'],
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <defs>
            {(['low', 'mid', 'high'] as const).map((key) => (
              <linearGradient key={key} id={`gauge-grad-${key}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={stops[key][0]} />
                <stop offset="100%" stopColor={stops[key][1]} />
              </linearGradient>
            ))}
          </defs>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#eef2f7" strokeWidth={12} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={12}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-heading text-3xl font-bold text-slate-900">{pct}%</span>
          <span className="text-xs text-slate-500">{label}</span>
        </div>
      </div>
      <div className="mt-3 grid w-full grid-cols-2 gap-2 text-center text-xs">
        <div className="rounded-xl bg-slate-50 px-2 py-1.5 ring-1 ring-inset ring-slate-200/70">
          <p className="text-slate-500">Current</p>
          <p className="font-semibold text-slate-800">{Math.round(used).toLocaleString('en-IN')} kg</p>
        </div>
        <div className="rounded-xl bg-emerald-50 px-2 py-1.5 ring-1 ring-inset ring-emerald-200/70">
          <p className="text-emerald-700">Remaining</p>
          <p className="font-semibold text-emerald-800">
            {Math.max(0, Math.round(capacity - used)).toLocaleString('en-IN')} kg
          </p>
        </div>
      </div>
    </div>
  );
}

const statusTone: Record<RequestStatus, Tone> = {
  Pending: 'amber',
  Assigned: 'sky',
  Accepted: 'sky',
  Collected: 'indigo',
  'In Transit': 'cyan',
  Delivered: 'emerald',
  Processed: 'emerald',
};

export function StatusPill({ status }: { status: RequestStatus }) {
  return <Badge tone={statusTone[status]}>{status}</Badge>;
}

const hubTone: Record<HubStatus, Tone> = {
  Operational: 'emerald',
  Maintenance: 'amber',
  Closed: 'red',
};

export function HubStatusPill({ status }: { status: HubStatus }) {
  return <Badge tone={hubTone[status]}>{status}</Badge>;
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300/80 bg-slate-50/60 px-4 py-8 text-center">
      <p className="text-sm font-medium text-slate-600">{title}</p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate-400">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-600/25 transition hover:from-emerald-500 hover:to-teal-500 hover:shadow-glow focus:outline-none focus:ring-4 focus:ring-emerald-500/20 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-sm';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-50';

export const btnCyan =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-cyan-600/25 transition hover:from-cyan-500 hover:to-sky-500 focus:outline-none focus:ring-4 focus:ring-cyan-500/20 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50';
