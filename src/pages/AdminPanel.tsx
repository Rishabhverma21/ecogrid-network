import { useState } from 'react';
import {
  AlertOctagon,
  Building2,
  PlayCircle,
  RotateCcw,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEcoGrid } from '../context/EcoGridContext';
import { loadPctOf } from '../services/recommendationEngine';
import { formatDateTime, timeAgo } from '../lib/utils';
import {
  Badge,
  Card,
  EmptyState,
  Field,
  HubStatusPill,
  LoadBar,
  SectionHeading,
  StatCard,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/ui';
import type { HubStatus, WasteCategory } from '../types';

const CATEGORIES: WasteCategory[] = ['Organic', 'Recyclables', 'Plastic', 'E-Waste'];
const ADMIN = 'EcoGrid Admin';

export default function AdminPanel({ onNavigate }: { onNavigate: (view: string) => void }) {
  const { state, updateHub, setHubStatus, resetDemo, updateUser, resolveComplaint } = useEcoGrid();
  const [drafts, setDrafts] = useState<Record<string, { capacity: string; load: string }>>({});

  const openComplaints = state.complaints.filter((c) => c.status !== 'Resolved');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Admin / Demo Config</h1>
          <p className="mt-1 text-sm text-slate-500">
            Team EcoGrid_Network · Universal Public School, Delhi · Waste Chakra Techathon 2026.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={btnSecondary} onClick={() => onNavigate('scenario')}>
            <PlayCircle className="h-4 w-4" /> Demo scenario
          </button>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
            onClick={() => {
              if (window.confirm('Reset all demo data back to the seeded state?')) resetDemo();
            }}
          >
            <RotateCcw className="h-4 w-4" /> Reset demo data
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="EcoHubs" value={state.hubs.length} hint="Simulated Delhi network" icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Pickup requests" value={state.requests.length} hint="All statuses" icon={<Settings className="h-5 w-5" />} tone="sky" />
        <StatCard label="Processing records" value={state.processing.length} hint="Compost / recycle / reject" icon={<ShieldCheck className="h-5 w-5" />} tone="cyan" />
        <StatCard label="Audit entries" value={state.audit.length} hint="Full activity trail" icon={<AlertOctagon className="h-5 w-5" />} tone="amber" />
      </div>

      <Card>
        <SectionHeading
          icon={<Building2 className="h-4 w-4" />}
          title="Manage demo hubs"
          subtitle="Capacity, simulated load, availability and accepted streams."
        />
        <div className="grid gap-3 md:grid-cols-2">
          {state.hubs.map((hub) => {
            const draft = drafts[hub.id] ?? {
              capacity: String(hub.capacityKg),
              load: String(hub.currentLoadKg),
            };
            const pct = loadPctOf(hub);
            return (
              <div key={hub.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{hub.name}</p>
                    <p className="text-xs text-slate-500">{hub.address}</p>
                  </div>
                  <HubStatusPill status={hub.status} />
                </div>
                <div className="mt-2.5">
                  <LoadBar pct={pct} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {pct}% loaded · {hub.currentLoadKg.toLocaleString('en-IN')} of {hub.capacityKg.toLocaleString('en-IN')} kg
                </p>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <Field label="Capacity kg">
                    <input
                      className={inputClass}
                      type="number"
                      value={draft.capacity}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [hub.id]: { ...draft, capacity: e.target.value },
                        }))
                      }
                    />
                  </Field>
                  <Field label="Load kg">
                    <input
                      className={inputClass}
                      type="number"
                      value={draft.load}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [hub.id]: { ...draft, load: e.target.value },
                        }))
                      }
                    />
                  </Field>
                  <Field label="Status">
                    <select
                      className={inputClass}
                      value={hub.status}
                      onChange={(e) => setHubStatus(hub.id, e.target.value as HubStatus, ADMIN)}
                    >
                      <option value="Operational">Operational</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </Field>
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {CATEGORIES.map((c) => {
                    const active = hub.acceptedStreams.includes(c);
                    return (
                      <button
                        key={c}
                        onClick={() =>
                          updateHub(
                            hub.id,
                            {
                              acceptedStreams: active
                                ? hub.acceptedStreams.filter((s) => s !== c)
                                : [...hub.acceptedStreams, c],
                            },
                            ADMIN,
                          )
                        }
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                          active
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-white text-slate-400'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>

                <button
                  className={`${btnSecondary} mt-2 w-full`}
                  onClick={() =>
                    updateHub(
                      hub.id,
                      {
                        capacityKg: Math.max(100, Number(draft.capacity) || hub.capacityKg),
                        currentLoadKg: Math.max(0, Number(draft.load) || 0),
                      },
                      ADMIN,
                    )
                  }
                >
                  Save hub values
                </button>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionHeading icon={<Users className="h-4 w-4" />} title="Demo accounts" subtitle="One shared context for all four roles." />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2 pr-3 font-medium">User</th>
                  <th className="py-2 pr-3 font-medium">Role</th>
                  <th className="py-2 pr-3 font-medium">Hub</th>
                  <th className="py-2 font-medium">Active</th>
                </tr>
              </thead>
              <tbody>
                {state.users.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-3">
                      <p className="font-medium text-slate-800">{u.name}</p>
                      <p className="text-[11px] text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-2 pr-3">
                      <Badge tone={u.role === 'admin' ? 'indigo' : u.role === 'operator' ? 'cyan' : u.role === 'transporter' ? 'sky' : 'emerald'}>
                        {u.role}
                      </Badge>
                    </td>
                    <td className="py-2 pr-3 text-xs text-slate-500">{u.hubId ?? '—'}</td>
                    <td className="py-2">
                      <button
                        onClick={() => updateUser(u.id, { active: !u.active }, ADMIN)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          u.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {u.active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <SectionHeading icon={<AlertOctagon className="h-4 w-4" />} title="Citizen complaints" subtitle="Resolve reports to close the loop." />
          {state.complaints.length === 0 ? (
            <EmptyState title="No complaints" />
          ) : (
            <div className="space-y-2">
              {state.complaints.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-400">{c.id}</span>
                    <Badge tone={c.status === 'Open' ? 'amber' : c.status === 'In Review' ? 'sky' : 'emerald'}>
                      {c.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{c.message}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {c.citizenName} · {c.address} · {timeAgo(c.createdAt)}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      className={btnSecondary}
                      onClick={() => resolveComplaint(c.id, 'In Review', ADMIN)}
                      disabled={c.status === 'In Review'}
                    >
                      Mark in review
                    </button>
                    <button
                      className={btnSecondary}
                      onClick={() => resolveComplaint(c.id, 'Resolved', ADMIN)}
                      disabled={c.status === 'Resolved'}
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {openComplaints.length > 0 ? (
            <p className="mt-3 text-xs text-amber-700">{openComplaints.length} report(s) still open.</p>
          ) : null}
        </Card>
      </div>

      <Card>
        <SectionHeading icon={<PlayCircle className="h-4 w-4" />} title="Showcase controls" subtitle="Jump to the Round 2 showcase or restore the seeded demo." />
        <div className="flex flex-wrap items-center gap-3">
          <button className={btnPrimary} onClick={() => onNavigate('scenario')}>
            <PlayCircle className="h-4 w-4" /> Open demo scenario runner
          </button>
          <button
            className={btnSecondary}
            onClick={() => {
              if (window.confirm('Reset all demo data back to the seeded state?')) resetDemo();
            }}
          >
            <RotateCcw className="h-4 w-4" /> Reset demo data
          </button>
          <span className="text-xs text-slate-500">
            Last audit entry: {state.audit[0] ? formatDateTime(state.audit[0].at) : '—'}
          </span>
        </div>
      </Card>
    </div>
  );
}
