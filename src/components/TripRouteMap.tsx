import { useMemo, useState } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import { MapPin, Navigation, Route } from 'lucide-react';
import { useEcoGrid } from '../context/EcoGridContext';
import { CITIZEN_ORIGIN } from '../data/seed';
import { distanceKm, loadPctOf } from '../services/recommendationEngine';
import { hubMarkerIcon, pickupMarkerIcon } from '../lib/leafletSetup';
import { Badge, Card, EmptyState, SectionHeading } from './ui';
import type { PickupRequest } from '../types';

/**
 * Route map for the transporter: shows the pickup point, the EcoHub chosen by
 * the operator and the line between them. Map tiles come from OpenStreetMap.
 */
export default function TripRouteMap({ trips }: { trips: PickupRequest[] }) {
  const { state } = useEcoGrid();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const defaultTrip = trips.find((t) => t.status !== 'Delivered') ?? trips[0] ?? null;
  const trip = trips.find((t) => t.id === selectedId) ?? defaultTrip;

  const view = useMemo(() => {
    if (!trip) return null;
    const pickup = {
      lat: trip.pickupLat ?? CITIZEN_ORIGIN.lat,
      lng: trip.pickupLng ?? CITIZEN_ORIGIN.lng,
    };
    const hub = state.hubs.find((h) => h.id === trip.assignedHubId) ?? null;
    const km = hub ? distanceKm(pickup, hub) : null;
    const center: [number, number] = hub
      ? [(pickup.lat + hub.lat) / 2, (pickup.lng + hub.lng) / 2]
      : [pickup.lat, pickup.lng];
    return { pickup, hub, km, center };
  }, [trip, state.hubs]);

  return (
    <Card>
      <SectionHeading
        icon={<Route className="h-4 w-4" />}
        title="Trip route map"
        subtitle="Pickup point, destination EcoHub and the route between them."
        action={<Badge tone="slate">{trips.length} trip{trips.length === 1 ? '' : 's'}</Badge>}
      />

      {!trip || !view ? (
        <EmptyState title="No trip to map" hint="Trips appear here after the operator assigns a hub." />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {trips.map((t) => {
              const active = t.id === trip.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'border-cyan-500 bg-cyan-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-cyan-300'
                  }`}
                >
                  {t.id}
                </button>
              );
            })}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200">
            <div className="h-[340px] w-full">
              <MapContainer
                key={trip.id}
                center={view.center}
                zoom={view.hub ? 12 : 13}
                scrollWheelZoom
                className="h-full w-full"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {view.hub ? (
                  <Polyline
                    positions={[
                      [view.pickup.lat, view.pickup.lng],
                      [view.hub.lat, view.hub.lng],
                    ]}
                    pathOptions={{ color: '#0891b2', weight: 4, dashArray: '10 8', opacity: 0.9 }}
                  />
                ) : null}
                <Marker position={[view.pickup.lat, view.pickup.lng]} icon={pickupMarkerIcon()}>
                  <Popup>
                    <div style={{ minWidth: 190 }}>
                      <strong>Pickup: {trip.citizenName}</strong>
                      <div style={{ fontSize: 12, color: '#475569' }}>{trip.address}</div>
                      <div style={{ marginTop: 6, fontSize: 12 }}>
                        {trip.quantityKg} kg {trip.category}
                      </div>
                    </div>
                  </Popup>
                </Marker>
                {view.hub ? (
                  <Marker
                    position={[view.hub.lat, view.hub.lng]}
                    icon={hubMarkerIcon(view.hub.id, loadPctOf(view.hub), view.hub.status)}
                  >
                    <Popup>
                      <div style={{ minWidth: 190 }}>
                        <strong>Deliver to {view.hub.name}</strong>
                        <div style={{ fontSize: 12, color: '#475569' }}>{view.hub.address}</div>
                        <div style={{ marginTop: 6, fontSize: 12 }}>
                          Load {loadPctOf(view.hub)}% · {view.hub.status}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                ) : null}
              </MapContainer>
            </div>
            <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full border-2 border-white bg-teal-600 ring-1 ring-teal-600" /> Pickup
                point
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-emerald-500" /> Destination EcoHub
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-5 border-t-2 border-dashed border-cyan-600" /> Route
              </span>
              {view.km !== null ? (
                <span className="ml-auto flex items-center gap-1.5 font-medium text-slate-700">
                  <Navigation className="h-3.5 w-3.5" /> {view.km.toFixed(1)} km to destination
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-teal-600" /> Pick up from
              </p>
              <p className="mt-1 text-sm text-slate-700">{trip.address}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {trip.citizenName} · {trip.quantityKg} kg {trip.category}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50/70 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">Deliver to</p>
              <p className="mt-1 text-sm font-semibold text-emerald-900">
                {view.hub ? view.hub.name : 'Waiting for the operator'}
              </p>
              <p className="mt-0.5 text-xs text-emerald-700">
                {view.hub ? view.hub.address : 'The operator assigns the hub before dispatch.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
