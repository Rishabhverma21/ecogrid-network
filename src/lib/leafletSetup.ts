import L from 'leaflet';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';
import { loadColor } from './utils';

/* Fix Leaflet's default marker icon paths under Vite. */
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });

/** Lettered square marker for an EcoHub, coloured by live load. */
export function hubMarkerIcon(hubId: string, pct: number, status: string): L.DivIcon {
  const color = status === 'Operational' ? loadColor(pct) : '#94a3b8';
  return L.divIcon({
    className: 'ecogrid-hub-marker',
    html: `<div style="
        width:34px;height:34px;border-radius:12px;background:${color};
        border:3px solid #ffffff;box-shadow:0 6px 16px rgba(15,23,42,.28);
        display:flex;align-items:center;justify-content:center;
        color:#fff;font:700 12px/1 Inter,system-ui,sans-serif;">${hubId.replace('HUB-', '')}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
  });
}

/** Green pin for the citizen pickup point. */
export function pickupMarkerIcon(): L.DivIcon {
  return L.divIcon({
    className: 'ecogrid-pickup-marker',
    html: `<div style="
        width:32px;height:32px;border-radius:50% 50% 50% 4px;background:#0d9488;
        border:3px solid #ffffff;box-shadow:0 6px 16px rgba(15,23,42,.28);
        transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;">
        <span style="transform:rotate(45deg);color:#fff;font:700 12px/1 Inter,system-ui,sans-serif;">P</span>
      </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 28],
    popupAnchor: [0, -24],
  });
}
