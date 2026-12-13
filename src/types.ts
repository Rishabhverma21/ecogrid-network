export type Role = 'citizen' | 'transporter' | 'operator' | 'admin';

export type WasteCategory = 'Organic' | 'Recyclables' | 'Plastic' | 'E-Waste';

export type RequestStatus =
  | 'Pending'
  | 'Assigned'
  | 'Accepted'
  | 'Collected'
  | 'In Transit'
  | 'Delivered'
  | 'Processed';

export type HubStatus = 'Operational' | 'Maintenance' | 'Closed';

export type ProcessingMethod = 'Composted' | 'Recycled' | 'Pending' | 'Rejected';

export type AuditKind =
  | 'request'
  | 'status'
  | 'recommendation'
  | 'override'
  | 'processing'
  | 'delivery'
  | 'complaint'
  | 'config'
  | 'system';

export interface EcoHub {
  id: string;
  name: string;
  shortName: string;
  address: string;
  lat: number;
  lng: number;
  capacityKg: number;
  currentLoadKg: number;
  acceptedStreams: WasteCategory[];
  status: HubStatus;
  operatorName: string;
}

export interface PickupRequest {
  id: string;
  citizenName: string;
  category: WasteCategory;
  quantityKg: number;
  address: string;
  status: RequestStatus;
  sourceHubId: string | null;
  pickupLat?: number | null;
  pickupLng?: number | null;
  assignedHubId: string | null;
  transporterId: string | null;
  actualDeliveredKg: number | null;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface Delivery {
  id: string;
  requestId: string;
  hubId: string;
  category: WasteCategory;
  weightKg: number;
  transporterName: string;
  status: 'Pending Confirmation' | 'Confirmed';
  createdAt: string;
  confirmedAt: string | null;
}

export interface ProcessingRecord {
  id: string;
  hubId: string;
  requestId: string | null;
  category: WasteCategory;
  weightKg: number;
  method: ProcessingMethod;
  note: string;
  createdAt: string;
  loggedBy: string;
}

export interface Complaint {
  id: string;
  requestId: string | null;
  address: string;
  message: string;
  status: 'Open' | 'In Review' | 'Resolved';
  createdAt: string;
  citizenName: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  role: Role;
  kind: AuditKind;
  action: string;
  detail: string;
}

export interface DemoUser {
  id: string;
  name: string;
  role: Role;
  email: string;
  hubId?: string;
  active: boolean;
}

export interface HubCandidateMetric {
  hubId: string;
  name: string;
  eligible: boolean;
  loadPct: number;
  spareKg: number;
  distanceKm: number;
  note: string;
}

export interface WorkflowStage {
  stage: 'OBSERVE' | 'IDENTIFY' | 'COMPARE' | 'RECOMMEND' | 'TRACK';
  text: string;
}

export interface Recommendation {
  id: string;
  requestId: string;
  sourceHubId: string;
  category: WasteCategory;
  quantityKg: number;
  recommendedHubId: string | null;
  triggerReasons: string[];
  reasonBullets: string[];
  workflow: WorkflowStage[];
  candidates: HubCandidateMetric[];
  decision: 'pending' | 'confirmed' | 'overridden';
  overrideHubId: string | null;
  overrideReason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface DemoState {
  active: boolean;
  step: number;
  requestId: string | null;
  recommendationId: string | null;
  deliveryId: string | null;
  log: string[];
}

export interface EcoGridState {
  hubs: EcoHub[];
  requests: PickupRequest[];
  deliveries: Delivery[];
  processing: ProcessingRecord[];
  recommendations: Recommendation[];
  complaints: Complaint[];
  audit: AuditEntry[];
  users: DemoUser[];
  demo: DemoState;
}

export interface ProcessingInput {
  hubId: string;
  category: WasteCategory;
  weightKg: number;
  method: ProcessingMethod;
  note: string;
  requestId?: string | null;
  loggedBy: string;
}
