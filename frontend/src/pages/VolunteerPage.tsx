import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, PackageCheck, Truck } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { Layout } from '../components/Layout';
import { DonationCard } from '../components/DonationCard';
import { DeliveryTimeline } from '../components/DeliveryTimeline';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { LoadMoreButton } from '../components/LoadMoreButton';
import type { Donation, PaginatedResponse } from '../types';

export function VolunteerPage() {
  const [tab, setTab] = useState<'open' | 'mine'>('open');
  const [openTasks, setOpenTasks] = useState<Donation[]>([]);
  const [openNextToken, setOpenNextToken] = useState<string | null>(null);
  const [myTasks, setMyTasks] = useState<Donation[]>([]);
  const [mineNextToken, setMineNextToken] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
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
      setError(getApiErrorMessage(err, 'Failed to load open pickups.'));
    } finally {
      setLoading(false);
    }
  }, []);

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
      setLoadMoreError(getApiErrorMessage(err, 'Could not load more pickups.'));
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
      setError(getApiErrorMessage(err, 'Failed to load your tasks.'));
    } finally {
      setLoading(false);
    }
  }, []);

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
      setLoadMoreError(getApiErrorMessage(err, 'Could not load more tasks.'));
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
    setBusyId(donationId);
    try {
      const { data } = await api.post<{ donation: Donation }>(`/donations/${donationId}/${action}`);
      if (action === 'accept') {
        setOpenTasks((prev) => prev.filter((d) => d.donationId !== donationId));
      } else {
        setMyTasks((prev) => prev.map((d) => (d.donationId === donationId ? data.donation : d)));
      }
      setSuccess(okMsg);
    } catch (err) {
      setError(getApiErrorMessage(err, `Failed to ${action} task.`));
      if (tab === 'open') void loadOpen();
      else void loadMine();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Layout
      title="Volunteer Dispatch"
      subtitle="Deliver claimed meals quickly while hot food stays safe (food details are read-only)"
    >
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
          Open Pickups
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
          My Tasks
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
          <EmptyState
            title="No claimed pickups waiting"
            description="When an NGO claims a donation, it appears here for volunteer pickup."
          />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
            {openTasks.map((d) => (
              <DonationCard
                key={d.donationId}
                donation={d}
                extra={
                  <div className="rounded-xl bg-[#FAF6EF] px-3 py-2 text-xs text-[#33413A]">
                    Deliver to: <strong>{d.claimedByNgoName}</strong>
                    {d.claim?.ngoArea ? ` (${d.claim.ngoArea})` : ''}
                  </div>
                }
                footer={
                  <button
                    type="button"
                    disabled={busyId === d.donationId}
                    onClick={() =>
                      void runAction(d.donationId, 'accept', 'Task accepted! Switch to My Tasks to update pickup.')
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] disabled:opacity-60"
                  >
                    {busyId === d.donationId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Truck className="h-3.5 w-3.5" />
                    )}
                    Accept pickup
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
        <EmptyState
          title="No assigned tasks yet"
          description="Accept an open pickup to start delivering meals across Kanpur & Lucknow."
        />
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
                    Drop-off: <strong>{d.claimedByNgoName}</strong>
                    {d.claim?.ngoArea ? ` (${d.claim.ngoArea})` : ''}
                  </div>
                  <DeliveryTimeline donation={d} />
                </div>
              }
              footer={
                d.effectiveStatus === 'ASSIGNED' ? (
                  <button
                    type="button"
                    disabled={busyId === d.donationId}
                    onClick={() =>
                      void runAction(d.donationId, 'collect', 'Marked as collected! Deliver safely to the NGO.')
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] disabled:opacity-60"
                  >
                    <PackageCheck className="h-3.5 w-3.5" />
                    Mark collected
                  </button>
                ) : d.effectiveStatus === 'COLLECTED' ? (
                  <button
                    type="button"
                    disabled={busyId === d.donationId}
                    onClick={() =>
                      void runAction(d.donationId, 'deliver', 'Marked as delivered! Waiting for NGO confirmation.')
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#C97A2B] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark delivered
                  </button>
                ) : (
                  <span className="text-xs text-[#5A6760]">
                    {d.effectiveStatus === 'COMPLETED'
                      ? 'Completed and confirmed by NGO'
                      : 'Delivered — awaiting NGO confirmation'}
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
