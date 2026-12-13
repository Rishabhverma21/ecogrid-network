import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react';
import type {
  AuditEntry,
  AuditKind,
  Complaint,
  Delivery,
  DemoState,
  DemoUser,
  EcoGridState,
  EcoHub,
  HubStatus,
  PickupRequest,
  ProcessingInput,
  ProcessingRecord,
  Recommendation,
  RequestStatus,
  Role,
  WasteCategory,
} from '../types';
import { CITIZEN_ORIGIN, createInitialState } from '../data/seed';
import {
  CO2_FACTOR,
  buildRecommendation,
  distanceKm,
  loadPctOf,
  nearestHub,
  runRecommendationEngine,
  spareKgOf,
} from '../services/recommendationEngine';
import { nextRequestId, uid } from '../lib/utils';

const STORAGE_KEY = 'ecogrid_state_v1';

/* ------------------------------- helpers -------------------------------- */

function makeAudit(
  actor: string,
  role: Role,
  kind: AuditKind,
  action: string,
  detail: string,
): AuditEntry {
  return { id: uid('AUD'), at: new Date().toISOString(), actor, role, kind, action, detail };
}

function pushAudit(state: EcoGridState, ...entries: AuditEntry[]): AuditEntry[] {
  return [...entries, ...state.audit].slice(0, 500);
}

function hubName(state: EcoGridState, id: string | null): string {
  if (!id) return '—';
  return state.hubs.find((h) => h.id === id)?.name ?? id;
}

function addAudit(
  state: EcoGridState,
  actor: string,
  role: Role,
  kind: AuditKind,
  action: string,
  detail: string,
): AuditEntry[] {
  return pushAudit(state, makeAudit(actor, role, kind, action, detail));
}

/** Nearest operational hub to the citizen origin that accepts the stream. */
function pickSourceHub(hubs: EcoHub[], category: WasteCategory): EcoHub | null {
  const candidates = hubs.filter(
    (h) => h.status === 'Operational' && h.acceptedStreams.includes(category),
  );
  const pool = candidates.length ? candidates : hubs;
  return nearestHub(pool, CITIZEN_ORIGIN);
}

/* --------------------------- state transitions -------------------------- */

function applyStatus(
  state: EcoGridState,
  requestId: string,
  status: RequestStatus,
  actor: string,
  role: Role,
): EcoGridState {
  const request = state.requests.find((r) => r.id === requestId);
  if (!request) return state;
  const now = new Date().toISOString();
  return {
    ...state,
    requests: state.requests.map((r) =>
      r.id === requestId ? { ...r, status, updatedAt: now } : r,
    ),
    audit: addAudit(
      state,
      actor,
      role,
      'status',
      `Status → ${status}`,
      `${requestId} · ${request.category} · ${request.quantityKg} kg`,
    ),
  };
}

function applyConfirmRecommendation(
  state: EcoGridState,
  recId: string,
  actor: string,
): EcoGridState {
  const rec = state.recommendations.find((r) => r.id === recId);
  if (!rec || !rec.recommendedHubId) return state;
  const now = new Date().toISOString();
  return {
    ...state,
    recommendations: state.recommendations.map((r) =>
      r.id === recId
        ? { ...r, decision: 'confirmed', decidedBy: actor, decidedAt: now, overrideHubId: null, overrideReason: null }
        : r,
    ),
    requests: state.requests.map((r) =>
      r.id === rec.requestId
        ? { ...r, status: 'Assigned', assignedHubId: rec.recommendedHubId, transporterId: 'T-01', updatedAt: now }
        : r,
    ),
    audit: addAudit(
      state,
      actor,
      'operator',
      'recommendation',
      'Recommendation confirmed',
      `${rec.id} · ${rec.requestId} routed to ${hubName(state, rec.recommendedHubId)} (${rec.quantityKg} kg ${rec.category})`,
    ),
  };
}

