import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  Ban,
  CheckCircle2,
  ClipboardList,
  Factory,
  Gauge,
  Inbox,
  MapPin,
  Power,
  Recycle,
  Send,
  Shuffle,
  Truck,
} from 'lucide-react';
import { useEcoGrid } from '../context/EcoGridContext';
import {
  distanceKm,
  loadPctOf,
  OVERLOAD_THRESHOLD,
  remainingPctOf,
  spareKgOf,
} from '../services/recommendationEngine';
import { formatDateTime, loadLabel, timeAgo } from '../lib/utils';
import {
  Badge,
  CapacityGauge,
  Card,
  EmptyState,
  Field,
  HubStatusPill,
  LoadBar,
  SectionHeading,
  btnCyan,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/ui';
import type { HubStatus, ProcessingInput, ProcessingMethod, WasteCategory } from '../types';

const METHODS: ProcessingMethod[] = ['Composted', 'Recycled', 'Pending', 'Rejected'];
const CATEGORIES: WasteCategory[] = ['Organic', 'Recyclables', 'Plastic', 'E-Waste'];

export default function OperatorDashboard() {
  const {
    state,
    confirmIncoming,
    addProcessing,
    assignRequest,
    confirmRecommendation,
    overrideRecommendation,
    setHubStatus,
    updateHub,
  } = useEcoGrid();

  const [hubId, setHubId] = useState('HUB-A');
  const hub = state.hubs.find((h) => h.id === hubId) ?? state.hubs[0];

  const [procCategory, setProcCategory] = useState<WasteCategory>('Organic');
  const [procWeight, setProcWeight] = useState('100');
  const [procMethod, setProcMethod] = useState<ProcessingMethod>('Composted');
  const [procNote, setProcNote] = useState('');
  const [procNotice, setProcNotice] = useState<string | null>(null);

  const [overrideOpen, setOverrideOpen] = useState<string | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<Record<string, string>>({});
  const [overrideReason, setOverrideReason] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const pct = loadPctOf(hub);
  const overloadedHubs = state.hubs.filter((h) => loadPctOf(h) >= OVERLOAD_THRESHOLD);
  const hubName = (id: string | null) => state.hubs.find((h) => h.id === id)?.name ?? '—';
  const pendingRequests = state.requests.filter((r) => r.status === 'Pending');
  const pendingRecommendations = state.recommendations.filter((r) => r.decision === 'pending');
  const incoming = state.deliveries.filter(
    (d) => d.hubId === hub.id && d.status === 'Pending Confirmation',
  );
  const hubProcessing = state.processing.filter((p) => p.hubId === hub.id).slice(0, 6);

  const recentResolved = useMemo(
    () =>
      state.recommendations
        .filter((r) => r.sourceHubId === hub.id && r.decision !== 'pending')
        .slice(0, 3),
    [state.recommendations, hub.id],
  );

  const weightNumber = Number(procWeight);
  const processingValid = Number.isFinite(weightNumber) && weightNumber > 0 && weightNumber <= hub.currentLoadKg;

  const toggleStream = (stream: WasteCategory) => {
    const next = hub.acceptedStreams.includes(stream)
      ? hub.acceptedStreams.filter((s) => s !== stream)
      : [...hub.acceptedStreams, stream];
    updateHub(hub.id, { acceptedStreams: next }, hub.operatorName);
  };

  const handleProcessing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!processingValid) return;
    const input: ProcessingInput = {
      hubId: hub.id,
      category: procCategory,
      weightKg: Math.round(weightNumber),
      method: procMethod,
      note: procNote.trim(),
      requestId: null,
      loggedBy: hub.operatorName,
    };
    addProcessing(input, hub.operatorName);
    setProcNote('');
    setProcWeight('');
    setProcNotice(
      `${Math.round(weightNumber)} kg of ${procCategory} recorded as ${procMethod.toLowerCase()}. Current load is now ${
        procMethod === 'Pending'
          ? hub.currentLoadKg.toLocaleString('en-IN')
          : Math.max(0, hub.currentLoadKg - Math.round(weightNumber)).toLocaleString('en-IN')
      } kg.`,
    );
    window.setTimeout(() => setProcNotice(null), 7000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Operator Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            {hub.operatorName} · manage capacity, deliveries, processing and routing decisions.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {state.hubs.map((h) => (
            <button
              key={h.id}
              onClick={() => setHubId(h.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                h.id === hub.id
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300'
              }`}
            >
              {h.shortName}
            </button>
          ))}
        </div>
      </div>

      {overloadedHubs.length > 0 ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 ecogrid-pulse" />
            <div>
              <p className="text-sm font-semibold text-rose-900">
                Overload alert — {overloadedHubs.length} hub{overloadedHubs.length > 1 ? 's' : ''} at or above{' '}
                {OVERLOAD_THRESHOLD}% capacity
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {overloadedHubs.map((h) => (
                  <span
                    key={h.id}
                    className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700"
                  >
                    {h.name}: {loadPctOf(h)}% · {spareKgOf(h).toLocaleString('en-IN')} kg spare
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs text-rose-700">
                Incoming loads should be diverted. Assign a hub with spare capacity in the pickup queue below.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <Card>
        <SectionHeading
          icon={<ClipboardList className="h-4 w-4" />}
          title="Pickup requests waiting for a hub"
          subtitle="Citizen requests come to the operator first. Pick the EcoHub from live capacity, then the order goes to the transporter."
          action={<Badge tone={pendingRequests.length ? 'amber' : 'slate'}>{pendingRequests.length} waiting</Badge>}
        />
        {pendingRequests.length === 0 ? (
          <EmptyState
            title="No request is waiting"
            hint="New citizen pickups appear here before they reach any transporter."
          />
        ) : (
          <div className="space-y-4">
            {pendingRequests.map((req) => {
              const rec = state.recommendations.find((r) => r.requestId === req.id && r.decision === 'pending');
              const suggestedHubId = rec?.recommendedHubId ?? req.sourceHubId;
              const pickupLat = req.pickupLat ?? null;
              const pickupLng = req.pickupLng ?? null;
              return (
                <div key={req.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">{req.id}</span>
                      <Badge tone="amber">Awaiting hub assignment</Badge>
                      <Badge tone="slate">
                        {req.quantityKg} kg {req.category}
                      </Badge>
                    </div>
                    <span className="text-xs text-slate-400">{timeAgo(req.createdAt)}</span>
                  </div>
                  <p className="mt-2 flex items-start gap-1.5 text-sm text-slate-700">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <span>
                      {req.address}
                      <span className="text-slate-400"> · {req.citizenName}</span>
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {rec
                      ? `Engine advice: ${hubName(rec.recommendedHubId)}${
                          rec.triggerReasons[0] ? ` — ${rec.triggerReasons[0]}` : ''
                        }`
                      : 'Assign a hub from the live capacity below.'}
                  </p>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {state.hubs.map((h) => {
                      const hPct = loadPctOf(h);
                      const spare = spareKgOf(h);
                      const acceptsStream = h.acceptedStreams.includes(req.category);
                      const eligible = h.status === 'Operational' && acceptsStream && spare >= req.quantityKg;
                      const km =
                        pickupLat !== null && pickupLng !== null
                          ? distanceKm({ lat: pickupLat, lng: pickupLng }, h)
                          : null;
                      const blockedReason =
                        h.status !== 'Operational'
                          ? `Hub is ${h.status}`
                          : !acceptsStream
                            ? `No ${req.category} stream`
                            : spare < req.quantityKg
                              ? `Only ${spare.toLocaleString('en-IN')} kg spare`
                              : null;
                      return (
                        <div
                          key={h.id}
                          className={`rounded-xl border p-3 ${
                            h.id === suggestedHubId
                              ? 'border-emerald-300 bg-emerald-50/40'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-800">{h.shortName}</p>
                              <p className="text-[11px] text-slate-500">{h.address}</p>
                              {km !== null ? (
                                <p className="text-[11px] text-slate-500">{km.toFixed(1)} km from pickup</p>
                              ) : null}
                            </div>
                            <HubStatusPill status={h.status} />
                          </div>
                          <div className="mt-2">
                            <LoadBar pct={hPct} />
                          </div>
                          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span>
                              {hPct}% load · {spare.toLocaleString('en-IN')} kg spare
                            </span>
                            {hPct >= OVERLOAD_THRESHOLD ? <Badge tone="red">Overload</Badge> : null}
                            {!acceptsStream ? <Badge tone="slate">No {req.category}</Badge> : null}
                          </p>
                          <button
                            className={`mt-2 w-full ${eligible ? btnPrimary : btnSecondary}`}
                            disabled={!eligible}
                            onClick={() => assignRequest(req.id, h.id, hub.operatorName)}
                            title={blockedReason ?? `Assign ${req.id} to ${h.name}`}
                          >
                            {h.id === suggestedHubId ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Send className="h-4 w-4" />
                            )}
                            {eligible
                              ? h.id === suggestedHubId
                                ? 'Assign suggested hub'
                                : 'Assign this hub'
                              : blockedReason}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Assigning sends the pickup and drop details to transporter Ravi Kumar. He accepts the order and
                    reports the delivery.
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <SectionHeading icon={<Gauge className="h-4 w-4" />} title={hub.name} subtitle={hub.address} />
          <div className="flex justify-center">
            <CapacityGauge used={hub.currentLoadKg} capacity={hub.capacityKg} size={168} />
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
            <span>{loadLabel(pct)}</span>
            <span>{remainingPctOf(hub)}% remaining</span>
          </div>
          <div className="mt-1.5">
            <LoadBar pct={pct} />
          </div>
          <div className="mt-4 space-y-2">
            <Field label="Operational availability">
              <select
                className={inputClass}
                value={hub.status}
                onChange={(e) => setHubStatus(hub.id, e.target.value as HubStatus, hub.operatorName)}
              >
                <option value="Operational">Operational</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Closed">Closed</option>
              </select>
            </Field>
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Power className="h-3.5 w-3.5 text-emerald-600" /> Current status: <HubStatusPill status={hub.status} />
            </p>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <SectionHeading
            icon={<Recycle className="h-4 w-4" />}
            title="Accepted waste streams"
            subtitle="Changes take effect in the routing engine immediately."
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {CATEGORIES.map((stream) => {
              const active = hub.acceptedStreams.includes(stream);
              return (
                <button
                  key={stream}
                  onClick={() => toggleStream(stream)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition ${
                    active
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {active ? <CheckCircle2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                    {stream}
                  </span>
                  <span className="text-xs font-medium">{active ? 'Accepted' : 'Not accepted'}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <SectionHeading
              icon={<Inbox className="h-4 w-4" />}
              title="Incoming deliveries"
              subtitle="Transporter-confirmed loads waiting for your acceptance."
              action={<Badge tone={incoming.length ? 'amber' : 'slate'}>{incoming.length} pending</Badge>}
            />
            {incoming.length === 0 ? (
              <EmptyState title="No deliveries waiting" hint="New transporter deliveries appear here." />
            ) : (
              <div className="space-y-2">
                {incoming.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/50 px-3 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        {d.requestId} · {d.weightKg} kg {d.category}
                      </p>
                      <p className="text-xs text-slate-500">
                        From {d.transporterName} · {timeAgo(d.createdAt)}
                      </p>
                    </div>
                    <button className={btnPrimary} onClick={() => confirmIncoming(d.id, hub.operatorName)}>
                      <CheckCircle2 className="h-4 w-4" /> Confirm receipt
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <SectionHeading
          icon={<Shuffle className="h-4 w-4" />}
          title="EcoGrid routing recommendations"
          subtitle="Rule-based advice. A human operator always confirms or overrides — no automatic vehicle control."
          action={<Badge tone="cyan">Workflow: OBSERVE → IDENTIFY → COMPARE → RECOMMEND → TRACK</Badge>}
        />
        {pendingRecommendations.length === 0 ? (
          <EmptyState
            title="No recommendation awaiting a decision"
            hint="Run the demo scenario or submit a large pickup to trigger the engine."
          />
        ) : (
          <div className="space-y-4">
            {pendingRecommendations.map((rec) => {
              const source = state.hubs.find((h) => h.id === rec.sourceHubId);
              const target = state.hubs.find((h) => h.id === rec.recommendedHubId);
              const eligibleAlternatives = rec.candidates.filter(
                (c) => c.eligible && c.hubId !== rec.recommendedHubId,
              );
              const overrideChoice = overrideTarget[rec.id] ?? eligibleAlternatives[0]?.hubId ?? '';
              const reason = overrideReason[rec.id] ?? '';
              return (
                <div key={rec.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">{rec.id}</span>
                      <Badge tone="amber">Pending decision</Badge>
                      <Badge tone="slate">
                        {rec.requestId} · {rec.quantityKg} kg {rec.category}
                      </Badge>
                    </div>
                    <span className="text-xs text-slate-400">{formatDateTime(rec.createdAt)}</span>
                  </div>

                  <p className="mt-2 text-sm text-slate-600">
                    Source hub <span className="font-medium text-slate-800">{source?.name}</span> cannot absorb this
                    load. Recommendation: route to{' '}
                    <span className="font-semibold text-emerald-700">{target?.name ?? 'no eligible hub'}</span>.
                  </p>

                  <div className="mt-3 grid gap-2 md:grid-cols-5">
                    {rec.workflow.map((w) => (
                      <div key={w.stage} className="rounded-lg bg-slate-50 p-2">
                        <p className="text-[10px] font-bold tracking-wide text-emerald-700">{w.stage}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-600">{w.text}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 rounded-xl bg-cyan-50/60 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-cyan-800">Why this hub</p>
                    <ul className="mt-1.5 space-y-1 text-xs text-cyan-900">
                      {rec.reasonBullets.map((b, i) => (
                        <li key={i} className="flex gap-1.5">
                          <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-cyan-600" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead className="uppercase tracking-wide text-slate-400">
                        <tr>
                          <th className="py-1 pr-3 font-medium">Candidate</th>
                          <th className="py-1 pr-3 font-medium">Load</th>
                          <th className="py-1 pr-3 font-medium">Spare</th>
                          <th className="py-1 pr-3 font-medium">Distance</th>
                          <th className="py-1 font-medium">Result</th>
                        </tr>
                      </thead>
                      <tbody className="text-slate-600">
                        {rec.candidates.map((c) => (
                          <tr key={c.hubId} className="border-t border-slate-100">
                            <td className="py-1.5 pr-3 font-medium text-slate-700">{c.name}</td>
                            <td className="py-1.5 pr-3">{c.loadPct}%</td>
                            <td className="py-1.5 pr-3">{c.spareKg.toLocaleString('en-IN')} kg</td>
                            <td className="py-1.5 pr-3">{c.distanceKm.toFixed(1)} km</td>
                            <td className="py-1.5">
                              {c.eligible ? (
                                <span className="text-emerald-700">Eligible</span>
                              ) : (
                                <span className="text-rose-600">{c.note}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      className={btnPrimary}
                      disabled={!target}
                      onClick={() => confirmRecommendation(rec.id, hub.operatorName)}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Confirm recommendation
                    </button>
                    <button
                      className={btnSecondary}
                      onClick={() => {
                        setOverrideOpen(overrideOpen === rec.id ? null : rec.id);
                        setActionError(null);
                      }}
                    >
                      <Shuffle className="h-4 w-4" /> Override
                    </button>
                    <span className="text-xs text-slate-400">
                      Confirming assigns {target?.shortName} and sends the pickup order to the transporter.
                    </span>
                  </div>

                  {overrideOpen === rec.id ? (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                      <p className="text-xs font-semibold text-amber-900">
                        Override the recommendation — a written reason is mandatory.
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <Field label="Send to hub instead">
                          <select
                            className={inputClass}
                            value={overrideChoice}
                            onChange={(e) =>
                              setOverrideTarget((prev) => ({ ...prev, [rec.id]: e.target.value }))
                            }
                          >
                            <option value="">Select an alternative hub</option>
                            {state.hubs
                              .filter((h) => h.id !== rec.sourceHubId)
                              .map((h) => (
                                <option key={h.id} value={h.id}>
                                  {h.name} · {loadPctOf(h)}% load
                                </option>
                              ))}
                          </select>
                        </Field>
                        <Field label="Reason (required)">
                          <input
                            className={inputClass}
                            value={reason}
                            onChange={(e) =>
                              setOverrideReason((prev) => ({ ...prev, [rec.id]: e.target.value }))
                            }
                            placeholder="Example: road closure on the Hub B route"
                          />
                        </Field>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          className={btnCyan}
                          disabled={reason.trim().length < 8 || !overrideChoice}
                          onClick={() => {
                            if (reason.trim().length < 8 || !overrideChoice) {
                              setActionError('Enter a reason of at least 8 characters and pick a hub.');
                              return;
                            }
                            overrideRecommendation(rec.id, overrideChoice, reason.trim(), hub.operatorName);
                            setOverrideOpen(null);
                            setOverrideReason((prev) => ({ ...prev, [rec.id]: '' }));
                          }}
                        >
                          <Shuffle className="h-4 w-4" /> Submit override
                        </button>
                        <span className="text-[11px] text-amber-800">
                          Overrides are logged with your name and reason.
                        </span>
                      </div>
                      {actionError ? <p className="mt-2 text-xs text-rose-600">{actionError}</p> : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        {recentResolved.length > 0 ? (
          <div className="mt-5 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Recently decided at {hub.shortName}
            </p>
            <div className="mt-2 space-y-1.5">
              {recentResolved.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <Badge tone={r.decision === 'overridden' ? 'amber' : 'emerald'}>{r.decision}</Badge>
                  <span className="font-mono">{r.id}</span>
                  <span>· {r.requestId}</span>
                  <span>· to {state.hubs.find((h) => h.id === (r.overrideHubId ?? r.recommendedHubId))?.shortName}</span>
                  {r.overrideReason ? <span className="text-amber-700">· “{r.overrideReason}”</span> : null}
                  <span className="text-slate-400">· {r.decidedBy}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionHeading
            icon={<ArrowDownToLine className="h-4 w-4" />}
            title="Waste segregation & processing logger"
            subtitle="Composted, recycled or rejected weight reduces current load."
          />
          <form className="space-y-3" onSubmit={handleProcessing}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Waste category">
                <select
                  className={inputClass}
                  value={procCategory}
                  onChange={(e) => setProcCategory(e.target.value as WasteCategory)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Weight (kg)" hint={`Max ${hub.currentLoadKg.toLocaleString('en-IN')} kg in hub`}>
                <input
                  className={inputClass}
                  type="number"
                  min={1}
                  max={hub.currentLoadKg}
                  value={procWeight}
                  onChange={(e) => setProcWeight(e.target.value)}
                />
              </Field>
              <Field label="Outcome">
                <select
                  className={inputClass}
                  value={procMethod}
                  onChange={(e) => setProcMethod(e.target.value as ProcessingMethod)}
                >
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Note (optional)">
                <input
                  className={inputClass}
                  value={procNote}
                  onChange={(e) => setProcNote(e.target.value)}
                  placeholder="Batch reference or remark"
                />
              </Field>
            </div>
            <button className={btnPrimary} type="submit" disabled={!processingValid}>
              <Recycle className="h-4 w-4" /> Log processing
            </button>
            {!processingValid && Number(procWeight) > hub.currentLoadKg ? (
              <p className="text-xs text-rose-600">Weight cannot exceed the current hub load.</p>
            ) : null}
            {procNotice ? <p className="text-xs text-emerald-700">{procNotice}</p> : null}
          </form>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recent logs at {hub.shortName}</p>
            {hubProcessing.length === 0 ? (
              <EmptyState title="No processing logged yet" />
            ) : (
              <div className="mt-2 space-y-1.5">
                {hubProcessing.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600">
                      {p.weightKg} kg {p.category} ·{' '}
                      <span
                        className={
                          p.method === 'Rejected'
                            ? 'text-rose-600'
                            : p.method === 'Pending'
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                        }
                      >
                        {p.method}
                      </span>
                    </span>
                    <span className="text-slate-400">
                      {p.loggedBy} · {timeAgo(p.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <SectionHeading
            icon={<Factory className="h-4 w-4" />}
            title="Capacity across the network"
            subtitle="Live view of every hub the engine can choose."
          />
          <div className="space-y-3">
            {state.hubs.map((h) => {
              const p = loadPctOf(h);
              return (
                <div key={h.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-800">{h.name}</span>
                    <HubStatusPill status={h.status} />
                  </div>
                  <div className="mt-2">
                    <LoadBar pct={p} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-xs text-slate-500">
                    <span>
                      {h.currentLoadKg.toLocaleString('en-IN')} / {h.capacityKg.toLocaleString('en-IN')} kg · {p}%
                    </span>
                    <span className={p >= OVERLOAD_THRESHOLD ? 'font-semibold text-rose-600' : ''}>
                      {spareKgOf(h).toLocaleString('en-IN')} kg free
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <Truck className="h-4 w-4 shrink-0 text-cyan-600" />
            Deliveries accepted at this hub increase its load. Processing reduces it and frees capacity.
          </div>
        </Card>
      </div>
    </div>
  );
}
