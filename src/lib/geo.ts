export interface CityLocation {
  city: string;
  locality: string;
  lat: number;
  lng: number;
}

export const INDIA_LOCATIONS: CityLocation[] = [
  { city: "Pune", locality: "Hadapsar", lat: 18.5089, lng: 73.9259 },
  { city: "Pune", locality: "Kothrud", lat: 18.5074, lng: 73.8077 },
  { city: "Pune", locality: "Wakad", lat: 18.5987, lng: 73.7604 },
  { city: "Pune", locality: "Viman Nagar", lat: 18.5679, lng: 73.9143 },
  { city: "Pune", locality: "Katraj", lat: 18.4529, lng: 73.8652 },
  { city: "Pune", locality: "Pimpri-Chinchwad", lat: 18.6298, lng: 73.7997 },
  { city: "Mumbai", locality: "Andheri West", lat: 19.1363, lng: 72.8277 },
  { city: "Mumbai", locality: "Dadar", lat: 19.0178, lng: 72.8478 },
  { city: "Mumbai", locality: "Thane West", lat: 19.2183, lng: 72.9781 },
  { city: "Nagpur", locality: "Dharampeth", lat: 21.1422, lng: 79.0609 },
  { city: "Nagpur", locality: "Sitabuldi", lat: 21.1458, lng: 79.0882 },
  { city: "Delhi", locality: "Lajpat Nagar", lat: 28.5677, lng: 77.2433 },
  { city: "Delhi", locality: "Dwarka", lat: 28.5921, lng: 77.046 },
  { city: "Bengaluru", locality: "Indiranagar", lat: 12.9784, lng: 77.6408 },
  { city: "Bengaluru", locality: "Whitefield", lat: 12.9698, lng: 77.75 },
  { city: "Lucknow", locality: "Gomti Nagar", lat: 26.8467, lng: 80.9462 },
  { city: "Lucknow", locality: "Aliganj", lat: 26.892, lng: 80.942 },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function resolveLocationCoords(query: string): CityLocation {
  const lower = query.toLowerCase();
  const match = INDIA_LOCATIONS.find(
    (loc) =>
      lower.includes(loc.locality.toLowerCase()) ||
      lower.includes(loc.city.toLowerCase())
  );
  return match ?? INDIA_LOCATIONS[0];
}

/**
 * Privacy helper: if worker has NOT opted in to exact live location sharing,
 * snap/jitter coordinates by ~400m deterministically by ID so map pins stay neighborhood-level.
 */
export function getPrivacyAwareCoords(
  id: string,
  lat: number,
  lng: number,
  shareExact: boolean
): { lat: number; lng: number } {
  if (shareExact) return { lat, lng };
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) % 1000;
  }
  const offsetLat = ((hash % 40) - 20) * 0.00018;
  const offsetLng = (((hash >> 3) % 40) - 20) * 0.00018;
  return {
    lat: Number((lat + offsetLat).toFixed(4)),
    lng: Number((lng + offsetLng).toFixed(4)),
  };
}