function applyOverride(
  state: EcoGridState,
  recId: string,
  hubId: string,
  reason: string,
  actor: string,
): EcoGridState {
  const rec = state.recommendations.find((r) => r.id === recId);
  if (!rec) return state;
  const now = new Date().toISOString();
  return {
    ...state,
    recommendations: state.recommendations.map((r) =>
      r.id === recId
        ? {
            ...r,
            decision: 'overridden',
            overrideHubId: hubId,
            overrideReason: reason,
            decidedBy: actor,
            decidedAt: now,
          }
        : r,
    ),
    requests: state.requests.map((r) =>
      r.id === rec.requestId
        ? { ...r, status: 'Assigned', assignedHubId: hubId, transporterId: 'T-01', updatedAt: now }
        : r,
    ),
    audit: addAudit(
      state,
      actor,
      'operator',
      'override',
      'Recommendation overridden',
      `${rec.id} · ${rec.requestId} sent to ${hubName(state, hubId)} instead of ${hubName(
        state,
        rec.recommendedHubId,
      )}. Reason: ${reason}`,
    ),
  };
}

/** Operator assigns a destination hub manually and dispatches the job to the transporter. */
function applyAssignRequest(
  state: EcoGridState,
  requestId: string,
  hubId: string,
  actor: string,
  note: string,
): EcoGridState {
  const request = state.requests.find((r) => r.id === requestId);
  const hub = state.hubs.find((h) => h.id === hubId);
  if (!request || !hub) return state;
  const now = new Date().toISOString();

  return {
    ...state,
    requests: state.requests.map((r) =>
      r.id === requestId
        ? {
            ...r,
            status: 'Assigned',
            assignedHubId: hubId,
            transporterId: 'T-01',
            updatedAt: now,
          }
        : r,
    ),
    recommendations: state.recommendations.map((rec) => {
      if (rec.requestId !== requestId || rec.decision !== 'pending') return rec;
      const differs = rec.recommendedHubId !== hubId;
      return {
        ...rec,
        decision: differs ? 'overridden' : 'confirmed',
        overrideHubId: differs ? hubId : null,
        overrideReason: differs ? note || 'Operator chose a different hub.' : null,
        decidedBy: actor,
        decidedAt: now,
      };
    }),
    audit: addAudit(
      state,
      actor,
      'operator',
      'recommendation',
      'Hub assigned and dispatched',
      `${requestId} · ${request.quantityKg} kg ${request.category} → ${hub.name} (${loadPctOf(hub)}% load, ${spareKgOf(
        hub,
      ).toLocaleString('en-IN')} kg spare) · sent to transporter Ravi Kumar${note ? ` · ${note}` : ''}`,
    ),
  };
}

function applyDelivery(
  state: EcoGridState,
  requestId: string,
  actualKg: number,
  actor: string,
): EcoGridState {
  const request = state.requests.find((r) => r.id === requestId);
  if (!request || !request.assignedHubId) return state;
  const now = new Date().toISOString();
  const weight = Math.max(0, Math.round(actualKg));
  const delivery: Delivery = {
    id: uid('DLV'),
    requestId,
    hubId: request.assignedHubId,
    category: request.category,
    weightKg: weight,
    transporterName: actor,
    status: 'Pending Confirmation',
    createdAt: now,
    confirmedAt: null,
  };
  return {
    ...state,
    deliveries: [delivery, ...state.deliveries],
    requests: state.requests.map((r) =>
      r.id === requestId
        ? { ...r, status: 'Delivered', actualDeliveredKg: weight, updatedAt: now }
        : r,
    ),
    hubs: state.hubs.map((h) =>
      h.id === request.assignedHubId ? { ...h, currentLoadKg: h.currentLoadKg + weight } : h,
    ),
    audit: addAudit(
      state,
      actor,
      'transporter',
      'delivery',
      'Delivery confirmed',
      `${requestId} · ${weight} kg ${request.category} delivered to ${hubName(
        state,
        request.assignedHubId,
      )} — awaiting operator confirmation`,
    ),
  };
}

function applyConfirmIncoming(
  state: EcoGridState,
  deliveryId: string,
  actor: string,
): EcoGridState {
  const delivery = state.deliveries.find((d) => d.id === deliveryId);
  if (!delivery) return state;
  const now = new Date().toISOString();
  return {
    ...state,
    deliveries: state.deliveries.map((d) =>
      d.id === deliveryId ? { ...d, status: 'Confirmed', confirmedAt: now } : d,
    ),
    audit: addAudit(
      state,
      actor,
      'operator',
      'delivery',
      'Incoming delivery accepted',
      `${delivery.id} · ${delivery.weightKg} kg ${delivery.category} accepted at ${hubName(
        state,
        delivery.hubId,
      )} for ${delivery.requestId}`,
    ),
  };
}

