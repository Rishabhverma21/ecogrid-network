import { useMemo, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { useEcoGrid } from '../context/EcoGridContext';
import { formatDateTime } from '../lib/utils';
import { Badge, Card, EmptyState, SectionHeading, inputClass } from '../components/ui';
import type { AuditKind } from '../types';

const KINDS: Array<AuditKind | 'all'> = [
  'all',
  'request',
  'status',
  'recommendation',
  'override',
  'delivery',
  'processing',
  'complaint',
  'config',
  'system',
];

const kindTone = (kind: AuditKind) => {
  switch (kind) {
    case 'override':
      return 'amber' as const;
    case 'recommendation':
      return 'cyan' as const;
    case 'processing':
    case 'delivery':
      return 'emerald' as const;
    case 'complaint':
      return 'red' as const;
    case 'config':
      return 'indigo' as const;
    case 'status':
      return 'sky' as const;
    default:
      return 'slate' as const;
  }
};

export default function AuditLogView() {
  const { state } = useEcoGrid();
  const [kind, setKind] = useState<AuditKind | 'all'>('all');
  const [query, setQuery] = useState('');

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.audit.filter((e) => {
      const kindOk = kind === 'all' || e.kind === kind;
      const queryOk =
        !q ||
        e.action.toLowerCase().includes(q) ||
        e.detail.toLowerCase().includes(q) ||
        e.actor.toLowerCase().includes(q);
      return kindOk && queryOk;
    });
  }, [state.audit, kind, query]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Audit Log</h1>
        <p className="mt-1 text-sm text-slate-500">
          Every pickup request, status change, operator decision, override reason and processing entry is recorded
          here. Newest first.
        </p>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading
            icon={<ScrollText className="h-4 w-4" />}
            title={`${entries.length} entries`}
            subtitle="Shared activity trail across citizen, transporter, operator and admin actions."
          />
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className={`${inputClass} pl-9`}
              placeholder="Search actor, request or reason"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {KINDS.map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition ${
                k === kind
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        {entries.length === 0 ? (
          <EmptyState title="No matching entries" hint="Try a different filter or reset the demo data." />
        ) : (
          <ol className="relative space-y-3 border-l border-slate-200 pl-4">
            {entries.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute -left-[21px] top-2 h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-white" />
                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={kindTone(e.kind)}>{e.kind}</Badge>
                    <span className="text-sm font-semibold text-slate-800">{e.action}</span>
                    <span className="ml-auto text-[11px] text-slate-400">{formatDateTime(e.at)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{e.detail}</p>
                  <p className="mt-1 text-[11px] uppercase tracking-wide text-slate-400">
                    {e.actor} · {e.role}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
