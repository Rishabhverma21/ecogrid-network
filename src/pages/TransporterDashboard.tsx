import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Compass,
  MapPin,
  Navigation,
  PackageCheck,
  Route,
  Truck,
} from 'lucide-react';
import { useEcoGrid } from '../context/EcoGridContext';
import { distanceKm } from '../services/recommendationEngine';
import { formatDateTime, timeAgo } from '../lib/utils';
import {
  Badge,
  Card,
  EmptyState,
  Field,
  SectionHeading,
  StatCard,
  StatusPill,
  btnCyan,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/ui';
import TripRouteMap from '../components/TripRouteMap';

const TRANSPORTER_NAME = 'Ravi Kumar';

export default function TransporterDashboard() {
  const { state, updateStatus, confirmDelivery, acceptTrip } = useEcoGrid();
  const [deliveryInputs, setDeliveryInputs] = useState<Record<string, string>>({});

  const activeTrips = useMemo(
    () =>
      state.requests.filter(
        (r) =>
          r.status === 'Assigned' ||
          r.status === 'Accepted' ||
          r.status === 'Collected' ||
          r.status === 'In Transit' ||
          r.status === 'Delivered',
      ),
    [state.requests],
  );

  const history = useMemo(
    () => state.requests.filter((r) => r.status === 'Processed'),
    [state.requests],
  );

  const hubName = (id: string | null) => state.hubs.find((h) => h.id === id)?.name ?? 'Not assigned yet';

  const awaitingAcceptance = state.requests.filter((r) => r.status === 'Assigned').length;

  const pendingDeliveryTotal = state.requests
    .filter((r) => r.status === 'In Transit')
    .reduce((a, r) => a + r.quantityKg, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Transporter Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Ravi Kumar · vehicle DL-1C-4829 · accept the operator's pickup orders, follow the route and report delivery.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Orders to accept"
          value={awaitingAcceptance}
          hint="Sent by the operator"
          icon={<ClipboardList className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Load in transit"
          value={pendingDeliveryTotal.toLocaleString('en-IN')}
          unit="kg"
          hint="Awaiting delivery confirmation"
          icon={<Navigation className="h-5 w-5" />}
          tone="cyan"
        />
        <StatCard
          label="Completed trips"
          value={history.length}
          hint="Closed after hub processing"
          icon={<PackageCheck className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      <TripRouteMap trips={activeTrips} />

      <div className="space-y-4">
        <SectionHeading
          icon={<Route className="h-4 w-4" />}
          title="Assigned trips"
          subtitle="Accept the order, then report each step. Every dashboard updates instantly."
          action={<Badge tone="slate">{activeTrips.length} open</Badge>}
        />

        {activeTrips.length === 0 ? (
          <Card>
            <EmptyState
              title="No open trips"
              hint="Orders appear here after the operator assigns a hub and sends them to you."
            />
          </Card>
        ) : (
          activeTrips.map((trip) => {
            const assignedHub = state.hubs.find((h) => h.id === trip.assignedHubId);
            const sourceHub = state.hubs.find((h) => h.id === trip.sourceHubId);
            const storedRec = state.recommendations.find((r) => r.requestId === trip.id);
            const km =
              assignedHub && trip.pickupLat && trip.pickupLng
                ? distanceKm({ lat: trip.pickupLat, lng: trip.pickupLng }, assignedHub)
                : null;

            const deliveryValue = deliveryInputs[trip.id] ?? String(trip.quantityKg);
            const deliveryValid = Number(deliveryValue) > 0;
            const orderFromOperator = trip.status === 'Assigned';

            return (
              <Card key={trip.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">{trip.id}</span>
                      <Badge tone="slate">{trip.category}</Badge>
                      <span className="text-sm font-medium text-slate-700">{trip.quantityKg} kg</span>
                      {trip.actualDeliveredKg ? (
                        <Badge tone="emerald">Actual {trip.actualDeliveredKg} kg</Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-800">{trip.citizenName}</p>
                  </div>
                  <StatusPill status={trip.status} />
                </div>

                {orderFromOperator ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                    New order from the operator. Accept it to start this trip.
                  </p>
                ) : null}

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pick up from</p>
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-700">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                      {trip.address}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {trip.citizenName} · {trip.quantityKg} kg {trip.category}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/60 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                      Deliver to EcoHub
                    </p>
                    <p className="mt-1 text-sm font-semibold text-emerald-900">
                      {assignedHub ? assignedHub.name : 'Awaiting operator assignment'}
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-700">
                      {assignedHub ? assignedHub.address : 'The operator picks the hub from live capacity.'}
                    </p>
                    {km !== null ? (
                      <p className="mt-1 text-xs font-medium text-emerald-700">{km.toFixed(1)} km from pickup</p>
                    ) : null}
                  </div>
                </div>

                {storedRec ? (
                  <div className="rounded-xl border border-cyan-200 bg-cyan-50/50 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-cyan-800">
                      <Compass className="h-3.5 w-3.5" /> Operator routing decision
                    </p>
                    <p className="mt-1 text-xs text-cyan-900">
                      {storedRec.decision === 'overridden'
                        ? `Operator chose ${hubName(storedRec.overrideHubId)} instead of ${hubName(
                            storedRec.recommendedHubId,
                          )}${storedRec.overrideReason ? ` — ${storedRec.overrideReason}` : ''}.`
                        : `Operator confirmed the engine pick: ${hubName(storedRec.recommendedHubId)}.`}
                      {storedRec.decidedBy ? ` By ${storedRec.decidedBy}.` : ''}
                    </p>
                    {sourceHub ? (
                      <p className="mt-1 text-[11px] text-cyan-700">Nearest hub to the pickup: {sourceHub.name}</p>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    className={btnCyan}
                    disabled={trip.status !== 'Assigned'}
                    onClick={() => acceptTrip(trip.id, TRANSPORTER_NAME)}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Accept order
                  </button>
                  <button
                    className={btnSecondary}
                    disabled={trip.status !== 'Accepted'}
                    onClick={() => updateStatus(trip.id, 'Collected', TRANSPORTER_NAME)}
                  >
                    <Truck className="h-4 w-4" /> Mark Collected
                  </button>
                  <button
                    className={btnSecondary}
                    disabled={trip.status !== 'Collected'}
                    onClick={() => updateStatus(trip.id, 'In Transit', TRANSPORTER_NAME)}
                  >
                    <Navigation className="h-4 w-4" /> Mark In Transit
                  </button>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="w-32">
                      <Field label="Delivered kg">
                        <input
                          className={inputClass}
                          type="number"
                          min={1}
                          value={deliveryValue}
                          onChange={(e) => setDeliveryInputs((prev) => ({ ...prev, [trip.id]: e.target.value }))}
                          disabled={trip.status === 'Delivered'}
                        />
                      </Field>
                    </div>
                    <button
                      className={btnPrimary}
                      disabled={trip.status !== 'In Transit' || !deliveryValid}
                      onClick={() => {
                        confirmDelivery(trip.id, Number(deliveryValue), TRANSPORTER_NAME);
                        setDeliveryInputs((prev) => {
                          const next = { ...prev };
                          delete next[trip.id];
                          return next;
                        });
                      }}
                    >
                      <PackageCheck className="h-4 w-4" /> Report delivered
                    </button>
                  </div>
                  <span className="ml-auto text-[11px] text-slate-400">Last update {timeAgo(trip.updatedAt)}</span>
                </div>
                {trip.status === 'Delivered' ? (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Delivery reported. The destination operator must confirm receipt and then log processing.
                  </p>
                ) : null}
              </Card>
            );
          })
        )}
      </div>

      <Card>
        <SectionHeading
          icon={<ClipboardList className="h-4 w-4" />}
          title="Completed trip history"
          subtitle="Trips closed after the hub processed the waste."
        />
        {history.length === 0 ? (
          <EmptyState title="No completed trips yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2 pr-3 font-medium">Request</th>
                  <th className="py-2 pr-3 font-medium">Waste</th>
                  <th className="py-2 pr-3 font-medium">Destination</th>
                  <th className="py-2 pr-3 font-medium">Delivered</th>
                  <th className="py-2 pr-3 font-medium">Closed</th>
                </tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-3 font-mono text-xs text-slate-500">{r.id}</td>
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-1.5">
                        {r.category} {r.quantityKg} kg <ArrowRight className="h-3 w-3 text-slate-400" />
                      </span>
                    </td>
                    <td className="py-2 pr-3">{hubName(r.assignedHubId)}</td>
                    <td className="py-2 pr-3 text-emerald-700">
                      {r.actualDeliveredKg ? `${r.actualDeliveredKg} kg` : '—'}
                    </td>
                    <td className="py-2 pr-3 text-xs text-slate-500">{formatDateTime(r.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
