import { useEffect, useState } from 'react';
import { AlertCircle, Flame, HandHeart, Info, Package, Truck, Users } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { Layout } from '../components/Layout';

interface ImpactStats {
  packetsRescued: number;
  donationsCompleted: number;
  deliveriesCompleted: number;
  activeDonors: number;
  activeNgos: number;
  activeVolunteers: number;
  hasDemoSeed: boolean;
  updatedAt?: string;
}

export function ImpactPage() {
  const [stats, setStats] = useState<ImpactStats | null>(null);
  const [includesDemoSeed, setIncludesDemoSeed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ stats: ImpactStats; includesDemoSeed: boolean }>('/stats/impact')
      .then(({ data }) => {
        setStats(data.stats);
        setIncludesDemoSeed(data.includesDemoSeed);
      })
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load impact counters.')))
      .finally(() => setLoading(false));
  }, []);

  const cards = stats
    ? [
        { label: 'Meal packets rescued', value: stats.packetsRescued, icon: Package },
        { label: 'Donations completed', value: stats.donationsCompleted, icon: Flame },
        { label: 'Deliveries completed', value: stats.deliveriesCompleted, icon: Truck },
        { label: 'Active donors', value: stats.activeDonors, icon: Users },
        { label: 'Active NGOs & shelters', value: stats.activeNgos, icon: HandHeart },
        { label: 'Active volunteers', value: stats.activeVolunteers, icon: Truck },
      ]
    : [];

  return (
    <Layout
      title="Impact Counters"
      subtitle="Live atomic counters read directly from STATS#GLOBAL (no table scans)"
    >
      {includesDemoSeed && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          <Info className="h-4 w-4 shrink-0 text-amber-700" />
          Includes sample data seeded locally for demonstration (flagged `isDemoSeed`).
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-3xl border border-[#E5DAC8] bg-white" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.label}
                className="rounded-3xl border border-[#E5DAC8] bg-white p-6 shadow-sm"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F1E9DC] text-[#1B4332]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="font-display text-3xl font-bold text-[#1B4332]">
                  {c.value.toLocaleString()}
                </div>
                <div className="mt-1 text-xs font-medium text-[#5A6760]">{c.label}</div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-xs text-[#6A766F]">
        Every counter above starts at zero unless a donation completes through NGO confirmation (or sample history is
        explicitly loaded by the seed script).
        {stats?.updatedAt ? ` Last updated: ${new Date(stats.updatedAt).toLocaleString()}.` : ''}
      </p>
    </Layout>
  );
}
