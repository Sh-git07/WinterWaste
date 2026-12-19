import { useEffect, useState } from 'react';
import { Clock, Flame } from 'lucide-react';
import type { UrgencyLevel } from '../types';

interface UrgencyBadgeProps {
  preparedAt: string;
  pickupDeadline: string;
  status: string;
  isHotMeal?: boolean;
}

function computeClientUrgency(preparedAt: string, pickupDeadline: string, status: string, nowMs: number): {
  level: UrgencyLevel;
  label: string;
} {
  if (status === 'EXPIRED') return { level: 'EXPIRED', label: 'Expired' };
  const prepMs = Date.parse(preparedAt);
  const deadMs = Date.parse(pickupDeadline);
  const totalMs = Math.max(1, deadMs - prepMs);
  const remMs = deadMs - nowMs;
  if (remMs <= 0) return { level: 'EXPIRED', label: 'Expired' };

  const mins = Math.ceil(remMs / 60000);
  const pct = (remMs / totalMs) * 100;
  const hrs = Math.floor(mins / 60);
  const m = mins % 60;
  const label = hrs === 0 ? `Pick up within ${m}m` : m === 0 ? `Pick up within ${hrs}h` : `Pick up within ${hrs}h ${m}m`;

  if (pct <= 20 || remMs < 30 * 60 * 1000) return { level: 'RED', label };
  if (pct <= 50) return { level: 'YELLOW', label };
  return { level: 'GREEN', label };
}

const STYLES: Record<UrgencyLevel, string> = {
  GREEN: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  YELLOW: 'bg-amber-50 text-amber-800 border-amber-300',
  RED: 'bg-red-50 text-red-800 border-red-300',
  EXPIRED: 'bg-stone-200 text-stone-700 border-stone-300',
};

export function UrgencyBadge({ preparedAt, pickupDeadline, status, isHotMeal }: UrgencyBadgeProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const { level, label } = computeClientUrgency(preparedAt, pickupDeadline, status, nowMs);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STYLES[level]}`}
      title={`Urgency: ${level}`}
    >
      {isHotMeal && level !== 'EXPIRED' ? <Flame className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
      {label}
    </span>
  );
}