function applyProcessing(
  state: EcoGridState,
  input: ProcessingInput,
  actor: string,
): EcoGridState {
  const hub = state.hubs.find((h) => h.id === input.hubId);
  if (!hub) return state;
  const weight = Math.max(0, Math.round(input.weightKg));
  const record: ProcessingRecord = {
    id: uid('PRC'),
    hubId: input.hubId,
    requestId: input.requestId ?? null,
    category: input.category,
    weightKg: weight,
    method: input.method,
    note: input.note,
    createdAt: new Date().toISOString(),
    loggedBy: actor,
  };
  const freesCapacity = input.method !== 'Pending';
  const nextLoad = freesCapacity ? Math.max(0, hub.currentLoadKg - weight) : hub.currentLoadKg;

  return {
    ...state,
    processing: [record, ...state.processing],
    requests: input.requestId
      ? state.requests.map((r) =>
          r.id === input.requestId
            ? { ...r, status: 'Processed', updatedAt: new Date().toISOString() }
            : r,
        )
      : state.requests,
    hubs: state.hubs.map((h) => (h.id === input.hubId ? { ...h, currentLoadKg: nextLoad } : h)),
    audit: addAudit(
      state,
      actor,
      'operator',
      'processing',
      'Processing logged',
      `${hub.shortName} · ${weight} kg ${input.category} ${input.method.toLowerCase()}${
        freesCapacity ? ` — load freed, ${nextLoad.toLocaleString('en-IN')} kg now in hub` : ''
      }${input.note ? ` · ${input.note}` : ''}`,
    ),
  };
}

/* -------------------------------- demo ---------------------------------- */

function clearDemoArtifacts(state: EcoGridState): EcoGridState {
  const demoIds = new Set(state.requests.filter((r) => r.isDemo).map((r) => r.id));
  return {
    ...state,
    requests: state.requests.filter((r) => !demoIds.has(r.id)),
    recommendations: state.recommendations.filter((r) => !demoIds.has(r.requestId)),
    deliveries: state.deliveries.filter((d) => !demoIds.has(d.requestId)),
    processing: state.processing.filter((p) => !p.requestId || !demoIds.has(p.requestId)),
  };
}

function startDemoScenario(state: EcoGridState): EcoGridState {
  const cleaned = clearDemoArtifacts(state);
  const hubs = cleaned.hubs.map((h) => {
    if (h.id === 'HUB-A')
      return { ...h, status: 'Operational' as HubStatus, currentLoadKg: Math.round(h.capacityKg * 0.95) };
    if (h.id === 'HUB-B')
      return {
        ...h,
        status: 'Operational' as HubStatus,
        acceptedStreams: ['Organic', 'Recyclables', 'Plastic', 'E-Waste'] as WasteCategory[],
        currentLoadKg: Math.round(h.capacityKg * 0.3),
      };
    if (h.id === 'HUB-C')
      return { ...h, status: 'Operational' as HubStatus, currentLoadKg: Math.round(h.capacityKg * 0.8) };
    if (h.id === 'HUB-D')
      return {
        ...h,
        status: 'Operational' as HubStatus,
        acceptedStreams: ['E-Waste'] as WasteCategory[],
        currentLoadKg: Math.round(h.capacityKg * 0.25),
      };
    return h;
  });

  const now = new Date().toISOString();
  const request: PickupRequest = {
    id: 'EG-DEMO-1',
    citizenName: 'Aarav Sharma',
    category: 'Plastic',
    quantityKg: 120,
    address: 'C-42, Sector 12, Dwarka, New Delhi 110078',
    status: 'Pending',
    sourceHubId: 'HUB-A',
    pickupLat: 28.595,
    pickupLng: 77.043,
    assignedHubId: null,
    transporterId: null,
    actualDeliveredKg: null,
    createdAt: now,
    updatedAt: now,
    isDemo: true,
  };

  const demo: DemoState = {
    active: true,
    step: 1,
    requestId: request.id,
    recommendationId: null,
    deliveryId: null,
    log: [
      'Showcase loads applied: Hub A 95% · Hub B 30% · Hub C 80% · Hub D 25% (E-Waste only).',
      'New pickup EG-DEMO-1 created: 120 kg Plastic from Sector 12, Dwarka.',
    ],
  };

  return {
    ...cleaned,
    hubs,
    requests: [request, ...cleaned.requests],
    demo,
    audit: addAudit(
      cleaned,
      'EcoGrid Admin',
      'admin',
      'system',
      'Demo scenario started',
      'Round 2 showcase loads set and EG-DEMO-1 created (120 kg Plastic)',
    ),
  };
}

