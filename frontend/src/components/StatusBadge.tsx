import { useTranslation } from 'react-i18next';
import type { DonationStatus } from '../types';

const STATUS_STYLES: Record<DonationStatus, string> = {
  AVAILABLE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CLAIMED: 'bg-amber-50 text-amber-800 border-amber-200',
  ASSIGNED: 'bg-sky-50 text-sky-800 border-sky-200',
  COLLECTED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  DELIVERED: 'bg-purple-50 text-purple-800 border-purple-200',
  COMPLETED: 'bg-[#1B4332] text-[#FAF6EF] border-[#1B4332]',
  CANCELLED: 'bg-stone-100 text-stone-600 border-stone-200',
  EXPIRED: 'bg-red-50 text-red-800 border-red-200',
};

export function StatusBadge({ status }: { status: DonationStatus }) {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${STATUS_STYLES[status]}`}
    >
      {t(`status.${status}`, { defaultValue: status })}
    </span>
  );
}
