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

export interface DonationMetaItem {
  PK: string;
  SK: 'META';
  GSI1PK?: string;
  GSI1SK?: string;
  GSI2PK: string;
  GSI2SK: string;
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
  lat: number;
  lng: number;
  pickupAddress: string;
  status: DonationStatus;
  claimedByNgoId?: string;
  claimedByNgoName?: string;
  volunteerId?: string;
  volunteerName?: string;
  hasImage?: boolean;
  /** @deprecated Legacy inline field; new writes store images in DONATION#<id>/IMAGE. */
  imageData?: string;
  isDemoSeed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DonationImageItem {
  PK: string;
  SK: 'IMAGE';
  donationId: string;
  imageData: string;
  contentType: string;
  createdAt: string;
}

export interface ClaimItem {
  PK: string;
  SK: 'CLAIM';
  GSI2PK: string;
  GSI2SK: string;
  donationId: string;
  ngoId: string;
  ngoName: string;
  ngoArea: string;
  ngoNightShelter: boolean;
  claimedAt: string;
  confirmedAt?: string;
}

export interface DeliveryItem {
  PK: string;
  SK: 'DELIVERY';
  GSI2PK: string;
  GSI2SK: string;
  donationId: string;
  volunteerId: string;
  volunteerName: string;
  assignedAt: string;
  collectedAt?: string;
  deliveredAt?: string;
  /** Secret 4-digit pickup code; ONLY ever returned to the owning donor. */
  pickupCode?: string;
  pickupCodeConsumed?: boolean;
  pickupCodeAttempts?: number;
  lockedUntil?: string;
}

export interface UrgencyInfo {
  level: UrgencyLevel;
  minutesRemaining: number;
  percentRemaining: number;
  label: string;
}

export interface DonationView extends DonationMetaItem {
  effectiveStatus: DonationStatus;
  urgency: UrgencyInfo;
  claim?: ClaimItem | null;
  delivery?: DeliveryItem | null;
}