function advanceDemo(state: EcoGridState): EcoGridState {
  const demo = state.demo;
  if (!demo.active || demo.step >= 8) return state;
  const nextStep = demo.step + 1;
  let next = state;
  let logLine = '';
  let recommendationId = demo.recommendationId;
  let deliveryId = demo.deliveryId;

  switch (nextStep) {
    case 2: {
      const request = state.requests.find((r) => r.id === demo.requestId);
      if (!request) return state;
      const result = runRecommendationEngine(
        state.hubs,
        request.sourceHubId ?? 'HUB-A',
        request.category,
        request.quantityKg,
      );
      if (!result || !result.recommended) return state;
      const rec = buildRecommendation(result, request.id, uid('REC'));
      recommendationId = rec.id;
      next = {
        ...state,
        recommendations: [rec, ...state.recommendations],
        audit: addAudit(
          state,
          'EcoGrid Engine',
          'admin',
          'recommendation',
          'Overload detected — recommendation issued',
          `${rec.id} · ${request.id} → ${hubName(state, rec.recommendedHubId)}. ${rec.reasonBullets[0] ?? ''}`,
        ),
      };
      logLine = `Hub A hit 95% load. Engine issued ${rec.id}: route to ${hubName(state, rec.recommendedHubId)}.`;
      break;
    }
    case 3:
      if (!demo.recommendationId) return state;
      next = applyConfirmRecommendation(state, demo.recommendationId, 'Neha Verma');
      logLine = 'Neha Verma assigned EG-DEMO-1 to Hub B and sent the order to transporter Ravi Kumar.';
      break;
    case 4:
      next = applyStatus(state, demo.requestId ?? '', 'Accepted', 'Ravi Kumar', 'transporter');
      logLine = 'Ravi Kumar accepted the pickup order for 120 kg Plastic.';
      break;
    case 5:
      next = applyStatus(state, demo.requestId ?? '', 'Collected', 'Ravi Kumar', 'transporter');
      logLine = 'Waste collected at Sector 12, Dwarka.';
      break;
    case 6:
      next = applyStatus(state, demo.requestId ?? '', 'In Transit', 'Ravi Kumar', 'transporter');
      logLine = 'Load is in transit on the 4 km route to Hub B.';
      break;
    case 7: {
      next = applyDelivery(state, demo.requestId ?? '', 118, 'Ravi Kumar');
      deliveryId = next.deliveries[0]?.id ?? null;
      logLine = 'Ravi Kumar reported delivery: 118 kg Plastic handed over at Hub B.';
      break;
    }
    case 8: {
      const pending = next.deliveries.find(
        (d) => d.requestId === demo.requestId && d.status === 'Pending Confirmation',
      );
      if (!pending) return state;
      deliveryId = pending.id;
      const confirmed = applyConfirmIncoming(next, pending.id, 'Sanjay Gupta');
      const request = state.requests.find((r) => r.id === demo.requestId);
      next = applyProcessing(
        confirmed,
        {
          hubId: 'HUB-B',
          category: request?.category ?? 'Plastic',
          weightKg: 118,
          method: 'Recycled',
          note: 'Demo scenario: plastic baled and handed to recycling partner.',
          requestId: demo.requestId,
          loggedBy: 'Sanjay Gupta',
        },
        'Sanjay Gupta',
      );
      logLine = 'Hub B accepted the delivery, recycled 118 kg and closed EG-DEMO-1 as Processed.';
      break;
    }
    default:
      return state;
  }

  return {
    ...next,
    demo: {
      ...demo,
      step: nextStep,
      recommendationId,
      deliveryId,
      log: [logLine, ...demo.log].filter(Boolean),
    },
  };
}

/* ------------------------------- actions -------------------------------- */

