import { Check } from 'lucide-react';
import type { RequestStatus } from '../types';
import { cn } from '../lib/utils';

export const REQUEST_STAGES: RequestStatus[] = [
  'Pending',
  'Assigned',
  'Accepted',
  'Collected',
  'In Transit',
  'Delivered',
  'Processed',
];

export function stageIndex(status: RequestStatus): number {
  const i = REQUEST_STAGES.indexOf(status);
  return i < 0 ? 0 : i;
}

export default function RequestTracker({ status }: { status: RequestStatus }) {
  const current = stageIndex(status);
  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex min-w-[640px] items-start">
        {REQUEST_STAGES.map((stage, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <div key={stage} className="flex flex-1 flex-col items-center">
              <div className="flex w-full items-center">
                <div
                  className={cn(
                    'h-0.5 flex-1',
                    index === 0 ? 'bg-transparent' : done || active ? 'bg-emerald-400' : 'bg-slate-200',
                  )}
                />
                <div
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold',
                    done && 'border-emerald-500 bg-emerald-500 text-white',
                    active && 'border-emerald-500 bg-white text-emerald-600 ring-4 ring-emerald-100',
                    !done && !active && 'border-slate-200 bg-white text-slate-400',
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </div>
                <div
                  className={cn(
                    'h-0.5 flex-1',
                    index === REQUEST_STAGES.length - 1
                      ? 'bg-transparent'
                      : done
                        ? 'bg-emerald-400'
                        : 'bg-slate-200',
                  )}
                />
              </div>
              <span
                className={cn(
                  'mt-2 text-center text-[11px] font-medium leading-tight',
                  active ? 'text-emerald-700' : done ? 'text-slate-600' : 'text-slate-400',
                )}
              >
                {stage}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
