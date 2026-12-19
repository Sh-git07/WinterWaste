import { useState } from 'react';
import { AlertTriangle, Flame, Image as ImageIcon, Loader2, MapPin, Package, Utensils } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import {
  FOOD_TYPE_LABELS,
  SOURCE_LABELS,
  STORAGE_LABELS,
  type Donation,
} from '../types';
import { StatusBadge } from './StatusBadge';
import { UrgencyBadge } from './UrgencyBadge';

export function DonationCard({
  donation,
  footer,
  extra,
}: {
  donation: Donation;
  footer?: React.ReactNode;
  extra?: React.ReactNode;
}) {
  const [loadedImage, setLoadedImage] = useState<string | undefined>(donation.imageData);
  const [loadingImage, setLoadingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  async function fetchImage() {
    setLoadingImage(true);
    setImageError(null);
    try {
      const { data } = await api.get<{ imageData: string }>(`/donations/${donation.donationId}/image`);
      setLoadedImage(data.imageData);
    } catch (err) {
      setImageError(getApiErrorMessage(err, 'Could not load photo.'));
    } finally {
      setLoadingImage(false);
    }
  }

  const showCountdown =
    donation.effectiveStatus === 'AVAILABLE' || donation.effectiveStatus === 'EXPIRED';

  return (
    <article className="flex flex-col rounded-3xl border border-[#E5DAC8] bg-white p-5 shadow-sm transition hover:border-[#C7B89E]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={donation.effectiveStatus} />
          {donation.foodType === 'hot_meal' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#C97A2B]/15 px-2.5 py-0.5 text-xs font-semibold text-[#8A4F12]">
              <Flame className="h-3 w-3" />
              Hot Meal
            </span>
          )}
          {donation.isDemoSeed && (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
              Sample data
            </span>
          )}
        </div>
        {showCountdown && (
          <UrgencyBadge
            preparedAt={donation.preparedAt}
            pickupDeadline={donation.pickupDeadline}
            status={donation.effectiveStatus}
            isHotMeal={donation.foodType === 'hot_meal'}
          />
        )}
      </div>

      {loadedImage ? (
        <img
          src={loadedImage}
          alt={donation.description}
          className="mb-3 h-36 w-full rounded-2xl object-cover"
        />
      ) : donation.hasImage ? (
        <div className="mb-3 flex flex-col gap-1.5">
          <button
            type="button"
            disabled={loadingImage}
            onClick={() => void fetchImage()}
            className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-[#D8CCB8] bg-[#FAF6EF] px-3 py-1.5 text-xs font-medium text-[#1B4332] hover:bg-[#F1E9DC] disabled:opacity-60"
          >
            {loadingImage ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImageIcon className="h-3.5 w-3.5" />
            )}
            {loadingImage ? 'Loading photo…' : 'View photo · फ़ोटो देखें'}
          </button>
          {imageError && <span className="text-[11px] text-red-700">{imageError}</span>}
        </div>
      ) : null}

      <h3 className="font-display text-lg font-semibold text-[#1A261F]">{donation.description}</h3>
      <p className="mt-0.5 text-xs text-[#5A6760]">
        {SOURCE_LABELS[donation.source]} · {donation.donorName}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#33413A]">
        <div className="flex items-center gap-1.5">
          <Package className="h-3.5 w-3.5 text-[#52796F]" />
          <span>{donation.quantityPackets} packets</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Utensils className="h-3.5 w-3.5 text-[#52796F]" />
          <span>{FOOD_TYPE_LABELS[donation.foodType]}</span>
        </div>
        <div className="col-span-2 flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#52796F]" />
          <span className="truncate">
            {donation.pickupAddress} — {donation.area}
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-[#F1E9DC] px-2.5 py-0.5 text-[11px] font-medium text-[#1B4332]">
          {STORAGE_LABELS[donation.storageMethod]}
        </span>
        {donation.dietaryTags.map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium capitalize text-emerald-800"
          >
            {tag.replace('_', ' ')}
          </span>
        ))}
        {donation.allergens.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
            <AlertTriangle className="h-3 w-3" />
            Allergens: {donation.allergens.join(', ')}
          </span>
        )}
      </div>

      {extra && <div className="mt-3">{extra}</div>}
      {footer && <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F1E9DC] pt-3">{footer}</div>}
    </article>
  );
}
