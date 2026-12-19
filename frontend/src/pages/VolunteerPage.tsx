import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, PackageCheck, Truck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, formatLockCountdown, getApiErrorMessage, parseCollectError } from '../api/client';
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
  const [codeErrors, setCodeErrors] = useState<Record<string, string>>({});
  const [lockedUntilById, setLockedUntilById] = useState<Record<string, string>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const codeInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Tick every second while any task has an active lockUntil countdown
  const hasActiveLock = Object.values(lockedUntilById).some((iso) => Date.parse(iso) > nowMs);
  useEffect(() => {
    if (!hasActiveLock) return;
    const id = window.setInterval(() => {
      const tNow = Date.now();
      setNowMs(tNow);
      setLockedUntilById((prev) => {
        let changed = false;
        const next: Record<string, string> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (Date.parse(v) > tNow) {
            next[k] = v;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasActiveLock]);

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
      const locks: Record<string, string> = {};
      const current = Date.now();
      for (const item of data.items) {
        if (item.delivery?.lockedUntil && Date.parse(item.delivery.lockedUntil) > current) {
          locks[item.donationId] = item.delivery.lockedUntil;
        }
      }
      if (Object.keys(locks).length > 0) {
        setLockedUntilById((prev) => ({ ...prev, ...locks }));
      }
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
      setCodeErrors((prev) => {
        const copy = { ...prev };
        delete copy[donationId];
        return copy;
      });
      const code = (pickupCodes[donationId] ?? '').trim();
      if (!/^\d{4}$/.test(code)) {
        setCodeErrors((prev) => ({ ...prev, [donationId]: t('volunteer.codeRequired') }));
        codeInputRefs.current[donationId]?.focus();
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
          setCodeErrors((prev) => {
            const copy = { ...prev };
            delete copy[donationId];
            return copy;
          });
          setLockedUntilById((prev) => {
            const copy = { ...prev };
            delete copy[donationId];
            return copy;
          });
        }
      }
      setSuccess(okMsg);
    } catch (err) {
      // NEVER refetch/unmount the list on action error — keep the card and error visible.
      if (action === 'collect') {
        const parsed = parseCollectError(err, t('volunteer.actionErr', { action }));
        if (parsed.kind === 'wrong_code') {
          setCodeErrors((prev) => ({ ...prev, [donationId]: parsed.message }));
          setPickupCodes((prev) => ({ ...prev, [donationId]: '' }));
          window.requestAnimationFrame(() => codeInputRefs.current[donationId]?.focus());
        } else if (parsed.kind === 'locked') {
          const lockIso = parsed.lockedUntil || new Date(Date.now() + 5 * 60 * 1000).toISOString();
          setNowMs(Date.now());
          setLockedUntilById((prev) => ({ ...prev, [donationId]: lockIso }));
          setPickupCodes((prev) => ({ ...prev, [donationId]: '' }));
          setCodeErrors((prev) => {
            const copy = { ...prev };
            delete copy[donationId];
            return copy;
          });
        } else if (parsed.kind === 'network' || parsed.kind === 'other') {
          setCodeErrors((prev) => ({ ...prev, [donationId]: parsed.message }));
        } else {
          setError(parsed.message);
        }
      } else {
        setError(getApiErrorMessage(err, t('volunteer.actionErr', { action })));
      }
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
            {myTasks.map((d) => {
              const lockIso = lockedUntilById[d.donationId];
              const isLocked = Boolean(lockIso && Date.parse(lockIso) > nowMs);
              const lockTime = isLocked && lockIso ? formatLockCountdown(lockIso, nowMs) : null;
              const inlineErr = isLocked && lockTime
                ? t('volunteer.lockedCountdown', { time: lockTime })
                : codeErrors[d.donationId];
              const codeVal = pickupCodes[d.donationId] ?? '';
              const isBusy = busyId === d.donationId;

              return (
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
                      <div className="w-full space-y-1.5">
                        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-end">
                          <div className="flex-1">
                            <label
                              htmlFor={`code-${d.donationId}`}
                              className="mb-1 block text-[11px] font-semibold text-[#1A261F]"
                            >
                              {t('volunteer.codeLabel')}
                            </label>
                            <input
                              id={`code-${d.donationId}`}
                              ref={(el) => {
                                codeInputRefs.current[d.donationId] = el;
                              }}
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              disabled={isLocked || isBusy}
                              placeholder={t('volunteer.codePlaceholder')}
                              value={codeVal}
                              aria-invalid={Boolean(inlineErr)}
                              onChange={(e) => {
                                const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                                setPickupCodes((prev) => ({ ...prev, [d.donationId]: digits }));
                                if (codeErrors[d.donationId]) {
                                  setCodeErrors((prev) => {
                                    const copy = { ...prev };
                                    delete copy[d.donationId];
                                    return copy;
                                  });
                                }
                              }}
                              className={`w-full rounded-xl border bg-[#FAF6EF] px-3 py-1.5 text-center font-mono text-sm font-bold tracking-[0.25em] outline-none disabled:opacity-60 ${
                                inlineErr
                                  ? 'border-red-500 ring-2 ring-red-200 focus:border-red-600'
                                  : 'border-[#D8CCB8] focus:border-[#1B4332]'
                              }`}
                            />
                          </div>
                          <button
                            type="button"
                            disabled={isBusy || isLocked || codeVal.length !== 4}
                            onClick={() => void runAction(d.donationId, 'collect', t('volunteer.collectOk'))}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <PackageCheck className="h-3.5 w-3.5" />
                            )}
                            {t('volunteer.collectBtn')}
                          </button>
                        </div>
                        {inlineErr && (
                          <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            {inlineErr}
                          </p>
                        )}
                      </div>
                    ) : d.effectiveStatus === 'COLLECTED' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runAction(d.donationId, 'deliver', t('volunteer.deliverOk'))}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#C97A2B] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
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
              );
            })}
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
