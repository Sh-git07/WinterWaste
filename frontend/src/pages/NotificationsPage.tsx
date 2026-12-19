import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Bell, CheckCheck, Clock } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { Layout } from '../components/Layout';
import { EmptyState } from '../components/EmptyState';
import { LoadMoreButton } from '../components/LoadMoreButton';
import type { NotificationRecord, PaginatedResponse } from '../types';

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [nextToken, setNextToken] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLoadMoreError(null);
    try {
      const { data } = await api.get<PaginatedResponse<NotificationRecord> & { unreadCount: number }>(
        '/notifications',
        { params: { limit: 20 } }
      );
      setItems(data.items);
      setNextToken(data.nextToken);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, []);

  async function loadMore() {
    if (!nextToken) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const { data } = await api.get<PaginatedResponse<NotificationRecord> & { unreadCount: number }>(
        '/notifications',
        { params: { limit: 20, nextToken } }
      );
      setItems((prev) => [...prev, ...data.items]);
      setNextToken(data.nextToken);
      setUnreadCount((c) => c + data.unreadCount);
    } catch (err) {
      setLoadMoreError(getApiErrorMessage(err, 'Could not load more alerts.'));
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  async function markOne(notifId: string) {
    try {
      await api.post(`/notifications/${encodeURIComponent(notifId)}/read`);
      setItems((prev) =>
        prev.map((n) => (n.notifId === notifId ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not mark notification as read.'));
    }
  }

  async function markAll() {
    try {
      await api.post('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not mark all notifications read.'));
    }
  }

  return (
    <Layout
      title="Notifications"
      subtitle="In-app rescue updates stored locally in DynamoDB (no external SMS/email yet)"
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="text-sm text-[#5A6760]">
          {unreadCount > 0 ? `${unreadCount} unread update(s)` : 'All caught up'}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAll()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#1B4332] px-3 py-1.5 text-xs font-semibold text-[#1B4332] hover:bg-[#1B4332] hover:text-white"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        )}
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
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-[#E5DAC8] bg-white" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No alerts yet"
          description="Claims, volunteer pickups, deliveries, confirmations, and approaching deadlines will appear here."
        />
      ) : (
        <>
          <ul className="space-y-3">
          {items.map((n) => (
            <li
              key={n.notifId}
              className={`flex items-start justify-between gap-4 rounded-2xl border p-4 shadow-sm ${
                n.read ? 'border-[#E5DAC8] bg-white/80' : 'border-[#1B4332]/30 bg-white'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    n.type === 'deadline_approaching'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-[#F1E9DC] text-[#1B4332]'
                  }`}
                >
                  {n.type === 'deadline_approaching' ? (
                    <Clock className="h-4 w-4" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#1A261F]">{n.title}</h3>
                    {!n.read && (
                      <span className="h-2 w-2 rounded-full bg-[#C97A2B]" aria-label="Unread" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#4C5952]">{n.message}</p>
                  <p className="mt-1 text-[11px] text-[#7A837D]">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => void markOne(n.notifId)}
                  className="shrink-0 rounded-lg border border-[#D8CCB8] px-2.5 py-1 text-[11px] font-semibold text-[#1B4332] hover:bg-[#FAF6EF]"
                >
                  Mark read
                </button>
              )}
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
