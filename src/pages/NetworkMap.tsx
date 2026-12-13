import { useMemo } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import { useEcoGrid } from '../context/EcoGridContext';
import { loadPctOf, remainingPctOf, spareKgOf } from '../services/recommendationEngine';
import { loadLabel } from '../lib/utils';
import { hubMarkerIcon } from '../lib/leafletSetup';
import { Badge, Card, LoadBar, SectionHeading, HubStatusPill } from '../components/ui';
import { Layers, Radio } from 'lucide-react';

const center: [number, number] = [28.6, 77.1];

export default function NetworkMap() {
  const { state } = useEcoGrid();

  const routes = useMemo(
    () =>
      state.requests
        .filter((r) => r.status !== 'Processed' && r.assignedHubId && r.sourceHubId && r.assignedHubId !== r.sourceHubId)
        .map((r) => {
          const from = state.hubs.find((h) => h.id === r.sourceHubId);
          const to = state.hubs.find((h) => h.id === r.assignedHubId);
          return from && to
            ? {
                id: r.id,
                from,
                to,
                status: r.status,
                path: [
                  [from.lat, from.lng] as [number, number],
                  [to.lat, to.lng] as [number, number],
                ],
              }
            : null;
        })
        .filter((r): r is NonNullable<typeof r> => r !== null),
    [state.requests, state.hubs],
  );

  const networkLoad = state.hubs.reduce((a, h) => a + h.currentLoadKg, 0);
  const networkCapacity = state.hubs.reduce((a, h) => a + h.capacityKg, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Delhi Network Map</h1>
          <p className="mt-1 text-sm text-slate-500">
            5 EcoHubs colour-coded by live load. Dashed lines are active diversion routes.
          </p>
        </div>
        <Badge tone="cyan">
          <Radio className="h-3 w-3" /> Simulated telemetry · refreshes with app state
        </Badge>
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="h-[460px] w-full">
          <MapContainer center={center} zoom={11} scrollWheelZoom className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {routes.map((r) => (
              <Polyline
                key={r.id}
                positions={r.path}
                pathOptions={{ color: '#0891b2', weight: 3, dashArray: '8 8', opacity: 0.9 }}
              />
            ))}
            {state.hubs.map((hub) => {
              const pct = loadPctOf(hub);
              return (
                <Marker key={hub.id} position={[hub.lat, hub.lng]} icon={hubMarkerIcon(hub.id, pct, hub.status)}>
                  <Popup>
                    <div style={{ minWidth: 200 }}>
                      <strong>{hub.name}</strong>
                      <div style={{ fontSize: 12, color: '#475569' }}>{hub.address}</div>
                      <div style={{ marginTop: 8, fontSize: 12 }}>
                        <div>
                          Load: <strong>{pct}%</strong> ({hub.currentLoadKg.toLocaleString('en-IN')} /{' '}
                          {hub.capacityKg.toLocaleString('en-IN')} kg)
                        </div>
                        <div>Remaining: {spareKgOf(hub).toLocaleString('en-IN')} kg</div>
                        <div>Status: {hub.status}</div>
                        <div>Accepts: {hub.acceptedStreams.join(', ')}</div>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>
        <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded" style={{ background: '#059669' }} /> &lt; 50% load
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded" style={{ background: '#f59e0b' }} /> 50–84% load
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded" style={{ background: '#e11d48' }} /> ≥ 85% overload alert
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-cyan-600" /> Active diversion route
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5" /> Network load {Math.round((networkLoad / networkCapacity) * 100)}%
          </span>
        </div>
      </Card>

      <Card>
        <SectionHeading title="Hub status board" subtitle="Public capacity view — same data the engine reads." />
        <div className="grid gap-3 md:grid-cols-2">
          {state.hubs.map((hub) => {
            const pct = loadPctOf(hub);
            return (
              <div key={hub.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{hub.name}</p>
                    <p className="text-xs text-slate-500">{hub.address}</p>
                  </div>
                  <HubStatusPill status={hub.status} />
                </div>
                <div className="mt-2.5">
                  <LoadBar pct={pct} />
                </div>
                <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {hub.currentLoadKg.toLocaleString('en-IN')} / {hub.capacityKg.toLocaleString('en-IN')} kg ·{' '}
                    {pct}% ({loadLabel(pct)})
                  </span>
                  <span>{remainingPctOf(hub)}% free</span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
