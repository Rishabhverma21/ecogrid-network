import { useEffect, useState } from 'react';
import {
  BarChart3,
  Factory,
  Home,
  Leaf,
  Map,
  PlayCircle,
  RotateCcw,
  ScrollText,
  Settings,
  Truck,
  UserRound,
} from 'lucide-react';
import DemoBanner from './components/DemoBanner';
import { useEcoGrid } from './context/EcoGridContext';
import CitizenDashboard from './pages/CitizenDashboard';
import TransporterDashboard from './pages/TransporterDashboard';
import OperatorDashboard from './pages/OperatorDashboard';
import NetworkMap from './pages/NetworkMap';
import AnalyticsView from './pages/AnalyticsView';
import AuditLogView from './pages/AuditLogView';
import AdminPanel from './pages/AdminPanel';
import DemoScenario from './pages/DemoScenario';
import { cn } from './lib/utils';

type View = 'citizen' | 'transporter' | 'operator' | 'map' | 'analytics' | 'audit' | 'scenario' | 'admin';

const NAV: Array<{ key: View; label: string; icon: typeof Home }> = [
  { key: 'citizen', label: 'Citizen', icon: Home },
  { key: 'transporter', label: 'Transporter', icon: Truck },
  { key: 'operator', label: 'Operator', icon: Factory },
  { key: 'map', label: 'Network Map', icon: Map },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'audit', label: 'Audit Log', icon: ScrollText },
  { key: 'scenario', label: 'Demo Scenario', icon: PlayCircle },
  { key: 'admin', label: 'Admin / Config', icon: Settings },
];

const ROLE_SWITCH: Array<{ key: View; label: string }> = [
  { key: 'citizen', label: 'Citizen' },
  { key: 'transporter', label: 'Transporter' },
  { key: 'operator', label: 'Operator' },
  { key: 'admin', label: 'Admin' },
];

export default function App() {
  const { state, resetDemo } = useEcoGrid();
  const [view, setView] = useState<View>('citizen');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [view]);

  const handleReset = () => {
    if (window.confirm('Reset all demo data back to the seeded state?')) {
      resetDemo();
      setView('citizen');
    }
  };

  const renderView = () => {
    switch (view) {
      case 'citizen':
        return <CitizenDashboard />;
      case 'transporter':
        return <TransporterDashboard />;
      case 'operator':
        return <OperatorDashboard />;
      case 'map':
        return <NetworkMap />;
      case 'analytics':
        return <AnalyticsView />;
      case 'audit':
        return <AuditLogView />;
      case 'scenario':
        return <DemoScenario onNavigate={(next) => setView(next as View)} />;
      case 'admin':
        return <AdminPanel onNavigate={(next) => setView(next as View)} />;
      default:
        return <CitizenDashboard />;
    }
  };

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 z-[1000] shadow-[0_10px_30px_-24px_rgba(4,120,87,0.5)]">
        <DemoBanner />

        <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-emerald-600 to-teal-600 text-white shadow-glow ring-1 ring-inset ring-white/30">
                <Leaf className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <p className="font-heading text-lg font-extrabold tracking-tight text-slate-900">
                  Eco<span className="text-gradient">Grid</span>
                </p>
                <p className="text-[11px] font-medium text-slate-500">Waste Chakra 2026 · EcoGrid_Network</p>
              </div>
            </div>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              {state.demo.active ? (
                <button
                  onClick={() => setView('scenario')}
                  className="hidden items-center gap-1.5 rounded-full border border-emerald-300/70 bg-gradient-to-r from-emerald-50 to-cyan-50 px-3 py-1 text-xs font-semibold text-emerald-700 shadow-sm transition hover:border-emerald-400 sm:flex"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 ecogrid-pulse" />
                  Demo running · step {state.demo.step}/8
                </button>
              ) : null}
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white/80 p-1 shadow-inner">
                <span className="flex shrink-0 items-center gap-1 px-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  <UserRound className="h-3 w-3" /> Judge view
                </span>
                {ROLE_SWITCH.map((role) => (
                  <button
                    key={role.key}
                    onClick={() => setView(role.key)}
                    className={cn(
                      'shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition',
                      view === role.key
                        ? 'bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-700 shadow-sm ring-1 ring-emerald-300'
                        : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800',
                    )}
                  >
                    {role.label}
                  </button>
                ))}
              </div>
              <button
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                title="Restore the initial simulated data"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
              </button>
            </div>
          </div>

          <div className="mx-auto max-w-7xl px-4 pb-2">
            <div className="flex flex-col gap-2">
              <nav className="flex gap-1 overflow-x-auto pb-1">
                {NAV.map((item) => {
                  const Icon = item.icon;
                  const active = view === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => setView(item.key)}
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition',
                        active
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/25'
                          : 'text-slate-600 hover:bg-emerald-50/70 hover:text-emerald-800',
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </header>
      </div>

      <main key={view} className="mx-auto max-w-7xl animate-fade-up px-4 py-6">
        {renderView()}
      </main>

      <footer className="mt-8 border-t border-slate-200/70 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500">
          <p>
            EcoGrid · Team EcoGrid_Network · Universal Public School, Delhi · Waste Chakra Techathon 2026, IIT Delhi.
          </p>
          <p className="flex items-center gap-1.5 text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Human-in-the-loop routing · all data simulated · reset available in the header
          </p>
        </div>
      </footer>
    </div>
  );
}
