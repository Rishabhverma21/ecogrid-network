import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Leaf,
  MapPin,
  Package,
  Recycle,
  Send,
  Truck,
  Wind,
} from 'lucide-react';
import { useEcoGrid, useImpact } from '../context/EcoGridContext';
import { CITIZEN_ORIGIN } from '../data/seed';
import { distanceKm, loadPctOf, remainingPctOf } from '../services/recommendationEngine';
import { formatDateTime, loadLabel, timeAgo } from '../lib/utils';
import {
  Badge,
  Card,
  EmptyState,
  Field,
  HubStatusPill,
  LoadBar,
  SectionHeading,
  StatCard,
  StatusPill,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/ui';
import RequestTracker from '../components/RequestTracker';
import type { WasteCategory } from '../types';

const CATEGORIES: WasteCategory[] = ['Organic', 'Recyclables', 'Plastic', 'E-Waste'];
const CITIZEN_NAME = 'Aarav Sharma';

export default function CitizenDashboard() {
  const { state, submitRequest, submitComplaint } = useEcoGrid();
  const impact = useImpact();

  const [category, setCategory] = useState<WasteCategory>('Organic');
  const [quantity, setQuantity] = useState('25');
  const [address, setAddress] = useState('C-42, Sector 12, Dwarka, New Delhi 110078');
  const [notice, setNotice] = useState<string | null>(null);

  const [complaintAddress, setComplaintAddress] = useState('C-42, Sector 12, Dwarka, New Delhi 110078');
  const [complaintText, setComplaintText] = useState('');
  const [complaintNotice, setComplaintNotice] = useState<string | null>(null);

  const myRequests = useMemo(
    () => state.requests.filter((r) => r.citizenName === CITIZEN_NAME).slice(0, 6),
    [state.requests],
  );

  const nearbyHubs = useMemo(
    () =>
      [...state.hubs]
        .map((hub) => ({ hub, km: distanceKm(CITIZEN_ORIGIN, hub) }))
        .sort((a, b) => a.km - b.km)
        .slice(0, 4),
    [state.hubs],
  );

  const qtyNumber = Number(quantity);
  const formValid = Number.isFinite(qtyNumber) && qtyNumber > 0 && address.trim().length > 5;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formValid) return;
    submitRequest({ citizenName: CITIZEN_NAME, category, quantityKg: Math.round(qtyNumber), address: address.trim() });
    setNotice(
      `Pickup request sent to the EcoGrid operator for ${Math.round(qtyNumber)} kg of ${category}. Track its live status below.`,
    );
    window.setTimeout(() => setNotice(null), 6000);
  };

  const handleComplaint = (e: React.FormEvent) => {
    e.preventDefault();
    if (complaintText.trim().length < 8) return;
    submitComplaint({
      address: complaintAddress.trim(),
      message: complaintText.trim(),
      requestId: myRequests[0]?.id ?? null,
      citizenName: CITIZEN_NAME,
    });
    setComplaintText('');
    setComplaintNotice('Complaint logged. The control room sees it in the audit trail immediately.');
    window.setTimeout(() => setComplaintNotice(null), 6000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Citizen Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Namaste Aarav. Request a waste pickup, track it live and see the hub network near you.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Diverted from landfill"
          value={impact.divertedKg.toLocaleString('en-IN')}
          unit="kg"
          hint="Composted or recycled across the network"
          icon={<Recycle className="h-5 w-5" />}
        />
        <StatCard
          label="CO₂e avoided"
          value={Math.round(impact.co2Kg).toLocaleString('en-IN')}
          unit="kg"
          hint="Estimated from waste category factors"
          icon={<Wind className="h-5 w-5" />}
          tone="cyan"
        />
        <StatCard
          label="Active requests"
          value={impact.activeRequests}
          hint="Network-wide pickups in progress"
          icon={<Truck className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="Network load"
          value={Math.round((impact.totalLoad / Math.max(1, impact.totalCapacity)) * 100)}
          unit="%"
          hint={`${impact.totalLoad.toLocaleString('en-IN')} of ${impact.totalCapacity.toLocaleString('en-IN')} kg`}
          icon={<Leaf className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      {notice ? (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{notice}</p>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <SectionHeading
            icon={<Package className="h-4 w-4" />}
            title="New waste pickup request"
            subtitle="Your request goes to the EcoGrid operator. The operator picks the hub and sends the job to the transporter."
          />
          <form className="space-y-4" onSubmit={handleSubmit}>
            <Field label="Waste category">
              <select
                className={inputClass}
                value={category}
                onChange={(e) => setCategory(e.target.value as WasteCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Quantity (kg)" hint="Approximate weight in kilograms">
              <input
                className={inputClass}
                type="number"
                min={1}
                max={5000}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </Field>
            <Field label="Pickup address (Delhi)">
              <textarea
                className={`${inputClass} min-h-[72px]`}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House, sector, locality, New Delhi PIN"
              />
            </Field>
            <button className={`${btnPrimary} w-full`} type="submit" disabled={!formValid}>
              <Send className="h-4 w-4" /> Submit pickup request
            </button>
            <p className="text-xs text-slate-400">
              The operator checks live hub capacity, assigns the EcoHub, then the transporter accepts the order.
            </p>
          </form>
        </Card>

        <Card className="lg:col-span-3">
          <SectionHeading
            icon={<Truck className="h-4 w-4" />}
            title="Live request tracker"
            subtitle="Pending → Assigned → Accepted → Collected → In Transit → Delivered → Processed"
          />
          <div className="space-y-4">
            {myRequests.length === 0 ? (
              <EmptyState title="No pickups yet" hint="Submit your first request to start tracking." />
            ) : (
              myRequests.map((r) => {
                const hub = state.hubs.find((h) => h.id === r.assignedHubId);
                return (
                  <div key={r.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-500">{r.id}</span>
                        <Badge tone="slate">{r.category}</Badge>
                        <span className="text-sm text-slate-600">{r.quantityKg} kg</span>
                      </div>
                      <StatusPill status={r.status} />
                    </div>
                    <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {r.address}
                    </p>
                    {hub ? (
                      <p className="mt-1 text-xs text-emerald-700">
                        Destination: {hub.name}
                        {r.actualDeliveredKg ? ` · actual ${r.actualDeliveredKg} kg` : ''}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-amber-700">
                        With the EcoGrid operator for hub assignment.
                      </p>
                    )}
                    <div className="mt-4">
                      <RequestTracker status={r.status} />
                    </div>
                    <p className="mt-2 text-right text-[11px] text-slate-400">
                      Updated {timeAgo(r.updatedAt)} · {formatDateTime(r.createdAt)}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionHeading
            icon={<MapPin className="h-4 w-4" />}
            title="Nearby EcoHubs"
            subtitle="Public capacity and availability, closest first."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {nearbyHubs.map(({ hub, km }) => {
              const pct = loadPctOf(hub);
              return (
                <div key={hub.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{hub.name}</p>
                      <p className="text-xs text-slate-500">{km.toFixed(1)} km away</p>
                    </div>
                    <HubStatusPill status={hub.status} />
                  </div>
                  <div className="mt-3">
                    <LoadBar pct={pct} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-xs text-slate-500">
                    <span>{pct}% loaded · {loadLabel(pct)}</span>
                    <span>{remainingPctOf(hub)}% free</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {hub.acceptedStreams.map((s) => (
                      <Badge key={s} tone="slate" className="text-[10px]">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <SectionHeading
            icon={<AlertCircle className="h-4 w-4" />}
            title="Report a missed pickup"
            subtitle="Complaints reach the control room and the audit log."
          />
          <form className="space-y-3" onSubmit={handleComplaint}>
            <Field label="Address">
              <input
                className={inputClass}
                value={complaintAddress}
                onChange={(e) => setComplaintAddress(e.target.value)}
              />
            </Field>
            <Field label="What went wrong?">
              <textarea
                className={`${inputClass} min-h-[80px]`}
                value={complaintText}
                onChange={(e) => setComplaintText(e.target.value)}
                placeholder="Example: truck did not arrive during the 8-10 am window."
              />
            </Field>
            <button
              className={`${btnSecondary} w-full`}
              type="submit"
              disabled={complaintText.trim().length < 8}
            >
              <AlertCircle className="h-4 w-4" /> Submit complaint
            </button>
            {complaintNotice ? <p className="text-xs text-emerald-700">{complaintNotice}</p> : null}
          </form>

          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Your recent reports
            </p>
            {state.complaints
              .filter((c) => c.citizenName === CITIZEN_NAME)
              .slice(0, 3)
              .map((c) => (
                <div key={c.id} className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-400">{c.id}</span>
                    <Badge tone={c.status === 'Open' ? 'amber' : c.status === 'Resolved' ? 'emerald' : 'sky'}>
                      {c.status}
                    </Badge>
                  </div>
                  <p className="mt-1">{c.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{timeAgo(c.createdAt)}</p>
                </div>
              ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
