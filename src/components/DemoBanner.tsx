import { AlertTriangle } from 'lucide-react';

export default function DemoBanner() {
  return (
    <div className="border-b border-amber-300/70 bg-gradient-to-r from-amber-50 via-amber-100 to-orange-50 px-4 py-2 text-amber-950">
      <div className="mx-auto flex max-w-7xl items-start gap-2 text-[12px] font-medium leading-snug sm:items-center sm:text-sm">
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300 bg-white/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 shadow-sm">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> Demo
        </span>
        <p>
          <span className="font-bold">DEMO MODE</span> — All displayed data is simulated for
          prototype testing. No live municipal or facility data is currently connected.
        </p>
      </div>
    </div>
  );
}
