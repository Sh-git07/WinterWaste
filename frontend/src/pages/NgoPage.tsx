import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ShieldAlert } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { Layout } from '../components/Layout';
import { DonationCard } from '../components/DonationCard';
import { FilterPanel, type MarketplaceFilters } from '../components/FilterPanel';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { SAFETY_DISCLAIMER, type Donation, type LocalityOption } from '../types';

const DEFAULT_FILTERS: MarketplaceFilters = {
  foodType: '',
  dietaryTag: '',
  area: '',
  urgency: '',
};

export function NgoPage() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [localities, setLocalities] = useState<LocalityOption[]>([]);
  const [filters, setFilters] = useState<MarketplaceFilters>(DEFAULT_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMarketplace = useCallback(async (f: MarketplaceFilters) => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (f.foodType) params.foodType = f.foodType;
      if (f.dietaryTag) params.dietaryTag = f.dietaryTag;
      if (f.area) params.area = f.area;
      if (f.urgency) params.urgency = f.urgency;
      const { data } = await api.get<{ donations: Donation[] }>('/donations/marketplace', { params });
      setDonations(data.donations);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load marketplace listings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api
      .get<{ localities: LocalityOption[] }>('/localities')
      .then(({ data }) => setLocalities(data.localities))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void loadMarketplace(filters);
  }, [filters, loadMarketplace]);

  return (
    <Layout
      title="NGO Marketplace"
      subtitle="Soonest-expiring surplus food listings sorted by pickup deadline"
    >
      <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-900">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>{SAFETY_DISCLAIMER}</p>
        </div>
      </div>

      <div className="mb-6">
        <FilterPanel
          filters={filters}
          localities={localities}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
        />
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton count={4} />
      ) : donations.length === 0 ? (
        <EmptyState
          title="No matching surplus listings"
          description="Try clearing filters or check back shortly as donors post festive & night meals."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {donations.map((d) => (
            <DonationCard key={d.donationId} donation={d} />
          ))}
        </div>
      )}
    </Layout>
  );
}
