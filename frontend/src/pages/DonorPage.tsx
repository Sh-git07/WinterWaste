import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Flame, ImagePlus, Loader2, ShieldAlert, Sparkles, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Layout } from '../components/Layout';
import { DonationCard } from '../components/DonationCard';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { LoadMoreButton } from '../components/LoadMoreButton';
import { compressImageToJpegDataUrl } from '../utils/compressImage';
import {
  MAX_WINDOW_HOURS,
  type DietaryTag,
  type Donation,
  type DonorSource,
  type FoodType,
  type LocalityOption,
  type NgoMatch,
  type PaginatedResponse,
  type StorageMethod,
} from '../types';

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

const DIET_KEYS: DietaryTag[] = ['veg', 'non_veg', 'vegan', 'jain', 'eggetarian'];

export function DonorPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [nextToken, setNextToken] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [localities, setLocalities] = useState<LocalityOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [matchesById, setMatchesById] = useState<Record<string, NgoMatch[]>>({});
  const [loadingMatchId, setLoadingMatchId] = useState<string | null>(null);

  const [description, setDescription] = useState('');
  const [source, setSource] = useState<DonorSource>('wedding');
  const [foodType, setFoodType] = useState<FoodType>('hot_meal');
  const [quantityPackets, setQuantityPackets] = useState(40);
  const [preparedAt, setPreparedAt] = useState(() => toLocalDateTimeInput(new Date(Date.now() - 15 * 60000)));
  const [pickupDeadline, setPickupDeadline] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 90 * 60000))
  );
  const [storageMethod, setStorageMethod] = useState<StorageMethod>('hot_box');
  const [allergensText, setAllergensText] = useState('dairy');
  const [dietaryTags, setDietaryTags] = useState<DietaryTag[]>(['veg']);
  const [localityId, setLocalityId] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [imageInfo, setImageInfo] = useState<string | null>(null);

  const loadMine = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLoadMoreError(null);
    try {
      const [mineRes, locRes] = await Promise.all([
        api.get<PaginatedResponse<Donation>>('/donations/mine', { params: { limit: 20 } }),
        api.get<{ localities: LocalityOption[] }>('/localities'),
      ]);
      setDonations(mineRes.data.items);
      setNextToken(mineRes.data.nextToken);
      setLocalities(locRes.data.localities);
      const match = locRes.data.localities.find((l) => l.area === user?.area);
      setLocalityId((prev) => prev || match?.id || locRes.data.localities[0]?.id || '');
    } catch (err) {
      setError(getApiErrorMessage(err, t('donor.loadErr')));
    } finally {
      setLoading(false);
    }
  }, [user?.area, t]);

  async function loadMoreMine() {
    if (!nextToken) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const { data } = await api.get<PaginatedResponse<Donation>>('/donations/mine', {
        params: { limit: 20, nextToken },
      });
      setDonations((prev) => [...prev, ...data.items]);
      setNextToken(data.nextToken);
    } catch (err) {
      setLoadMoreError(getApiErrorMessage(err, t('donor.loadMoreErr')));
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  function handleFoodTypeChange(next: FoodType) {
    setFoodType(next);
    const prepMs = Date.parse(preparedAt);
    if (!Number.isNaN(prepMs)) {
      const safeHours = next === 'hot_meal' ? 1.75 : Math.min(6, MAX_WINDOW_HOURS[next]);
      setPickupDeadline(toLocalDateTimeInput(new Date(prepMs + safeHours * 3600000)));
    }
  }

  function toggleDiet(tag: DietaryTag) {
    setDietaryTags((prev) =>
      prev.includes(tag) ? (prev.length > 1 ? prev.filter((t) => t !== tag) : prev) : [...prev, tag]
    );
  }

  async function handleImagePick(file: File | undefined) {
    if (!file) {
      setImageData(undefined);
      setImageInfo(null);
      return;
    }
    setError(null);
    try {
      const dataUrl = await compressImageToJpegDataUrl(file);
      const kb = Math.round(((dataUrl.length - 'data:image/jpeg;base64,'.length) * 3) / 4 / 1024);
      setImageData(dataUrl);
      setImageInfo(t('donor.photoReady', { kb }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.photoError'));
      setImageData(undefined);
      setImageInfo(null);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const allergens = allergensText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const { data } = await api.post<{ donation: Donation }>('/donations', {
        description,
        source,
        foodType,
        quantityPackets: Number(quantityPackets),
        preparedAt: new Date(preparedAt).toISOString(),
        pickupDeadline: new Date(pickupDeadline).toISOString(),
        storageMethod,
        allergens,
        dietaryTags,
        localityId: localityId || undefined,
        pickupAddress,
        imageData,
      });
      setDonations((prev) => [data.donation, ...prev]);
      setSuccess(t('donor.publishedOk'));
      setDescription('');
      setPickupAddress('');
      setImageData(undefined);
      setImageInfo(null);
    } catch (err) {
      setError(getApiErrorMessage(err, t('donor.publishErr')));
    } finally {
      setSubmitting(false);
    }
  }

  async function loadMatches(donationId: string) {
    if (matchesById[donationId]) {
      setMatchesById((prev) => {
        const copy = { ...prev };
        delete copy[donationId];
        return copy;
      });
      return;
    }
    setLoadingMatchId(donationId);
    setError(null);
    try {
      const { data } = await api.get<{ matches: NgoMatch[] }>(`/donations/${donationId}/matches`);
      setMatchesById((prev) => ({ ...prev, [donationId]: data.matches }));
    } catch (err) {
      setError(getApiErrorMessage(err, t('donor.matchErr')));
    } finally {
      setLoadingMatchId(null);
    }
  }

  async function handleCancel(donationId: string) {
    setError(null);
    setSuccess(null);
    setCancellingId(donationId);
    try {
      const { data } = await api.post<{ donation: Donation }>(`/donations/${donationId}/cancel`);
      setDonations((prev) => prev.map((d) => (d.donationId === donationId ? data.donation : d)));
      setSuccess(t('donor.cancelledOk'));
    } catch (err) {
      setError(getApiErrorMessage(err, t('donor.cancelErr')));
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <Layout title={t('donor.pageTitle')} subtitle={t('donor.pageSubtitle')}>
      <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-900">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>{t('common.safetyDisclaimer')}</p>
        </div>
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

      <section className="mb-8 rounded-3xl border border-[#E5DAC8] bg-white p-6 shadow-sm">
        <h2 className="font-display mb-1 text-xl font-semibold text-[#1B4332]">{t('donor.formTitle')}</h2>
        <p className="mb-5 text-xs text-[#5A6760]">{t('donor.formHint')}</p>

        <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">{t('donor.descLabel')}</label>
            <input
              type="text"
              required
              minLength={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('donor.descPlaceholder')}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">{t('donor.sourceLabel')}</label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as DonorSource)}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            >
              <option value="wedding">{t('source.wedding')}</option>
              <option value="hotel_buffet">{t('source.hotel_buffet')}</option>
              <option value="festive_party">{t('source.festive_party')}</option>
              <option value="restaurant">{t('source.restaurant')}</option>
              <option value="home_kitchen">{t('source.home_kitchen')}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">
              {t('donor.foodTypeLabel', { hours: MAX_WINDOW_HOURS[foodType] })}
            </label>
            <select
              value={foodType}
              onChange={(e) => handleFoodTypeChange(e.target.value as FoodType)}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            >
              <option value="hot_meal">{t('foodType.hot_meal')} (2h)</option>
              <option value="bakery">{t('foodType.bakery')} (12h)</option>
              <option value="packaged">{t('foodType.packaged')} (24h)</option>
              <option value="raw_produce">{t('foodType.raw_produce')} (48h)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">{t('donor.quantityLabel')}</label>
            <input
              type="number"
              required
              min={1}
              max={5000}
              value={quantityPackets}
              onChange={(e) => setQuantityPackets(Number(e.target.value))}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">{t('donor.storageLabel')}</label>
            <select
              value={storageMethod}
              onChange={(e) => setStorageMethod(e.target.value as StorageMethod)}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            >
              <option value="hot_box">{t('storage.hot_box')}</option>
              <option value="insulated_container">{t('storage.insulated_container')}</option>
              <option value="refrigerated">{t('storage.refrigerated')}</option>
              <option value="room_temp_sealed">{t('storage.room_temp_sealed')}</option>
              <option value="cold_storage">{t('storage.cold_storage')}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">{t('donor.preparedAtLabel')}</label>
            <input
              type="datetime-local"
              required
              value={preparedAt}
              onChange={(e) => setPreparedAt(e.target.value)}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">{t('donor.deadlineLabel')}</label>
            <input
              type="datetime-local"
              required
              value={pickupDeadline}
              onChange={(e) => setPickupDeadline(e.target.value)}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">{t('donor.localityLabel')}</label>
            <select
              value={localityId}
              onChange={(e) => setLocalityId(e.target.value)}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            >
              {localities.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">{t('donor.addressLabel')}</label>
            <input
              type="text"
              required
              minLength={4}
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder={t('donor.addressPlaceholder')}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1A261F]">{t('donor.allergensLabel')}</label>
            <input
              type="text"
              value={allergensText}
              onChange={(e) => setAllergensText(e.target.value)}
              placeholder={t('donor.allergensPlaceholder')}
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#1A261F]">{t('donor.dietaryTagsLabel')}</span>
            <div className="flex flex-wrap gap-1.5">
              {DIET_KEYS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleDiet(tag)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    dietaryTags.includes(tag)
                      ? 'bg-[#1B4332] text-white'
                      : 'border border-[#D8CCB8] bg-white text-[#1A261F]'
                  }`}
                >
                  {t(`diet.${tag}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-[#C7B89E] bg-[#FAF6EF]/60 px-4 py-3 text-sm text-[#1B4332] hover:border-[#1B4332]">
              <ImagePlus className="h-5 w-5 shrink-0" />
              <div className="flex-1">
                <div className="font-medium">{t('donor.photoPrompt')}</div>
                <div className="text-xs text-[#5A6760]">{imageInfo || t('donor.photoHint')}</div>
              </div>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => void handleImagePick(e.target.files?.[0])}
              />
            </label>
            {imageData && (
              <img src={imageData} alt="Preview" className="mt-2 h-28 w-44 rounded-2xl object-cover" />
            )}
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-semibold text-[#FAF6EF] transition hover:bg-[#2D6A4F] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? t('donor.publishing') : t('donor.publish')}
            </button>
          </div>
        </form>
      </section>

      <section>
        <h2 className="font-display mb-4 text-xl font-semibold text-[#1B4332]">{t('donor.myDonations')}</h2>
        {loading ? (
          <LoadingSkeleton count={2} />
        ) : donations.length === 0 ? (
          <EmptyState title={t('donor.emptyTitle')} description={t('donor.emptyDesc')} />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {donations.map((d) => (
                <DonationCard
                  key={d.donationId}
                  donation={d}
                  extra={
                    d.effectiveStatus === 'ASSIGNED' && d.delivery?.pickupCode ? (
                      <div className="rounded-2xl border-2 border-[#1B4332] bg-[#FAF6EF] px-4 py-3 text-center">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#52796F]">
                          {t('donor.pickupCodeTitle')}
                        </div>
                        <div className="font-display mt-1 text-3xl font-bold tracking-[0.25em] text-[#1B4332]">
                          {d.delivery.pickupCode}
                        </div>
                        <p className="mt-1 text-xs font-medium text-[#33413A]">
                          {t('donor.pickupCodeShareNote')}
                        </p>
                      </div>
                    ) : matchesById[d.donationId] ? (
                      <div className="space-y-2 rounded-2xl border border-[#E5DAC8] bg-[#FAF6EF] p-3">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[#1B4332]">
                          {t('donor.rankedNgos', { count: matchesById[d.donationId].length })}
                        </div>
                        {matchesById[d.donationId].length === 0 ? (
                          <p className="text-xs text-[#5A6760]">{t('donor.noNgosYet')}</p>
                        ) : (
                          <ul className="space-y-2">
                            {matchesById[d.donationId].slice(0, 3).map((m) => (
                              <li key={m.ngo.userId} className="rounded-xl bg-white p-2.5 text-xs shadow-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#1A261F]">
                                    {m.ngo.name}
                                    {m.ngo.nightShelter && (
                                      <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-[#C97A2B]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#8A4F12]">
                                        <Flame className="h-2.5 w-2.5" />
                                        {t('donor.nightShelterBadge')}
                                      </span>
                                    )}
                                  </span>
                                  <span className="rounded-full bg-[#1B4332] px-2 py-0.5 text-[11px] font-semibold text-white">
                                    {t('donor.points', { score: m.score })}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11px] text-[#5A6760]">{m.why}</p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ) : undefined
                  }
                  footer={
                    d.effectiveStatus === 'AVAILABLE' ? (
                      <>
                        <button
                          type="button"
                          disabled={loadingMatchId === d.donationId}
                          onClick={() => void loadMatches(d.donationId)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#1B4332] bg-white px-3 py-1.5 text-xs font-semibold text-[#1B4332] hover:bg-[#FAF6EF] disabled:opacity-60"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {matchesById[d.donationId]
                            ? t('donor.hideMatches')
                            : loadingMatchId === d.donationId
                              ? t('donor.ranking')
                              : t('donor.bestMatches')}
                        </button>
                        <button
                          type="button"
                          disabled={cancellingId === d.donationId}
                          onClick={() => void handleCancel(d.donationId)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {cancellingId === d.donationId ? t('donor.cancelling') : t('donor.cancelListing')}
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-[#5A6760]">
                        {d.claimedByNgoName
                          ? t('donor.claimedBy', { name: d.claimedByNgoName })
                          : t('donor.statusLabel', { status: t(`status.${d.effectiveStatus}`) })}
                      </span>
                    )
                  }
                />
              ))}
            </div>
            <LoadMoreButton
              hasMore={Boolean(nextToken)}
              loading={loadingMore}
              error={loadMoreError}
              onLoadMore={() => void loadMoreMine()}
            />
          </>
        )}
      </section>
    </Layout>
  );
}
