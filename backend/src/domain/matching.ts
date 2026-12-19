import type { DietaryTag, FoodType } from './types';

export interface NgoCandidate {
  userId: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  nightShelter: boolean;
  capacityPerDay: number;
  dietPrefs: DietaryTag[];
}

export interface MatchableDonation {
  lat: number;
  lng: number;
  foodType: FoodType;
  quantityPackets: number;
  dietaryTags: DietaryTag[];
}

export interface NgoMatchResult {
  ngo: NgoCandidate;
  score: number; // 0..100 rounded to 1 decimal
  distanceKm: number;
  breakdown: {
    distance: number; // 0..0.50
    capacity: number; // 0..0.25
    diet: number; // 0..0.15
    nightShelter: number; // 0..0.10
  };
  why: string;
}

const EARTH_RADIUS_KM = 6371;
const MAX_DISTANCE_KM = 25;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function scoreNgoMatch(donation: MatchableDonation, ngo: NgoCandidate): NgoMatchResult {
  const distanceKm = haversineKm(donation.lat, donation.lng, ngo.lat, ngo.lng);

  // 0.50 * distance (1.0 at 0 km, tapers linearly to 0 at >=25 km)
  const distanceNorm = Math.max(0, 1 - distanceKm / MAX_DISTANCE_KM);
  const distance = 0.5 * distanceNorm;

  // 0.25 * capacity fit (full score when donation fits comfortably; proportional if exceeding)
  const safeCap = Math.max(1, ngo.capacityPerDay);
  const capacityNorm =
    donation.quantityPackets <= safeCap
      ? 1
      : Math.max(0.1, safeCap / donation.quantityPackets);
  const capacity = 0.25 * capacityNorm;

  // 0.15 * diet match (ratio of donation dietary tags accepted by NGO; if NGO has no restrictions/empty list, 0.5 neutral)
  let dietNorm = 0.5;
  let dietReason = 'flexible dietary prefs';
  if (ngo.dietPrefs.length > 0 && donation.dietaryTags.length > 0) {
    const matched = donation.dietaryTags.filter((tag) => ngo.dietPrefs.includes(tag));
    dietNorm = matched.length / donation.dietaryTags.length;
    dietReason =
      matched.length === donation.dietaryTags.length
        ? `matches ${matched.join('/')} diet`
        : matched.length > 0
          ? `partial diet match (${matched.join('/')})`
          : 'diet mismatch';
  }
  const diet = 0.15 * dietNorm;

  // 0.10 * nightShelter bonus (hot_meal ONLY)
  const nightShelterBonus =
    donation.foodType === 'hot_meal' && ngo.nightShelter ? 0.1 : 0;

  const totalScore = Math.round((distance + capacity + diet + nightShelterBonus) * 1000) / 10;

  const reasons: string[] = [
    `${distanceKm.toFixed(1)} km away`,
    donation.quantityPackets <= safeCap
      ? `fits ${donation.quantityPackets}/${safeCap} daily capacity`
      : `partial capacity (${safeCap}/${donation.quantityPackets} packets)`,
    dietReason,
  ];
  if (nightShelterBonus > 0) {
    reasons.push('+night shelter priority for hot meal');
  }

  return {
    ngo,
    score: totalScore,
    distanceKm: Math.round(distanceKm * 10) / 10,
    breakdown: {
      distance: Math.round(distance * 1000) / 1000,
      capacity: Math.round(capacity * 1000) / 1000,
      diet: Math.round(diet * 1000) / 1000,
      nightShelter: nightShelterBonus,
    },
    why: reasons.join(' · '),
  };
}

export function rankNgosForDonation(
  donation: MatchableDonation,
  ngos: NgoCandidate[]
): NgoMatchResult[] {
  return ngos
    .map((ngo) => scoreNgoMatch(donation, ngo))
    .sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm);
}
