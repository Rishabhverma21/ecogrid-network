import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieIcon, Recycle, TrendingUp } from 'lucide-react';
import { useEcoGrid, useImpact } from '../context/EcoGridContext';
import { loadPctOf } from '../services/recommendationEngine';
import { Card, SectionHeading, StatCard } from '../components/ui';

const STREAM_COLORS = ['#10b981', '#06b6d4', '#6366f1', '#f59e0b'];
const METHOD_COLORS: Record<string, string> = {
  Composted: '#10b981',
  Recycled: '#06b6d4',
  Pending: '#f59e0b',
  Rejected: '#f43f5e',
};

export default function AnalyticsView() {
  const { state } = useEcoGrid();
  const impact = useImpact();

  const hubData = useMemo(
    () =>
      state.hubs.map((h) => ({
        name: h.shortName,
        used: h.currentLoadKg,
        free: Math.max(0, h.capacityKg - h.currentLoadKg),
        pct: loadPctOf(h),
      })),
    [state.hubs],
  );

  const streamData = useMemo(() => {
    const totals: Record<string, number> = { Organic: 0, Recyclables: 0, Plastic: 0, 'E-Waste': 0 };
    state.requests.forEach((r) => {
      totals[r.category] = (totals[r.category] ?? 0) + r.quantityKg;
    });
    return Object.entries(totals).map(([name, value]) => ({ name, value }));
  }, [state.requests]);

  const methodData = useMemo(() => {
    const totals: Record<string, number> = { Composted: 0, Recycled: 0, Pending: 0, Rejected: 0 };
    state.processing.forEach((p) => {
      totals[p.method] = (totals[p.method] ?? 0) + p.weightKg;
    });
    return Object.entries(totals).map(([name, value]) => ({ name, value, fill: METHOD_COLORS[name] }));
  }, [state.processing]);

  const flowData = useMemo(
    () =>
      state.hubs.map((h) => ({
        name: h.shortName,
        delivered: state.deliveries
          .filter((d) => d.hubId === h.id)
          .reduce((a, d) => a + d.weightKg, 0),
        processed: state.processing
          .filter((p) => p.hubId === h.id && p.method !== 'Pending')
          .reduce((a, p) => a + p.weightKg, 0),
        pending: state.requests
          .filter((r) => r.assignedHubId === h.id && (r.status === 'Assigned' || r.status === 'Accepted' || r.status === 'In Transit' || r.status === 'Collected'))
          .reduce((a, r) => a + r.quantityKg, 0),
      })),
    [state.hubs, state.deliveries, state.processing, state.requests],
  );

  const utilisation = Math.round((impact.totalLoad / Math.max(1, impact.totalCapacity)) * 100);
  const diversionRate =
    impact.divertedKg + impact.rejectedKg > 0
      ? Math.round((impact.divertedKg / (impact.divertedKg + impact.rejectedKg)) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Network Analytics</h1>
        <p className="mt-1 text-sm text-slate-500">
          Every chart reads the shared EcoGrid state — actions in any role change these numbers at once.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Network utilisation" value={utilisation} unit="%" hint="Load across all 5 hubs" icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard label="Diverted" value={impact.divertedKg.toLocaleString('en-IN')} unit="kg" hint="Composted + recycled" icon={<Recycle className="h-5 w-5" />} tone="cyan" />
        <StatCard label="CO₂e avoided" value={Math.round(impact.co2Kg).toLocaleString('en-IN')} unit="kg" hint="Category-based estimate" icon={<BarChart3 className="h-5 w-5" />} tone="sky" />
        <StatCard label="Diversion rate" value={diversionRate} unit="%" hint="Diverted vs rejected" icon={<PieIcon className="h-5 w-5" />} tone="amber" />
      </div>

      <Card>
        <SectionHeading
          icon={<BarChart3 className="h-4 w-4" />}
          title="Capacity utilisation by hub"
          subtitle="Used versus remaining capacity in kg."
        />
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={hubData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                formatter={(value: number | string, name: string) => [`${Number(value).toLocaleString('en-IN')} kg`, name === 'used' ? 'Current load' : 'Remaining']}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="used" name="Current load" stackId="cap" fill="#10b981" radius={[0, 0, 0, 0]} />
              <Bar dataKey="free" name="Remaining capacity" stackId="cap" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionHeading icon={<PieIcon className="h-4 w-4" />} title="Waste stream mix" subtitle="Total requested kg by category." />
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={streamData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={95}
                  paddingAngle={3}
                  label={({ name, percent }: { name?: string; percent?: number }) =>
                    `${name ?? ''} ${Math.round((percent ?? 0) * 100)}%`
                  }
                >
                  {streamData.map((entry, index) => (
                    <Cell key={entry.name} fill={STREAM_COLORS[index % STREAM_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                  formatter={(value: number | string) => `${Number(value).toLocaleString('en-IN')} kg`}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <SectionHeading icon={<Recycle className="h-4 w-4" />} title="Processing outcomes" subtitle="How processed waste left the network." />
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={methodData} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} width={80} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                  formatter={(value: number | string) => `${Number(value).toLocaleString('en-IN')} kg`}
                />
                <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                  {methodData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card>
        <SectionHeading
          icon={<TrendingUp className="h-4 w-4" />}
          title="Material flow per hub"
          subtitle="Delivered, in-progress and processed weights."
        />
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={flowData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="deliveredFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.05} />
                </linearGradient>
                <linearGradient id="processedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                formatter={(value: number | string) => `${Number(value).toLocaleString('en-IN')} kg`}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="delivered" name="Delivered" stroke="#06b6d4" fill="url(#deliveredFill)" strokeWidth={2} />
              <Area type="monotone" dataKey="processed" name="Processed" stroke="#10b981" fill="url(#processedFill)" strokeWidth={2} />
              <Area type="monotone" dataKey="pending" name="In progress" stroke="#f59e0b" fillOpacity={0} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
