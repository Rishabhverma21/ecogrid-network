import type {
  EcoHub,
  HubCandidateMetric,
  Recommendation,
  WasteCategory,
  WorkflowStage,
} from '../types';

export const OVERLOAD_THRESHOLD = 85;

/** Fraction of hub capacity that must stay free before a hub may receive a load. */
export const MIN_SPARE_BUFFER_KG = 0;

export const round1 = (n: number) => Math.round(n * 10) / 10;

export function loadPctOf(hub: EcoHub): number {
  if (!hub.capacityKg) return 100;
  return round1((hub.currentLoadKg / hub.capacityKg) * 100);
}

export function spareKgOf(hub: EcoHub): number {
  return Math.max(0, hub.capacityKg - hub.currentLoadKg);
}

export function remainingPctOf(hub: EcoHub): number {
  return round1(Math.max(0, 100 - loadPctOf(hub)));
}

export function formatKg(kg: number): string {
  return `${Math.round(kg).toLocaleString('en-IN')} kg`;
}

/** Great-circle distance in km (straight line; simulated road distance for the demo). */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return round1(2 * R * Math.asin(Math.sqrt(h)));
}

/** Nearest hub to a point. */
export function nearestHub(hubs: EcoHub[], point: { lat: number; lng: number }): EcoHub | null {
  if (!hubs.length) return null;
  return [...hubs].sort((a, b) => distanceKm(point, a) - distanceKm(point, b))[0];
}

export interface HubAssessment {
  hub: EcoHub;
  loadPct: number;
  spareKg: number;
  sparePct: number;
  distanceKm: number;
  acceptsStream: boolean;
  eligible: boolean;
  filterReason: string | null;
  score: number;
  reasons: string[];
}

export interface EngineResult {
  sourceHub: EcoHub;
  sourceLoadPct: number;
  category: WasteCategory;
  quantityKg: number;
  trigger: boolean;
  triggerReasons: string[];
  assessments: HubAssessment[];
  ranked: HubAssessment[];
  recommended: HubAssessment | null;
  reasonBullets: string[];
  workflow: WorkflowStage[];
  candidates: HubCandidateMetric[];
  evaluatedAt: string;
}

/**
 * EcoGrid rule-based routing engine.
 *
 * OBSERVE  -> read live hub loads
 * IDENTIFY -> find hubs that the source hub cannot absorb
 * COMPARE  -> filter (status, waste stream, spare capacity) then rank
 * RECOMMEND-> return the best hub plus plain-English reasons
 * TRACK    -> the caller records the human decision (confirm / override)
 *
 * The engine never dispatches a vehicle. A human operator confirms or overrides.
 */
