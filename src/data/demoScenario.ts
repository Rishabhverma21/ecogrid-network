export interface DemoStep {
  step: number;
  title: string;
  detail: string;
  actor: string;
  view: string;
}

/** The Round 2 showcase script. Step 1 is created by "RUN ECOGRID DEMO SCENARIO". */
export const DEMO_STEPS: DemoStep[] = [
  {
    step: 1,
    title: 'Set showcase loads + new pickup',
    detail:
      'Hub A at 95%, Hub B at 30%, Hub C at 80%, Hub D at 25% (E-Waste only). New Plastic request 120 kg logged at Hub A and sent to the operator.',
    actor: 'EcoGrid Admin',
    view: 'scenario',
  },
  {
    step: 2,
    title: 'EcoGrid detects overload + advises Hub B',
    detail:
      'Hub A crosses 85%. The engine filters Hub D (wrong stream) and ranks Hub B above Hub C. Advice opens for the operator. No vehicle moves yet.',
    actor: 'Recommendation Engine',
    view: 'operator',
  },
  {
    step: 3,
    title: 'Operator assigns Hub B and dispatches',
    detail:
      'Neha Verma (Hub A operator) checks hub capacity, assigns Hub B and sends the order to transporter Ravi Kumar with the pickup and drop details.',
    actor: 'Neha Verma',
    view: 'operator',
  },
  {
    step: 4,
    title: 'Transporter accepts the order',
    detail: 'Ravi Kumar accepts the pickup order for 120 kg Plastic. The trip is now his.',
    actor: 'Ravi Kumar',
    view: 'transporter',
  },
  {
    step: 5,
    title: 'Transporter collects the waste',
    detail: 'Waste collected at Sector 12, Dwarka. The trip route map shows the pickup to Hub B line.',
    actor: 'Ravi Kumar',
    view: 'transporter',
  },
  {
    step: 6,
    title: 'Load is In Transit to Hub B',
    detail: 'The 4 km route to Hub B is live on the network map and on the transporter route map.',
    actor: 'Ravi Kumar',
    view: 'map',
  },
  {
    step: 7,
    title: 'Transporter reports delivered (118 kg)',
    detail: 'Actual weight 118 kg reported at Hub B. Hub B load rises. The delivery awaits operator confirmation.',
    actor: 'Ravi Kumar',
    view: 'transporter',
  },
  {
    step: 8,
    title: 'Hub B accepts the load and logs processing',
    detail:
      'Sanjay Gupta accepts the 118 kg delivery, recycles it and closes EG-DEMO-1 as Processed. Hub B capacity frees up across all dashboards.',
    actor: 'Sanjay Gupta',
    view: 'audit',
  },
];

export const DEMO_FINAL_STEP = DEMO_STEPS.length;
