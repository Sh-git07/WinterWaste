import { Filter, X } from 'lucide-react';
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
  const hasActive = Boolean(
    filters.foodType || filters.dietaryTag || filters.area || filters.urgency
  );

  return (
    <div className="rounded-3xl border border-[#E5DAC8] bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#1B4332]">
          <Filter className="h-4 w-4" />
          Filter listings
        </div>
        {hasActive && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#52796F] hover:text-[#1B4332]"
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select
          aria-label="Filter by food type"
          value={filters.foodType}
          onChange={(e) => onChange({ ...filters, foodType: e.target.value })}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">All food types</option>
          <option value="hot_meal">Hot Meals</option>
          <option value="packaged">Packaged</option>
          <option value="bakery">Bakery</option>
          <option value="raw_produce">Raw Produce</option>
        </select>

        <select
          aria-label="Filter by dietary tag"
          value={filters.dietaryTag}
          onChange={(e) => onChange({ ...filters, dietaryTag: e.target.value })}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">All diets</option>
          <option value="veg">Vegetarian</option>
          <option value="non_veg">Non-Veg</option>
          <option value="vegan">Vegan</option>
          <option value="jain">Jain</option>
          <option value="eggetarian">Eggetarian</option>
        </select>

        <select
          aria-label="Filter by area"
          value={filters.area}
          onChange={(e) => onChange({ ...filters, area: e.target.value })}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">All Kanpur/Lucknow areas</option>
          {localities.map((l) => (
            <option key={l.id} value={l.id}>
              {l.area}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by urgency"
          value={filters.urgency}
          onChange={(e) => onChange({ ...filters, urgency: e.target.value })}
          className="rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3 py-2 text-sm outline-none focus:border-[#1B4332]"
        >
          <option value="">All urgency levels</option>
          <option value="RED">Urgent (RED)</option>
          <option value="YELLOW">Soon (YELLOW)</option>
          <option value="GREEN">Fresh (GREEN)</option>
        </select>
      </div>
    </div>
  );
}
