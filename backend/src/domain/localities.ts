export interface Locality {
  id: string;
  city: 'Kanpur' | 'Lucknow';
  area: string;
  lat: number;
  lng: number;
}

export const LOCALITIES: Locality[] = [
  { id: 'knp-civil-lines', city: 'Kanpur', area: 'Civil Lines, Kanpur', lat: 26.4754, lng: 80.3468 },
  { id: 'knp-swaroop-nagar', city: 'Kanpur', area: 'Swaroop Nagar, Kanpur', lat: 26.4847, lng: 80.3125 },
  { id: 'knp-kakadeo', city: 'Kanpur', area: 'Kakadeo, Kanpur', lat: 26.4785, lng: 80.2921 },
  { id: 'knp-kidwai-nagar', city: 'Kanpur', area: 'Kidwai Nagar, Kanpur', lat: 26.4307, lng: 80.3267 },
  { id: 'knp-govind-nagar', city: 'Kanpur', area: 'Govind Nagar, Kanpur', lat: 26.4479, lng: 80.3052 },
  { id: 'knp-kalyanpur', city: 'Kanpur', area: 'Kalyanpur, Kanpur', lat: 26.5067, lng: 80.2564 },
  { id: 'knp-naveen-market', city: 'Kanpur', area: 'Naveen Market, Kanpur', lat: 26.4712, lng: 80.3358 },
  { id: 'lko-hazratganj', city: 'Lucknow', area: 'Hazratganj, Lucknow', lat: 26.8467, lng: 80.9462 },
  { id: 'lko-gomti-nagar', city: 'Lucknow', area: 'Gomti Nagar, Lucknow', lat: 26.8496, lng: 80.9988 },
  { id: 'lko-aliganj', city: 'Lucknow', area: 'Aliganj, Lucknow', lat: 26.8902, lng: 80.9421 },
  { id: 'lko-indira-nagar', city: 'Lucknow', area: 'Indira Nagar, Lucknow', lat: 26.8857, lng: 80.9927 },
  { id: 'lko-charbagh', city: 'Lucknow', area: 'Charbagh, Lucknow', lat: 26.8318, lng: 80.9196 },
  { id: 'lko-aminabad', city: 'Lucknow', area: 'Aminabad, Lucknow', lat: 26.8489, lng: 80.9233 },
  { id: 'lko-rajajipuram', city: 'Lucknow', area: 'Rajajipuram, Lucknow', lat: 26.8473, lng: 80.8806 },
];

export function findLocalityById(id: string): Locality | undefined {
  return LOCALITIES.find((l) => l.id === id);
}

export function findLocalityByArea(area: string): Locality | undefined {
  const lower = area.toLowerCase();
  return LOCALITIES.find((l) => l.area.toLowerCase() === lower || l.id === lower);
}
