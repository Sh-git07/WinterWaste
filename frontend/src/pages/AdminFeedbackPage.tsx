import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, getApiErrorMessage } from '../api/client';
import { Layout } from '../components/Layout';
import { EmptyState } from '../components/EmptyState';
import { LoadMoreButton } from '../components/LoadMoreButton';
import { formatIstDateTime } from '../utils/dateTime';
import type { PaginatedResponse } from '../types';

interface FeedbackRecord {
  feedbackId: string;
  rating: number;
  comment: string;
  role: string;
  page: string;
  createdAt: string;
}

export function AdminFeedbackPage() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<FeedbackRecord[]>([]);
  const [nextToken, setNextToken] = useState<string | null>(null);
  const [ratingFilter, setRatingFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLoadMoreError(null);
    try {
      const params: Record<string, string | number> = { limit: 20 };
      if (ratingFilter) params.rating = ratingFilter;
      if (roleFilter) params.role = roleFilter;
      const { data } = await api.get<PaginatedResponse<FeedbackRecord>>('/admin/feedback', { params });
      setItems(data.items);
      setNextToken(data.nextToken);
    } catch (err) {
      setError(getApiErrorMessage(err, t('feedback.loadErr')));
    } finally {
      setLoading(false);
    }
  }, [ratingFilter, roleFilter, t]);

  async function loadMore() {
    if (!nextToken) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const params: Record<string, string | number> = { limit: 20, nextToken };
      if (ratingFilter) params.rating = ratingFilter;
      if (roleFilter) params.role = roleFilter;
      const { data } = await api.get<PaginatedResponse<FeedbackRecord>>('/admin/feedback', { params });
      setItems((prev) => [...prev, ...data.items]);
      setNextToken(data.nextToken);
    } catch (err) {
      setLoadMoreError(getApiErrorMessage(err, t('feedback.loadErr')));
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Layout title={t('feedback.adminTitle')} subtitle={t('feedback.adminSubtitle')}>
      <div className="mb-5 grid gap-3 rounded-3xl border border-[#E5DAC8] bg-white p-4 sm:grid-cols-2">
        <select
          aria-label={t('feedback.allRatings')}
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">{t('feedback.allRatings')}</option>
          {[5, 4, 3, 2, 1].map((r) => (
            <option key={r} value={String(r)}>
              {r} ★
            </option>
          ))}
        </select>

        <select
          aria-label={t('feedback.allRoles')}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">{t('feedback.allRoles')}</option>
          <option value="visitor">visitor</option>
          <option value="donor">donor</option>
          <option value="ngo">ngo</option>
          <option value="volunteer">volunteer</option>
          <option value="admin">admin</option>
        </select>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-[#E5DAC8] bg-white" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState title={t('feedback.emptyTitle')} description={t('feedback.emptyDesc')} />
      ) : (
        <>
          <ul className="space-y-3">
            {items.map((f) => (
              <li
                key={f.feedbackId}
                className="rounded-2xl border border-[#E5DAC8] bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-[#C97A2B]">
                    {Array.from({ length: f.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                    <span className="ml-2 rounded-full bg-[#F1E9DC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B4332]">
                      {f.role}
                    </span>
                    <span className="text-[11px] text-[#5A6760]">{f.page}</span>
                  </div>
                  <span className="text-[11px] text-[#7A837D]">
                    {formatIstDateTime(f.createdAt, i18n.language)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#1A261F]">{f.comment}</p>
              </li>
            ))}
          </ul>
          <LoadMoreButton
            hasMore={Boolean(nextToken)}
            loading={loadingMore}
            error={loadMoreError}
            onLoadMore={() => void loadMore()}
          />
        </>
      )}
    </Layout>
  );
}
