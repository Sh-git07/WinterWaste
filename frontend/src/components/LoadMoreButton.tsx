import { AlertCircle, ChevronDown, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function LoadMoreButton({
  hasMore,
  loading,
  error,
  onLoadMore,
}: {
  hasMore: boolean;
  loading: boolean;
  error?: string | null;
  onLoadMore: () => void;
}) {
  const { t } = useTranslation();
  if (!hasMore && !error) return null;

  return (
    <div className="mt-6 flex flex-col items-center gap-2">
      {error && (
        <div className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}
      {hasMore && (
        <button
          type="button"
          disabled={loading}
          onClick={onLoadMore}
          className="inline-flex items-center gap-2 rounded-xl border border-[#1B4332] bg-white px-5 py-2.5 text-sm font-semibold text-[#1B4332] shadow-sm transition hover:bg-[#1B4332] hover:text-[#FAF6EF] disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
          {loading ? t('common.loadingMore') : t('common.loadMore')}
        </button>
      )}
    </div>
  );
}