export type EcoGridAction =
  | {
      type: 'SUBMIT_REQUEST';
      payload: { citizenName: string; category: WasteCategory; quantityKg: number; address: string };
    }
  | { type: 'UPDATE_STATUS'; payload: { requestId: string; status: RequestStatus; actor: string; role: Role } }
  | { type: 'CONFIRM_DELIVERY'; payload: { requestId: string; actualKg: number; actor: string } }
  | { type: 'CONFIRM_INCOMING'; payload: { deliveryId: string; actor: string } }
  | { type: 'ADD_PROCESSING'; payload: { input: ProcessingInput; actor: string } }
  | { type: 'CONFIRM_RECOMMENDATION'; payload: { recId: string; actor: string } }
  | { type: 'OVERRIDE_RECOMMENDATION'; payload: { recId: string; hubId: string; reason: string; actor: string } }
  | {
      type: 'ASSIGN_REQUEST';
      payload: { requestId: string; hubId: string; actor: string; note: string };
    }
  | { type: 'ACCEPT_TRIP'; payload: { requestId: string; actor: string } }
  | { type: 'SET_HUB_STATUS'; payload: { hubId: string; status: HubStatus; actor: string } }
  | { type: 'UPDATE_HUB'; payload: { hubId: string; patch: Partial<EcoHub>; actor: string } }
  | { type: 'SUBMIT_COMPLAINT'; payload: { address: string; message: string; requestId: string | null; citizenName: string } }
  | { type: 'RESOLVE_COMPLAINT'; payload: { id: string; status: Complaint['status']; actor: string } }
  | { type: 'UPDATE_USER'; payload: { userId: string; patch: Partial<DemoUser>; actor: string } }
  | { type: 'RESET' }
  | { type: 'START_DEMO' }
  | { type: 'ADVANCE_DEMO' }
  | { type: 'HYDRATE'; payload: EcoGridState };

function reducer(state: EcoGridState, action: EcoGridAction): EcoGridState {
  switch (action.type) {
    case 'SUBMIT_REQUEST': {
      const { citizenName, category, quantityKg, address } = action.payload;
      const source = pickSourceHub(state.hubs, category);
      if (!source) return state;
      const result = runRecommendationEngine(state.hubs, source.id, category, quantityKg);
      const triggered = !!result?.trigger;
      const now = new Date().toISOString();
      const id = nextRequestId(state.requests);

      const request: PickupRequest = {
        id,
        citizenName,
        category,
        quantityKg,
        address,
        status: 'Pending',
        sourceHubId: source.id,
        pickupLat: CITIZEN_ORIGIN.lat,
        pickupLng: CITIZEN_ORIGIN.lng,
        assignedHubId: null,
        transporterId: null,
        actualDeliveredKg: null,
        createdAt: now,
        updatedAt: now,
      };

      const nextRecs: Recommendation[] = result
        ? [buildRecommendation(result, id, uid('REC')), ...state.recommendations]
        : state.recommendations;

      return {
        ...state,
        requests: [request, ...state.requests],
        recommendations: nextRecs,
        audit: addAudit(
          state,
          citizenName,
          'citizen',
          'request',
          'Pickup requested',
          `${id} · ${quantityKg} kg ${category} · ${address} · sent to the operator for hub assignment${
            triggered ? ` — nearest hub ${source.shortName} is above threshold` : ''
          }`,
        ),
      };
    }
    case 'UPDATE_STATUS':
      return applyStatus(state, action.payload.requestId, action.payload.status, action.payload.actor, action.payload.role);
    case 'CONFIRM_DELIVERY':
      return applyDelivery(state, action.payload.requestId, action.payload.actualKg, action.payload.actor);
    case 'CONFIRM_INCOMING':
      return applyConfirmIncoming(state, action.payload.deliveryId, action.payload.actor);
    case 'ADD_PROCESSING':
      return applyProcessing(state, action.payload.input, action.payload.actor);
    case 'CONFIRM_RECOMMENDATION':
      return applyConfirmRecommendation(state, action.payload.recId, action.payload.actor);
    case 'OVERRIDE_RECOMMENDATION': {
      const { recId, hubId, reason, actor } = action.payload;
      if (!reason.trim()) return state;
      return applyOverride(state, recId, hubId, reason.trim(), actor);
    }
    case 'ASSIGN_REQUEST': {
      const { requestId, hubId, actor, note } = action.payload;
      return applyAssignRequest(state, requestId, hubId, actor, note.trim());
    }
    case 'ACCEPT_TRIP': {
      const { requestId, actor } = action.payload;
      return applyStatus(state, requestId, 'Accepted', actor, 'transporter');
    }
    case 'SET_HUB_STATUS': {
      const { hubId, status, actor } = action.payload;
      return {
        ...state,
        hubs: state.hubs.map((h) => (h.id === hubId ? { ...h, status } : h)),
        audit: addAudit(state, actor, 'operator', 'config', 'Hub availability changed', `${hubName(state, hubId)} set to ${status}`),
      };
    }
    case 'UPDATE_HUB': {
      const { hubId, patch, actor } = action.payload;
      return {
        ...state,
        hubs: state.hubs.map((h) => (h.id === hubId ? { ...h, ...patch } : h)),
        audit: addAudit(
          state,
          actor,
          'admin',
          'config',
          'Hub configuration updated',
          `${hubName(state, hubId)} · ${Object.entries(patch)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
            .join(' · ')}`,
        ),
      };
    }
    case 'SUBMIT_COMPLAINT': {
      const { address, message, requestId, citizenName } = action.payload;
      const complaint: Complaint = {
        id: uid('CMP'),
        requestId,
        address,
        message,
        status: 'Open',
        createdAt: new Date().toISOString(),
        citizenName,
      };
      return {
        ...state,
        complaints: [complaint, ...state.complaints],
        audit: addAudit(state, citizenName, 'citizen', 'complaint', 'Complaint submitted', `${complaint.id} · ${message}`),
      };
    }
    case 'RESOLVE_COMPLAINT': {
      const { id, status, actor } = action.payload;
      return {
        ...state,
        complaints: state.complaints.map((c) => (c.id === id ? { ...c, status } : c)),
        audit: addAudit(state, actor, 'admin', 'complaint', 'Complaint updated', `${id} → ${status}`),
      };
    }
    case 'UPDATE_USER': {
      const { userId, patch, actor } = action.payload;
      const user = state.users.find((u) => u.id === userId);
      return {
        ...state,
        users: state.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)),
        audit: addAudit(
          state,
          actor,
          'admin',
          'config',
          'Demo user updated',
          `${user?.name ?? userId} · ${Object.entries(patch)
            .map(([k, v]) => `${k}: ${String(v)}`)
            .join(' · ')}`,
        ),
      };
    }
    case 'RESET':
      return createInitialState();
    case 'START_DEMO':
      return startDemoScenario(state);
    case 'ADVANCE_DEMO':
      return advanceDemo(state);
    case 'HYDRATE':
      return action.payload;
    default:
      return state;
  }
}

