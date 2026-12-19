export type FoodType = 'hot_meal' | 'packaged' | 'bakery' | 'raw_produce';
export type DonorSource = 'wedding' | 'hotel_buffet' | 'festive_party' | 'restaurant' | 'home_kitchen';
export type StorageMethod = 'hot_box' | 'refrigerated' | 'insulated_container' | 'room_temp_sealed' | 'cold_storage';
export type DietaryTag = 'veg' | 'non_veg' | 'vegan' | 'jain' | 'eggetarian';
export type DonationStatus =
  | 'AVAILABLE'
  | 'CLAIMED'
  | 'ASSIGNED'
  | 'COLLECTED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export type UrgencyLevel = 'GREEN' | 'YELLOW' | 'RED' | 'EXPIRED';

export interface UrgencyInfo {
  level: UrgencyLevel;
  minutesRemaining: number;
  percentRemaining: number;
  label: string;
}

export interface ClaimRecord {
  donationId: string;
  ngoId: string;
  ngoName: string;
  ngoArea: string;
  ngoNightShelter: boolean;
  claimedAt: string;
  confirmedAt?: string;
}

export interface DeliveryRecord {
  donationId: string;
  volunteerId: string;
  volunteerName: string;
  assignedAt: string;
  collectedAt?: string;
  deliveredAt?: string;
  pickupCode?: string;
  pickupCodeConsumed?: boolean;
  pickupCodeAttempts?: number;
  lockedUntil?: string;
}

export interface Donation {
  donationId: string;
  donorId: string;
  donorName: string;
  source: DonorSource;
  description: string;
  foodType: FoodType;
  quantityPackets: number;
  preparedAt: string;
  pickupDeadline: string;
  storageMethod: StorageMethod;
  allergens: string[];
  dietaryTags: DietaryTag[];
  area: string;
  localityId: string;
  pickupAddress: string;
  status: DonationStatus;
  effectiveStatus: DonationStatus;
  urgency: UrgencyInfo;
  claimedByNgoId?: string;
  claimedByNgoName?: string;
  volunteerId?: string;
  volunteerName?: string;
  hasImage?: boolean;
  imageData?: string;
  isDemoSeed?: boolean;
  createdAt: string;
  updatedAt: string;
  claim?: ClaimRecord | null;
  delivery?: DeliveryRecord | null;
  match?: {
    score: number;
    distanceKm: number;
    why: string;
    nightShelterBoost: boolean;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  nextToken: string | null;
}

export interface NgoMatch {
  ngo: {
    userId: string;
    name: string;
    area: string;
    nightShelter: boolean;
    capacityPerDay: number;
    dietPrefs: string[];
  };
  score: number;
  distanceKm: number;
  why: string;
}

export interface NotificationRecord {
  notifId: string;
  userId: string;
  type:
    | 'claimed'
    | 'volunteer_assigned'
    | 'collected'
    | 'delivered'
    | 'completed'
    | 'deadline_approaching';
  titleKey?: string;
  messageKey?: string;
  params?: Record<string, string | number>;
  title?: string;
  message?: string;
  donationId: string;
  read: boolean;
  createdAt: string;
}

export interface LocalityOption {
  id: string;
  city: string;
  area: string;
  lat: number;
  lng: number;
}

export const FOOD_TYPE_LABELS: Record<FoodType, string> = {
  hot_meal: 'Hot Meal',
  packaged: 'Packaged',
  bakery: 'Bakery',
  raw_produce: 'Raw Produce',
};

export const MAX_WINDOW_HOURS: Record<FoodType, number> = {
  hot_meal: 2,
  packaged: 24,
  bakery: 12,
  raw_produce: 48,
};

export const SOURCE_LABELS: Record<DonorSource, string> = {
  wedding: 'Wedding',
  hotel_buffet: 'Hotel Buffet',
  festive_party: 'Festive Party',
  restaurant: 'Restaurant',
  home_kitchen: 'Home Kitchen',
};

export const STORAGE_LABELS: Record<StorageMethod, string> = {
  hot_box: 'Hot Box',
  insulated_container: 'Insulated Container',
  refrigerated: 'Refrigerated',
  room_temp_sealed: 'Room Temp (Sealed)',
  cold_storage: 'Cold Storage',
};

export const SAFETY_DISCLAIMER =
  'Guidance only — WinterWaste provides deterministic pickup-window guidance, not food-safety certification. Donors and NGOs remain responsible for inspecting temperature, packaging, odour, and allergens before distribution.';
