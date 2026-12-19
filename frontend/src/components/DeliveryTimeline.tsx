import { CheckCircle2, Circle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatIstTime } from '../utils/dateTime';
import type { Donation } from '../types';

const STEPS = [
  { key: 'AVAILABLE', labelKey: 'timeline.listed' },
  { key: 'CLAIMED', labelKey: 'timeline.claimed' },
  { key: 'ASSIGNED', labelKey: 'timeline.assigned' },
  { key: 'COLLECTED', labelKey: 'timeline.collected' },
  { key: 'DELIVERED', labelKey: 'timeline.delivered' },
  { key: 'COMPLETED', labelKey: 'timeline.confirmed' },
] as const;

const ORDER: Record<string, number> = {
  AVAILABLE: 0,
  CLAIMED: 1,
  ASSIGNED: 2,
  COLLECTED: 3,
  DELIVERED: 4,
  COMPLETED: 5,
};

export function DeliveryTimeline({ donation }: { donation: Donation }) {
  const { t, i18n } = useTranslation();
  const status = donation.effectiveStatus;
  if (status === 'CANCELLED' || status === 'EXPIRED') {
    return (
      <div className="rounded-xl bg-stone-100 px-3 py-2 text-xs font-medium text-stone-600">
        {t('timeline.endedAs', { status: t(`status.${status}`) })}
      </div>
    );
  }

  const currentIdx = ORDER[status] ?? 0;
  const times: Record<string, string | null> = {
    AVAILABLE: formatIstTime(donation.createdAt, i18n.language),
    CLAIMED: formatIstTime(donation.claim?.claimedAt, i18n.language),
    ASSIGNED: formatIstTime(donation.delivery?.assignedAt, i18n.language),
    COLLECTED: formatIstTime(donation.delivery?.collectedAt, i18n.language),
    DELIVERED: formatIstTime(donation.delivery?.deliveredAt, i18n.language),
    COMPLETED: formatIstTime(donation.claim?.confirmedAt, i18n.language),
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
              {t(step.labelKey)}
              {times[step.key] ? ` · ${times[step.key]}` : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
