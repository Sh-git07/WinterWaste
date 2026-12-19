import { CheckCircle2, Circle } from 'lucide-react';
import type { Donation } from '../types';

const STEPS = [
  { key: 'AVAILABLE', label: 'Listed' },
  { key: 'CLAIMED', label: 'Claimed' },
  { key: 'ASSIGNED', label: 'Assigned' },
  { key: 'COLLECTED', label: 'Collected' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'COMPLETED', label: 'Confirmed' },
] as const;

const ORDER: Record<string, number> = {
  AVAILABLE: 0,
  CLAIMED: 1,
  ASSIGNED: 2,
  COLLECTED: 3,
  DELIVERED: 4,
  COMPLETED: 5,
};

function fmtTime(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function DeliveryTimeline({ donation }: { donation: Donation }) {
  const status = donation.effectiveStatus;
  if (status === 'CANCELLED' || status === 'EXPIRED') {
    return (
      <div className="rounded-xl bg-stone-100 px-3 py-2 text-xs font-medium text-stone-600">
        Ended as {status}
      </div>
    );
  }

  const currentIdx = ORDER[status] ?? 0;
  const times: Record<string, string | null> = {
    AVAILABLE: fmtTime(donation.createdAt),
    CLAIMED: fmtTime(donation.claim?.claimedAt),
    ASSIGNED: fmtTime(donation.delivery?.assignedAt),
    COLLECTED: fmtTime(donation.delivery?.collectedAt),
    DELIVERED: fmtTime(donation.delivery?.deliveredAt),
    COMPLETED: fmtTime(donation.claim?.confirmedAt),
  };

  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-[#FAF6EF] px-3 py-2.5 text-[11px]">
      {STEPS.map((step, idx) => {
        const done = idx <= currentIdx;
        return (
          <li key={step.key} className="flex items-center gap-1">
            {done ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-[#1B4332]" />
            ) : (
              <Circle className="h-3.5 w-3.5 text-[#B5A894]" />
            )}
            <span className={done ? 'font-semibold text-[#1B4332]' : 'text-[#7A837D]'}>
              {step.label}
              {times[step.key] ? ` · ${times[step.key]}` : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
