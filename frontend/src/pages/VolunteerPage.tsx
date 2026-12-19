import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, PackageCheck, Truck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, getApiErrorMessage } from '../api/client';
import { Layout } from '../components/Layout';
import { DonationCard } from '../components/DonationCard';
import { DeliveryTimeline } from '../components/DeliveryTimeline';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { LoadMoreButton } from '../components/LoadMoreButton';
import type { Donation, PaginatedResponse } from '../types';

export function VolunteerPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'open' | 'mine'>('open');
  const [openTasks, setOpenTasks] = useState<Donation[]>([]);
  const [openNextToken, setOpenNextToken] = useState<string | null>(null);
  const [myTasks, setMyTasks] = useState<Donation[]>([]);
  const [mineNextToken, setMineNextToken] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pickupCodes, setPickupCodes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadOpen = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLoadMoreError(null);
    try {
      const { data } = await api.get<PaginatedResponse<Donation>>('/tasks/open', { params: { limit: 20 } });
      setOpenTasks(data.items);
      setOpenNextToken(data.nextToken);
    } catch (err) {
      setError(getApiErrorMessage(err, t('volunteer.loadOpenErr')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  async function loadMoreOpen() {
    if (!openNextToken) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const { data } = await api.get<PaginatedResponse<Donation>>('/tasks/open', {
        params: { limit: 20, nextToken: openNextToken },
      });
      setOpenTasks((prev) => [...prev, ...data.items]);
      setOpenNextToken(data.nextToken);
    } catch (err) {
      setLoadMoreError(getApiErrorMessage(err, t('volunteer.loadMoreOpenErr')));
    } finally {
      setLoadingMore(false);
    }
  }

  const loadMine = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLoadMoreError(null);
    try {
      const { data } = await api.get<PaginatedResponse<Donation>>('/tasks/mine', { params: { limit: 20 } });
      setMyTasks(data.items);
      setMineNextToken(data.nextToken);
    } catch (err) {
      setError(getApiErrorMessage(err, t('volunteer.loadMineErr')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  async function loadMoreMine() {
    if (!mineNextToken) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const { data } = await api.get<PaginatedResponse<Donation>>('/tasks/mine', {
        params: { limit: 20, nextToken: mineNextToken },
      });
      setMyTasks((prev) => [...prev, ...data.items]);
      setMineNextToken(data.nextToken);
    } catch (err) {
      setLoadMoreError(getApiErrorMessage(err, t('volunteer.loadMoreMineErr')));
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    if (tab === 'open') void loadOpen();
    else void loadMine();
  }, [tab, loadOpen, loadMine]);

  async function runAction(donationId: string, action: 'accept' | 'collect' | 'deliver', okMsg: string) {
    setError(null);
    setSuccess(null);
    if (action === 'collect') {
      const code = (pickupCodes[donationId] ?? '').trim();
      if (!/^\d{4}$/.test(code)) {
        setError(t('volunteer.codeRequired'));
        return;
      }
    }
    setBusyId(donationId);
    try {
      const body = action === 'collect' ? { code: (pickupCodes[donationId] ?? '').trim() } : undefined;
      const { data } = await api.post<{ donation: Donation }>(`/donations/${donationId}/${action}`, body);
      if (action === 'accept') {
        setOpenTasks((prev) => prev.filter((d) => d.donationId !== donationId));
      } else {
        setMyTasks((prev) => prev.map((d) => (d.donationId === donationId ? data.donation : d)));
        if (action === 'collect') {
          setPickupCodes((prev) => {
            const copy = { ...prev };
            delete copy[donationId];
            return copy;
          });
        }
      }
      setSuccess(okMsg);
    } catch (err) {
      setError(getApiErrorMessage(err, t('volunteer.actionErr', { action })));
      if (tab === 'open') void loadOpen();
      else void loadMine();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Layout title={t('volunteer.pageTitle')} subtitle={t('volunteer.pageSubtitle')}>
      <div className="mb-5 flex gap-2">
        <button
          type="button"
          onClick={() => setTab('open')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'open'
              ? 'bg-[#1B4332] text-[#FAF6EF]'
              : 'border border-[#D8CCB8] bg-white text-[#1B4332]'
          }`}
        >
          {t('volunteer.tabOpen')}
        </button>
        <button
          type="button"
          onClick={() => setTab('mine')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'mine'
              ? 'bg-[#1B4332] text-[#FAF6EF]'
              : 'border border-[#D8CCB8] bg-white text-[#1B4332]'
          }`}
        >
          {t('volunteer.tabMine')}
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

      {loading ? (
        <LoadingSkeleton count={2} />
      ) : tab === 'open' ? (
        openTasks.length === 0 ? (
          <EmptyState title={t('volunteer.emptyOpenTitle')} description={t('volunteer.emptyOpenDesc')} />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {openTasks.map((d) => (
                <DonationCard
                  key={d.donationId}
                  donation={d}
                  extra={
                    <div className="rounded-xl bg-[#FAF6EF] px-3 py-2 text-xs text-[#33413A]">
                      {t('volunteer.deliverTo')}: <strong>{d.claimedByNgoName}</strong>
                      {d.claim?.ngoArea ? ` (${d.claim.ngoArea})` : ''}
                    </div>
                  }
                  footer={
                    <button
                      type="button"
                      disabled={busyId === d.donationId}
                      onClick={() => void runAction(d.donationId, 'accept', t('volunteer.acceptOk'))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] disabled:opacity-60"
                    >
                      {busyId === d.donationId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Truck className="h-3.5 w-3.5" />
                      )}
                      {t('volunteer.acceptBtn')}
                    </button>
                  }
                />
              ))}
            </div>
            <LoadMoreButton
              hasMore={Boolean(openNextToken)}
              loading={loadingMore}
              error={loadMoreError}
              onLoadMore={() => void loadMoreOpen()}
            />
          </>
        )
      ) : myTasks.length === 0 ? (
        <EmptyState title={t('volunteer.emptyMineTitle')} description={t('volunteer.emptyMineDesc')} />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {myTasks.map((d) => (
              <DonationCard
                key={d.donationId}
                donation={d}
                extra={
                  <div className="space-y-2">
                    <div className="rounded-xl bg-[#FAF6EF] px-3 py-2 text-xs text-[#33413A]">
                      {t('volunteer.dropOff')}: <strong>{d.claimedByNgoName}</strong>
                      {d.claim?.ngoArea ? ` (${d.claim.ngoArea})` : ''}
                    </div>
                    <DeliveryTimeline donation={d} />
                  </div>
                }
                footer={
                  d.effectiveStatus === 'ASSIGNED' ? (
                    <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <label className="mb-1 block text-[11px] font-semibold text-[#1A261F]">
                          {t('volunteer.codeLabel')}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          placeholder={t('volunteer.codePlaceholder')}
                          value={pickupCodes[d.donationId] ?? ''}
                          onChange={(e) =>
                            setPickupCodes((prev) => ({
                              ...prev,
                              [d.donationId]: e.target.value.replace(/\D/g, '').slice(0, 4),
                            }))
                          }
                          className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF] px-3 py-1.5 text-center font-mono text-sm font-bold tracking-[0.25em] outline-none focus:border-[#1B4332]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busyId === d.donationId}
                        onClick={() => void runAction(d.donationId, 'collect', t('volunteer.collectOk'))}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] disabled:opacity-60"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        {t('volunteer.collectBtn')}
                      </button>
                    </div>
                  ) : d.effectiveStatus === 'COLLECTED' ? (
                    <button
                      type="button"
                      disabled={busyId === d.donationId}
                      onClick={() => void runAction(d.donationId, 'deliver', t('volunteer.deliverOk'))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C97A2B] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t('volunteer.deliverBtn')}
                    </button>
                  ) : (
                    <span className="text-xs text-[#5A6760]">
                      {d.effectiveStatus === 'COMPLETED'
                        ? t('volunteer.completedNote')
                        : t('volunteer.awaitingConfirm')}
                    </span>
                  )
                }
              />
            ))}
          </div>
          <LoadMoreButton
            hasMore={Boolean(mineNextToken)}
            loading={loadingMore}
            error={loadMoreError}
            onLoadMore={() => void loadMoreMine()}
          />
        </>
      )}
    </Layout>
  );
}