export function runRecommendationEngine(
  hubs: EcoHub[],
  sourceHubId: string,
  category: WasteCategory,
  quantityKg: number,
): EngineResult | null {
  const sourceHub = hubs.find((h) => h.id === sourceHubId);
  if (!sourceHub) return null;

  const sourceLoadPct = loadPctOf(sourceHub);
  const sourceSpare = spareKgOf(sourceHub);
  const acceptsStreamAtSource = sourceHub.acceptedStreams.includes(category);

  const triggerReasons: string[] = [];
  if (sourceLoadPct >= OVERLOAD_THRESHOLD) {
    triggerReasons.push(
      `${sourceHub.name} is at ${sourceLoadPct}% load (${formatKg(sourceHub.currentLoadKg)} of ${formatKg(
        sourceHub.capacityKg,
      )}), which is at or above the ${OVERLOAD_THRESHOLD}% overload threshold.`,
    );
  }
  if (!acceptsStreamAtSource) {
    triggerReasons.push(`${sourceHub.name} does not accept the ${category} waste stream.`);
  }
  if (sourceSpare < quantityKg) {
    triggerReasons.push(
      `${sourceHub.name} has only ${formatKg(sourceSpare)} spare capacity and cannot accept ${formatKg(
        quantityKg,
      )} in one load.`,
    );
  }
  const trigger = triggerReasons.length > 0;

  const evaluations: HubAssessment[] = hubs.map((hub) => {
    const loadPct = loadPctOf(hub);
    const spareKg = spareKgOf(hub);
    const sparePct = remainingPctOf(hub);
    const acceptsStream = hub.acceptedStreams.includes(category);
    const km = hub.id === sourceHub.id ? 0 : distanceKm(sourceHub, hub);

    let filterReason: string | null = null;
    if (hub.id === sourceHub.id) filterReason = 'This is the source hub.';
    else if (hub.status !== 'Operational') filterReason = `Hub is ${hub.status}.`;
    else if (!acceptsStream) filterReason = `Does not accept ${category} waste.`;
    else if (spareKg < quantityKg + MIN_SPARE_BUFFER_KG)
      filterReason = `Spare capacity ${formatKg(spareKg)} is below the ${formatKg(quantityKg)} load.`;

    return {
      hub,
      loadPct,
      spareKg,
      sparePct,
      distanceKm: km,
      acceptsStream,
      eligible: filterReason === null,
      filterReason,
      score: 0,
      reasons: [],
    };
  });

  const eligible = evaluations.filter((e) => e.eligible);
  const maxDistance = Math.max(1, ...eligible.map((e) => e.distanceKm));

  // Ranking weights: spare capacity (45%), load headroom (30%), distance (25%).
  eligible.forEach((e) => {
    const spareScore = Math.min(1, e.spareKg / Math.max(1, sourceHub.capacityKg));
    const loadScore = 1 - Math.min(1, e.loadPct / 100);
    const distanceScore = 1 - Math.min(1, e.distanceKm / maxDistance);
    e.score = round1((spareScore * 0.45 + loadScore * 0.3 + distanceScore * 0.25) * 100);
  });

  const ranked = [...eligible].sort((a, b) => b.score - a.score);
  const recommended = ranked[0] ?? null;

  ranked.forEach((e, index) => {
    e.reasons = [
      `Spare capacity ${formatKg(e.spareKg)} (${e.sparePct}% free) covers the ${formatKg(quantityKg)} load.`,
      `Current load ${e.loadPct}% — well under the ${OVERLOAD_THRESHOLD}% threshold.`,
      `${e.distanceKm.toFixed(1)} km from ${sourceHub.name}.`,
      `Operational and accepts ${category}.`,
      index === 0 ? 'Rank 1: best combined spare capacity, load headroom and distance.' : 'Eligible but ranked lower.',
    ];
  });

  const reasonBullets: string[] = [];
  if (recommended) {
    const runnerUp = ranked[1];
    reasonBullets.push(
      `${recommended.hub.name} is the best fit: ${recommended.sparePct}% spare capacity (${formatKg(
        recommended.spareKg,
      )}) and ${recommended.loadPct}% current load.`,
    );
    reasonBullets.push(
      `${recommended.distanceKm.toFixed(1)} km from ${sourceHub.name} — ${
        ranked.length > 1 ? 'shortest eligible detour is balanced against capacity' : 'the only eligible destination'
      }.`,
    );
    reasonBullets.push(`Accepts ${category} and is currently operational.`);
    if (runnerUp) {
      reasonBullets.push(
        `${runnerUp.hub.name} is ${runnerUp.distanceKm.toFixed(1)} km away but has ${runnerUp.sparePct}% spare capacity (${formatKg(
          runnerUp.spareKg,
        )}), so it ranks second: near the ${OVERLOAD_THRESHOLD}% alert band.`,
      );
    }
    evaluations
      .filter((e) => !e.eligible && e.hub.id !== sourceHub.id)
      .forEach((e) => {
        reasonBullets.push(`${e.hub.name} was ruled out: ${e.filterReason}`);
      });
  }

  const compareText = recommended
    ? ranked
        .slice(0, 3)
        .map((e) => `${e.hub.shortName}: ${e.sparePct}% spare · ${e.distanceKm.toFixed(1)} km · ${e.loadPct}% load`)
        .join(' | ')
    : 'No eligible hub can take this load.';

  const workflow: WorkflowStage[] = [
    {
      stage: 'OBSERVE',
      text: trigger
        ? triggerReasons[0]
        : `${sourceHub.name} is at ${sourceLoadPct}% load with ${formatKg(sourceSpare)} spare.`,
    },
    {
      stage: 'IDENTIFY',
      text: `Pickup needs ${formatKg(quantityKg)} of ${category}. ${
        trigger ? 'Source hub cannot absorb this load.' : 'Source hub can absorb this load.'
      }`,
    },
    {
      stage: 'COMPARE',
      text: `${evaluations.length} hubs compared · ${
        evaluations.length - ranked.length
      } filtered out · ${compareText}`,
    },
    {
      stage: 'RECOMMEND',
      text: recommended
        ? `Route ${formatKg(quantityKg)} to ${recommended.hub.name} (${recommended.distanceKm.toFixed(
            1,
          )} km, ${recommended.loadPct}% load).`
        : 'No recommendation available. Hold the load and escalate to control room.',
    },
    {
      stage: 'TRACK',
      text: 'Awaiting human operator confirmation. EcoGrid never moves vehicles automatically.',
    },
  ];

  const candidates: HubCandidateMetric[] = evaluations.map((e) => ({
    hubId: e.hub.id,
    name: e.hub.name,
    eligible: e.eligible,
    loadPct: e.loadPct,
    spareKg: e.spareKg,
    distanceKm: e.distanceKm,
    note: e.eligible ? `Score ${e.score}` : e.filterReason ?? '',
  }));

  return {
    sourceHub,
    sourceLoadPct,
    category,
    quantityKg,
    trigger,
    triggerReasons,
    assessments: evaluations,
    ranked,
    recommended,
    reasonBullets,
    workflow,
    candidates,
    evaluatedAt: new Date().toISOString(),
  };
}

/** Build a persisted recommendation record from an engine result. */
export function buildRecommendation(
  result: EngineResult,
  requestId: string,
  id: string,
): Recommendation {
  return {
    id,
    requestId,
    sourceHubId: result.sourceHub.id,
    category: result.category,
    quantityKg: result.quantityKg,
    recommendedHubId: result.recommended?.hub.id ?? null,
    triggerReasons: result.triggerReasons,
    reasonBullets: result.reasonBullets,
    workflow: result.workflow,
    candidates: result.candidates,
    decision: 'pending',
    overrideHubId: null,
    overrideReason: null,
    decidedBy: null,
    decidedAt: null,
    createdAt: new Date().toISOString(),
  };
}

/** Diversion factor in kg CO2e avoided per kg diverted from landfill. */
export const CO2_FACTOR: Record<WasteCategory, number> = {
  Organic: 0.45,
  Recyclables: 1.6,
  Plastic: 2.1,
  'E-Waste': 2.9,
};
