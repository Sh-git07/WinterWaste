import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, Loader2, MessageSquare, Star, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, getApiErrorMessage } from '../api/client';
import { OPEN_FEEDBACK_EVENT } from './WinterGuide';

export function FeedbackModal() {
  const { t } = useTranslation();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const handler = () => {
      setOpen(true);
      setSent(false);
      setError(null);
    };
    window.addEventListener(OPEN_FEEDBACK_EVENT, handler);
    return () => window.removeEventListener(OPEN_FEEDBACK_EVENT, handler);
  }, []);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post('/feedback', {
        rating,
        comment: comment.trim(),
        page: location.pathname,
      });
      setSent(true);
      setComment('');
    } catch (err) {
      setError(getApiErrorMessage(err, t('feedback.submitErr')));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('feedback.title')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#E5DAC8] bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#1B4332]">
            <MessageSquare className="h-5 w-5" />
            <h2 className="font-display text-lg font-semibold">{t('feedback.title')}</h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t('common.close')}
            className="rounded-xl p-1.5 text-[#5A6760] hover:bg-[#FAF6EF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {sent ? (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
            <p className="text-sm font-medium text-[#1A261F]">{t('feedback.thanks')}</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl bg-[#1B4332] px-5 py-2 text-xs font-semibold text-[#FAF6EF]"
            >
              {t('common.close')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[#5A6760]">{t('feedback.subtitle')}</p>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {error}
              </div>
            )}

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#1A261F]">
                {t('feedback.ratingLabel')}
              </span>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`${n} / 5`}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                      n <= rating
                        ? 'border-[#C97A2B] bg-amber-50 text-[#C97A2B]'
                        : 'border-[#D8CCB8] bg-[#FAF6EF] text-[#9AA59F]'
                    }`}
                  >
                    <Star className="h-4 w-4 fill-current" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="fb-comment" className="mb-1 block text-xs font-semibold text-[#1A261F]">
                {t('feedback.commentLabel')}
              </label>
              <textarea
                id="fb-comment"
                required
                rows={4}
                maxLength={500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t('feedback.commentPlaceholder')}
                className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
              />
              <div className="mt-1 text-right text-[11px] text-[#6A766F]">
                {comment.length} / 500
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl border border-[#D8CCB8] px-4 py-2 text-xs font-semibold text-[#1B4332]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting || !comment.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#2D6A4F] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {submitting ? t('feedback.submitting') : t('feedback.submit')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
