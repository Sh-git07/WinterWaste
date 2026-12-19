import { Filter, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { LocalityOption } from '../types';

export interface MarketplaceFilters {
  foodType: string;
  dietaryTag: string;
  area: string;
  urgency: string;
}

export function FilterPanel({
  filters,
  localities,
  onChange,
  onReset,
}: {
  filters: MarketplaceFilters;
  localities: LocalityOption[];
  onChange: (next: MarketplaceFilters) => void;
  onReset: () => void;
}) {
  const { t } = useTranslation();
  const hasActive = Boolean(
    filters.foodType || filters.dietaryTag || filters.area || filters.urgency
  );

  return (
    <div className="rounded-3xl border border-[#E5DAC8] bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#1B4332]">
          <Filter className="h-4 w-4" />
          {t('filters.title')}
        </div>
        {hasActive && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#52796F] hover:text-[#1B4332]"
          >
            <X className="h-3.5 w-3.5" />
            {t('common.clear')}
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select
          aria-label={t('filters.allFoodTypes')}
          value={filters.foodType}
          onChange={(e) => onChange({ ...filters, foodType: e.target.value })}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">{t('filters.allFoodTypes')}</option>
          <option value="hot_meal">{t('foodType.hot_meal')}</option>
          <option value="packaged">{t('foodType.packaged')}</option>
          <option value="bakery">{t('foodType.bakery')}</option>
          <option value="raw_produce">{t('foodType.raw_produce')}</option>
        </select>

        <select
          aria-label={t('filters.allDiets')}
          value={filters.dietaryTag}
          onChange={(e) => onChange({ ...filters, dietaryTag: e.target.value })}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">{t('filters.allDiets')}</option>
          <option value="veg">{t('diet.veg')}</option>
          <option value="non_veg">{t('diet.non_veg')}</option>
          <option value="vegan">{t('diet.vegan')}</option>
          <option value="jain">{t('diet.jain')}</option>
          <option value="eggetarian">{t('diet.eggetarian')}</option>
        </select>

        <select
          aria-label={t('filters.allAreas')}
          value={filters.area}
          onChange={(e) => onChange({ ...filters, area: e.target.value })}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">{t('filters.allAreas')}</option>
          {localities.map((l) => (
            <option key={l.id} value={l.id}>
              {l.area}
            </option>
          ))}
        </select>

        <select
          aria-label={t('urgency.allLevels')}
          value={filters.urgency}
          onChange={(e) => onChange({ ...filters, urgency: e.target.value })}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">{t('urgency.allLevels')}</option>
          <option value="RED">{t('urgency.red')}</option>
          <option value="YELLOW">{t('urgency.yellow')}</option>
          <option value="GREEN">{t('urgency.green')}</option>
        </select>
      </div>
    </div>
  );
}