/* ------------------------------- provider ------------------------------- */

function loadInitialState(): EcoGridState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EcoGridState;
      if (
        parsed &&
        Array.isArray(parsed.hubs) &&
        parsed.hubs.length &&
        Array.isArray(parsed.requests) &&
        Array.isArray(parsed.audit)
      ) {
        return { ...createInitialState(), ...parsed };
      }
    }
  } catch {
    /* corrupted storage -> fall back to seed */
  }
  return createInitialState();
}

interface EcoGridContextValue {
  state: EcoGridState;
  submitRequest: (input: { citizenName: string; category: WasteCategory; quantityKg: number; address: string }) => void;
  updateStatus: (requestId: string, status: RequestStatus, actor: string, role?: Role) => void;
  confirmDelivery: (requestId: string, actualKg: number, actor: string) => void;
  confirmIncoming: (deliveryId: string, actor: string) => void;
  addProcessing: (input: ProcessingInput, actor: string) => void;
  confirmRecommendation: (recId: string, actor: string) => void;
  overrideRecommendation: (recId: string, hubId: string, reason: string, actor: string) => void;
  assignRequest: (requestId: string, hubId: string, actor: string, note?: string) => void;
  acceptTrip: (requestId: string, actor: string) => void;
  setHubStatus: (hubId: string, status: HubStatus, actor: string) => void;
  updateHub: (hubId: string, patch: Partial<EcoHub>, actor: string) => void;
  submitComplaint: (input: { address: string; message: string; requestId: string | null; citizenName: string }) => void;
  resolveComplaint: (id: string, status: Complaint['status'], actor: string) => void;
  updateUser: (userId: string, patch: Partial<DemoUser>, actor: string) => void;
  resetDemo: () => void;
  startDemoScenario: () => void;
  advanceDemo: () => void;
}

