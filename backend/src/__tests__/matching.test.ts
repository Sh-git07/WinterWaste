import { describe, expect, it } from 'vitest';
import { haversineKm, rankNgosForDonation, scoreNgoMatch, type NgoCandidate } from '../domain/matching';

describe('NGO matching and winter nightShelter boost', () => {
  const civilLines = { lat: 26.4754, lng: 80.3468 };
  const naveenMarket = { lat: 26.4712, lng: 80.3358 };
  const kalyanpur = { lat: 26.5067, lng: 80.2564 };

  const shelterNgo: NgoCandidate = {
    userId: 'ngo-shelter',
    name: 'Aashray Night Shelter',
    area: 'Naveen Market, Kanpur',
    ...naveenMarket,
    nightShelter: true,
    capacityPerDay: 200,
    dietPrefs: ['veg'],
  };

  const regularNgoSameSpot: NgoCandidate = {
    userId: 'ngo-regular',
    name: 'City Food Bank',
    area: 'Naveen Market, Kanpur',
    ...naveenMarket,
    nightShelter: false,
    capacityPerDay: 200,
    dietPrefs: ['veg'],
  };

  const farNgo: NgoCandidate = {
    userId: 'ngo-far',
    name: 'Kalyanpur Trust',
    area: 'Kalyanpur, Kanpur',
    ...kalyanpur,
    nightShelter: false,
    capacityPerDay: 100,
    dietPrefs: ['non_veg'],
  };

  it('computes reasonable haversine distances', () => {
    expect(haversineKm(civilLines.lat, civilLines.lng, civilLines.lat, civilLines.lng)).toBe(0);
    const d = haversineKm(civilLines.lat, civilLines.lng, naveenMarket.lat, naveenMarket.lng);
    expect(d).toBeGreaterThan(0.5);
    expect(d).toBeLessThan(2.5);
  });

  it('applies +0.10 (+10 points) nightShelter bonus ONLY for hot_meal', () => {
    const hotMeal = {
      ...civilLines,
      foodType: 'hot_meal' as const,
      quantityPackets: 50,
      dietaryTags: ['veg' as const],
    };
    const packaged = { ...hotMeal, foodType: 'packaged' as const };

    const shelterHot = scoreNgoMatch(hotMeal, shelterNgo);
    const regularHot = scoreNgoMatch(hotMeal, regularNgoSameSpot);
    expect(shelterHot.breakdown.nightShelter).toBe(0.1);
    expect(regularHot.breakdown.nightShelter).toBe(0);
    expect(Math.round((shelterHot.score - regularHot.score) * 10) / 10).toBe(10);
    expect(shelterHot.why).toContain('night shelter priority');

    const shelterPack = scoreNgoMatch(packaged, shelterNgo);
    const regularPack = scoreNgoMatch(packaged, regularNgoSameSpot);
    expect(shelterPack.breakdown.nightShelter).toBe(0);
    expect(shelterPack.score).toBe(regularPack.score);
  });

  it('ranks nearby matching shelter above distant mismatched NGO', () => {
    const ranked = rankNgosForDonation(
      {
        ...civilLines,
        foodType: 'hot_meal',
        quantityPackets: 60,
        dietaryTags: ['veg'],
      },
      [farNgo, regularNgoSameSpot, shelterNgo]
    );
    expect(ranked[0].ngo.userId).toBe('ngo-shelter');
    expect(ranked[1].ngo.userId).toBe('ngo-regular');
    expect(ranked[2].ngo.userId).toBe('ngo-far');
    expect(ranked[0].why).toContain('km away');
  });
});
