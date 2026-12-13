import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Factory,
  Loader2,
  PlayCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useEcoGrid } from '../context/EcoGridContext';
import { DEMO_FINAL_STEP, DEMO_STEPS } from '../data/demoScenario';
import { loadPctOf } from '../services/recommendationEngine';
import { formatDateTime, timeAgo } from '../lib/utils';
import {
  Badge,
  Card,
  EmptyState,
  LoadBar,
  SectionHeading,
  StatusPill,
  btnPrimary,
  btnSecondary,
} from '../components/ui';

export default function DemoScenario({ onNavigate }: { onNavigate: (view: string) => void }) {
  const { state, startDemoScenario, advanceDemo, resetDemo } = useEcoGrid();
  const demo = state.demo;
  const request = state.requests.find((r) => r.id === demo.requestId);
  const recommendation = state.recommendations.find((r) => r.id === demo.recommendationId);
  const showcaseHubs = ['HUB-A', 'HUB-B', 'HUB-C', 'HUB-D']
    .map((id) => state.hubs.find((h) => h.id === id))
    .filter((h): h is NonNullable<typeof h> => Boolean(h));

  const nextStep = DEMO_STEPS.find((s) => s.step === demo.step + 1);
  const currentStep = DEMO_STEPS.find((s) => s.step === demo.step);
  const finished = demo.active && demo.step >= DEMO_FINAL_STEP;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-cyan-50 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <Badge tone="emerald">
              <Sparkles className="h-3 w-3" /> Round 2 showcase
            </Badge>
            <h1 className="mt-2 text-xl font-semibold text-slate-900">EcoGrid Demo Scenario</h1>
            <p className="mt-1 text-sm text-slate-600">
              Sets Hub A to 95% load, Hub B to 30% (4 km away, compatible), Hub C to 80% (2 km away) and Hub D to 25%
              with an incompatible stream. The engine detects the overload and advises Hub B. Step through operator hub
              assignment, transporter acceptance and delivery, then Hub B processing. Every dashboard updates live.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button className={btnPrimary} onClick={startDemoScenario}>
              <PlayCircle className="h-4 w-4" />
              {demo.active ? 'Restart demo scenario' : 'RUN ECOGRID DEMO SCENARIO'}
            </button>
            <button className={btnSecondary} onClick={() => resetDemo()}>
              <RotateCcw className="h-4 w-4" /> Reset all demo data
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <SectionHeading
            icon={<Factory className="h-4 w-4" />}
            title="Scenario stepper"
            subtitle="One click per step. Each step runs the real app actions, not a mock."
            action={<Badge tone="cyan">Step {demo.step} / {DEMO_FINAL_STEP}</Badge>}
          />
          <ol className="space-y-2">
            {DEMO_STEPS.map((s) => {
              const done = demo.active && demo.step > s.step;
              const active = demo.active && demo.step === s.step;
              return (
                <li
                  key={s.step}
                  className={`rounded-xl border p-3 transition ${
                    active
                      ? 'border-emerald-400 bg-emerald-50/70'
                      : done
                        ? 'border-slate-200 bg-white'
                        : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : active ? (
                        <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">STEP {s.step}</span>
                        <p className="text-sm font-semibold text-slate-800">{s.title}</p>
                        <Badge tone="slate" className="ml-auto">
                          {s.actor}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{s.detail}</p>
                      {(active || done) && s.view !== 'scenario' ? (
                        <button
                          className="mt-1.5 text-[11px] font-semibold text-emerald-700 underline decoration-emerald-300"
                          onClick={() => onNavigate(s.view)}
                        >
                          Open the {s.view} dashboard →
                        </button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            {demo.active ? (
              <button className={btnPrimary} onClick={advanceDemo} disabled={finished}>
                <ArrowRight className="h-4 w-4" />
                {finished ? 'Scenario complete' : `Next step: ${nextStep ? nextStep.title : ''}`}
              </button>
            ) : (
              <button className={btnPrimary} onClick={startDemoScenario}>
                <PlayCircle className="h-4 w-4" /> RUN ECOGRID DEMO SCENARIO
              </button>
            )}
            {currentStep ? <span className="text-xs text-slate-500">Now: {currentStep.detail}</span> : null}
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          <Card>
            <SectionHeading icon={<Sparkles className="h-4 w-4" />} title="Live showcase state" subtitle="Updates as you step." />
            <div className="space-y-3">
              {showcaseHubs.map((hub) => {
                const pct = loadPctOf(hub);
                return (
                  <div key={hub.id}>
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span className="font-medium">{hub.name}</span>
                      <span>
                        {pct}% · {hub.currentLoadKg.toLocaleString('en-IN')} / {hub.capacityKg.toLocaleString('en-IN')} kg
                      </span>
                    </div>
                    <div className="mt-1">
                      <LoadBar pct={pct} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Accepts: {hub.acceptedStreams.join(', ')}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
              {request ? (
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-500">{request.id}</span>
                    <StatusPill status={request.status} />
                  </div>
                  <p className="mt-1 text-slate-700">
                    {request.quantityKg} kg {request.category} · {request.address}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Destination: {state.hubs.find((h) => h.id === request.assignedHubId)?.name ?? 'Awaiting operator assignment'}
                    {request.actualDeliveredKg ? ` · actual ${request.actualDeliveredKg} kg` : ''}
                  </p>
                </div>
              ) : (
                <EmptyState title="Scenario not started" hint="Run the scenario to create request EG-DEMO-1." />
              )}

              {recommendation ? (
                <div className="rounded-xl border border-cyan-200 bg-cyan-50/50 p-3 text-xs text-cyan-900">
                  <p className="font-semibold">
                    {recommendation.id} · recommends{' '}
                    {state.hubs.find((h) => h.id === recommendation.recommendedHubId)?.name ?? '—'} · decision{' '}
                    <span className="uppercase">{recommendation.decision}</span>
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {recommendation.reasonBullets.slice(0, 3).map((b, i) => (
                      <li key={i} className="flex gap-1.5">
                        <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-cyan-600" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                  No recommendation yet — step 2 runs the engine.
                </p>
              )}
            </div>
          </Card>

          <Card>
            <SectionHeading title="Scenario activity" subtitle="Same entries as the audit log." />
            {demo.log.length === 0 ? (
              <EmptyState title="No activity yet" />
            ) : (
              <ul className="space-y-2 text-xs text-slate-600">
                {demo.log.slice(0, 6).map((line, i) => (
                  <li key={i} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}
            {finished ? (
              <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                Scenario complete. EG-DEMO-1 is Processed, Hub B capacity is free again, and the full trail is in the
                audit log.
              </p>
            ) : null}
          </Card>
        </div>
      </div>

      <Card>
        <SectionHeading title="Recent audit entries" subtitle="Verify every step was recorded." />
        <ul className="space-y-1.5 text-xs text-slate-600">
          {state.audit.slice(0, 6).map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-1.5 last:border-0">
              <span className="font-medium text-slate-800">{e.action}</span>
              <span className="text-slate-500">· {e.detail}</span>
              <span className="ml-auto text-[11px] text-slate-400">
                {e.actor} · {timeAgo(e.at)} · {formatDateTime(e.at)}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
