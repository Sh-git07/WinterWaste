import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Flame, HandHeart, Loader2, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, getApiErrorMessage } from '../api/client';
import { Layout } from '../components/Layout';
import { DonationCard } from '../components/DonationCard';
import { DeliveryTimeline } from '../components/DeliveryTimeline';
import { FilterPanel, type MarketplaceFilters } from '../components/FilterPanel';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { LoadMoreButton } from '../components/LoadMoreButton';
import type { Donation, LocalityOption, PaginatedResponse } from '../types';

const DEFAULT_FILTERS: MarketplaceFilters = {
  foodType: '',
  dietaryTag: '',
  area: '',
  urgency: '',
};

export function NgoPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'marketplace' | 'claims'>('marketplace');
  const [donations, setDonations] = useState<Donation[]>([]);
  const [mktNextToken, setMktNextToken] = useState<string | null>(null);
  const [claims, setClaims] = useState<Donation[]>([]);
  const [claimsNextToken, setClaimsNextToken] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [localities, setLocalities] = useState<LocalityOption[]>([]);
  const [filters, setFilters] = useState<MarketplaceFilters>(DEFAULT_FILTERS);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadMarketplace = useCallback(async (f: MarketplaceFilters) => {
    setLoading(true);
    setError(null);
    setLoadMoreError(null);
    try {
      const params: Record<string, string | number> = { limit: 20 };
      if (f.foodType) params.foodType = f.foodType;
      if (f.dietaryTag) params.dietaryTag = f.dietaryTag;
      if (f.area) params.area = f.area;
      if (f.urgency) params.urgency = f.urgency;
      const { data } = await api.get<PaginatedResponse<Donation>>('/donations/marketplace', { params });
      setDonations(data.items);
      setMktNextToken(data.nextToken);
    } catch (err) {
      setError(getApiErrorMessage(err, t('ngo.loadMarketErr')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  async function loadMoreMarketplace() {
    if (!mktNextToken) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const params: Record<string, string | number> = { limit: 20, nextToken: mktNextToken };
      if (filters.foodType) params.foodType = filters.foodType;
      if (filters.dietaryTag) params.dietaryTag = filters.dietaryTag;
      if (filters.area) params.area = filters.area;
      if (filters.urgency) params.urgency = filters.urgency;
      const { data } = await api.get<PaginatedResponse<Donation>>('/donations/marketplace', { params });
      setDonations((prev) => [...prev, ...data.items]);
      setMktNextToken(data.nextToken);
    } catch (err) {
      setLoadMoreError(getApiErrorMessage(err, t('ngo.loadMoreMarketErr')));
    } finally {
      setLoadingMore(false);
    }
  }

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLoadMoreError(null);
    try {
      const { data } = await api.get<PaginatedResponse<Donation>>('/claims/mine', { params: { limit: 20 } });
      setClaims(data.items);
      setClaimsNextToken(data.nextToken);
    } catch (err) {
      setError(getApiErrorMessage(err, t('ngo.loadClaimsErr')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  async function loadMoreClaims() {
    if (!claimsNextToken) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const { data } = await api.get<PaginatedResponse<Donation>>('/claims/mine', {
        params: { limit: 20, nextToken: claimsNextToken },
      });
      setClaims((prev) => [...prev, ...data.items]);
      setClaimsNextToken(data.nextToken);
    } catch (err) {
      setLoadMoreError(getApiErrorMessage(err, t('ngo.loadMoreClaimsErr')));
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    api
      .get<{ localities: LocalityOption[] }>('/localities')
      .then(({ data }) => setLocalities(data.localities))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (tab === 'marketplace') void loadMarketplace(filters);
    else void loadClaims();
  }, [tab, filters, loadMarketplace, loadClaims]);

  async function handleClaim(donationId: string) {
    setError(null);
    setSuccess(null);
    setBusyId(donationId);
    try {
      await api.post(`/donations/${donationId}/claim`);
      setDonations((prev) => prev.filter((d) => d.donationId !== donationId));
      setSuccess(t('ngo.claimedOk'));
    } catch (err) {
      setError(getApiErrorMessage(err, t('ngo.claimErr')));
      // Keep the error visible instead of calling loadMarketplace() (which resets error & unmounts cards).
      if (
        err &&
        typeof err === 'object' &&
        'response' in err &&
        (err as { response?: { status?: number } }).response?.status === 409
      ) {
        setDonations((prev) => prev.filter((d) => d.donationId !== donationId));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirm(donationId: string) {
    setError(null);
    setSuccess(null);
    setBusyId(donationId);
    try {
      const { data } = await api.post<{ donation: Donation }>(`/donations/${donationId}/confirm`);
      setClaims((prev) => prev.map((d) => (d.donationId === donationId ? data.donation : d)));
      setSuccess(t('ngo.confirmedOk'));
    } catch (err) {
      setError(getApiErrorMessage(err, t('ngo.confirmErr')));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Layout title={t('ngo.pageTitle')} subtitle={t('ngo.pageSubtitle')}>
      <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-900">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>{t('common.safetyDisclaimer')}</p>
        </div>
      </div>

      <div className="mb-5 flex gap-2">
        <button
          type="button"
          onClick={() => setTab('marketplace')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'marketplace'
              ? 'bg-[#1B4332] text-[#FAF6EF]'
              : 'border border-[#D8CCB8] bg-white text-[#1B4332]'
          }`}
        >
          {t('ngo.tabMarketplace')}
        </button>
        <button
          type="button"
          onClick={() => setTab('claims')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'claims'
              ? 'bg-[#1B4332] text-[#FAF6EF]'
              : 'border border-[#D8CCB8] bg-white text-[#1B4332]'
          }`}
        >
          {t('ngo.tabClaims')}
        </button>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {success}
        </div>
      )}

      {tab === 'marketplace' ? (
        <>
          <div className="mb-6">
            <FilterPanel
              filters={filters}
              localities={localities}
              onChange={setFilters}
              onReset={() => setFilters(DEFAULT_FILTERS)}
            />
          </div>

          {loading ? (
            <LoadingSkeleton count={4} />
          ) : donations.length === 0 ? (
            <EmptyState title={t('ngo.emptyMarketTitle')} description={t('ngo.emptyMarketDesc')} />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                {donations.map((d) => (
                  <DonationCard
                    key={d.donationId}
                    donation={d}
                    extra={
                      d.match ? (
                        <div className="rounded-xl bg-[#FAF6EF] px-3 py-2 text-[11px] text-[#33413A]">
                          <div className="flex items-center justify-between gap-2 font-semibold text-[#1B4332]">
                            <span>{t('ngo.matchScore', { score: d.match.score })}</span>
                            {d.match.nightShelterBoost && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#C97A2B]/15 px-2 py-0.5 text-[10px] text-[#8A4F12]">
                                <Flame className="h-2.5 w-2.5" />
                                {t('ngo.shelterBoost')}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[#5A6760]">{d.match.why}</p>
                        </div>
                      ) : undefined
                    }
                    footer={
                      <button
                        type="button"
                        disabled={busyId === d.donationId}
                        onClick={() => void handleClaim(d.donationId)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] transition hover:bg-[#2D6A4F] disabled:opacity-60"
                      >
                        {busyId === d.donationId ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <HandHeart className="h-3.5 w-3.5" />
                        )}
                        {busyId === d.donationId ? t('ngo.claiming') : t('ngo.claimBtn')}
                      </button>
                    }
                  />
                ))}
              </div>
              <LoadMoreButton
                hasMore={Boolean(mktNextToken)}
                loading={loadingMore}
                error={loadMoreError}
                onLoadMore={() => void loadMoreMarketplace()}
              />
            </>
          )}
        </>
      ) : loading ? (
        <LoadingSkeleton count={2} />
      ) : claims.length === 0 ? (
        <EmptyState title={t('ngo.emptyClaimsTitle')} description={t('ngo.emptyClaimsDesc')} />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {claims.map((d) => (
              <DonationCard
                key={d.donationId}
                donation={d}
                extra={<DeliveryTimeline donation={d} />}
                footer={
                  d.effectiveStatus === 'DELIVERED' ? (
                    <button
                      type="button"
                      disabled={busyId === d.donationId}
                      onClick={() => void handleConfirm(d.donationId)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] disabled:opacity-60"
                    >
                      {busyId === d.donationId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {t('ngo.confirmBtn')}
                    </button>
                  ) : (
                    <span className="text-xs text-[#5A6760]">
                      {d.volunteerName
                        ? t('ngo.volunteerAssigned', { name: d.volunteerName })
                        : t('ngo.waitingVolunteer')}
                    </span>
                  )
                }
              />
            ))}
          </div>
          <LoadMoreButton
            hasMore={Boolean(claimsNextToken)}
            loading={loadingMore}
            error={loadMoreError}
            onLoadMore={() => void loadMoreClaims()}
          />
        </>
      )}
    </Layout>
  );
}