const EcoGridContext = createContext<EcoGridContextValue | null>(null);

export function EcoGridProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked — app still works in memory */
    }
  }, [state]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        dispatch({ type: 'HYDRATE', payload: JSON.parse(event.newValue) as EcoGridState });
      } catch {
        /* ignore malformed cross-tab payloads */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo<EcoGridContextValue>(
    () => ({
      state,
      submitRequest: (input) => dispatch({ type: 'SUBMIT_REQUEST', payload: input }),
      updateStatus: (requestId, status, actor, role = 'transporter') =>
        dispatch({ type: 'UPDATE_STATUS', payload: { requestId, status, actor, role } }),
      confirmDelivery: (requestId, actualKg, actor) =>
        dispatch({ type: 'CONFIRM_DELIVERY', payload: { requestId, actualKg, actor } }),
      confirmIncoming: (deliveryId, actor) =>
        dispatch({ type: 'CONFIRM_INCOMING', payload: { deliveryId, actor } }),
      addProcessing: (input, actor) => dispatch({ type: 'ADD_PROCESSING', payload: { input, actor } }),
      confirmRecommendation: (recId, actor) =>
        dispatch({ type: 'CONFIRM_RECOMMENDATION', payload: { recId, actor } }),
      overrideRecommendation: (recId, hubId, reason, actor) =>
        dispatch({ type: 'OVERRIDE_RECOMMENDATION', payload: { recId, hubId, reason, actor } }),
      assignRequest: (requestId, hubId, actor, note = '') =>
        dispatch({ type: 'ASSIGN_REQUEST', payload: { requestId, hubId, actor, note } }),
      acceptTrip: (requestId, actor) => dispatch({ type: 'ACCEPT_TRIP', payload: { requestId, actor } }),
      setHubStatus: (hubId, status, actor) =>
        dispatch({ type: 'SET_HUB_STATUS', payload: { hubId, status, actor } }),
      updateHub: (hubId, patch, actor) => dispatch({ type: 'UPDATE_HUB', payload: { hubId, patch, actor } }),
      submitComplaint: (input) => dispatch({ type: 'SUBMIT_COMPLAINT', payload: input }),
      resolveComplaint: (id, status, actor) =>
        dispatch({ type: 'RESOLVE_COMPLAINT', payload: { id, status, actor } }),
      updateUser: (userId, patch, actor) =>
        dispatch({ type: 'UPDATE_USER', payload: { userId, patch, actor } }),
      resetDemo: () => dispatch({ type: 'RESET' }),
      startDemoScenario: () => dispatch({ type: 'START_DEMO' }),
      advanceDemo: () => dispatch({ type: 'ADVANCE_DEMO' }),
    }),
    [state],
  );

  return <EcoGridContext.Provider value={value}>{children}</EcoGridContext.Provider>;
}

export function useEcoGrid(): EcoGridContextValue {
  const ctx = useContext(EcoGridContext);
  if (!ctx) throw new Error('useEcoGrid must be used inside EcoGridProvider');
  return ctx;
}

/** Derived impact numbers shared by citizen + admin views. */
export function useImpact() {
  const { state } = useEcoGrid();
  return useMemo(() => {
    let divertedKg = 0;
    let co2Kg = 0;
    let rejectedKg = 0;
    let pendingKg = 0;
    state.processing.forEach((p) => {
      if (p.method === 'Composted' || p.method === 'Recycled') {
        divertedKg += p.weightKg;
        co2Kg += p.weightKg * CO2_FACTOR[p.category];
      } else if (p.method === 'Rejected') {
        rejectedKg += p.weightKg;
      } else {
        pendingKg += p.weightKg;
      }
    });
    const activeRequests = state.requests.filter((r) => r.status !== 'Processed').length;
    const processedRequests = state.requests.filter((r) => r.status === 'Processed').length;
    return {
      divertedKg,
      co2Kg,
      rejectedKg,
      pendingKg,
      activeRequests,
      processedRequests,
      totalCapacity: state.hubs.reduce((a, h) => a + h.capacityKg, 0),
      totalLoad: state.hubs.reduce((a, h) => a + h.currentLoadKg, 0),
    };
  }, [state]);
}

export { distanceKm, loadPctOf };
