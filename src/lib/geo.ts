export interface DistrictCentroid {
  state: "Maharashtra" | "Goa" | "Karnataka";
  district: string;
  lat: number;
  lng: number;
}

export const SERVICE_DISTRICTS: DistrictCentroid[] = [
  // Maharashtra
  { state: "Maharashtra", district: "Pune", lat: 18.5204, lng: 73.8567 },
  { state: "Maharashtra", district: "Nashik", lat: 19.9975, lng: 73.7898 },
  { state: "Maharashtra", district: "Ahilyanagar (Ahmednagar)", lat: 19.0948, lng: 74.748 },
  { state: "Maharashtra", district: "Satara", lat: 17.6805, lng: 74.0183 },
  { state: "Maharashtra", district: "Sangli", lat: 16.8524, lng: 74.5815 },
  { state: "Maharashtra", district: "Kolhapur", lat: 16.705, lng: 74.2433 },
  { state: "Maharashtra", district: "Solapur", lat: 17.6599, lng: 75.9064 },
  { state: "Maharashtra", district: "Chhatrapati Sambhajinagar", lat: 19.8762, lng: 75.3433 },
  { state: "Maharashtra", district: "Jalgaon", lat: 21.0077, lng: 75.5626 },
  { state: "Maharashtra", district: "Nagpur", lat: 21.1458, lng: 79.0882 },
  { state: "Maharashtra", district: "Amravati", lat: 20.932, lng: 77.7523 },
  { state: "Maharashtra", district: "Latur", lat: 18.4088, lng: 76.5604 },
  { state: "Maharashtra", district: "Nanded", lat: 19.1383, lng: 77.321 },
  { state: "Maharashtra", district: "Ratnagiri", lat: 16.9902, lng: 73.312 },
  { state: "Maharashtra", district: "Sindhudurg", lat: 16.3492, lng: 73.5594 },
  { state: "Maharashtra", district: "Thane", lat: 19.2183, lng: 72.9781 },
  { state: "Maharashtra", district: "Raigad", lat: 18.5158, lng: 73.1822 },
  { state: "Maharashtra", district: "Dhule", lat: 20.9042, lng: 74.7749 },
  { state: "Maharashtra", district: "Akola", lat: 20.7002, lng: 77.0082 },
  { state: "Maharashtra", district: "Beed", lat: 18.9891, lng: 75.7601 },
  // Goa
  { state: "Goa", district: "North Goa", lat: 15.6033, lng: 73.8165 },
  { state: "Goa", district: "South Goa", lat: 15.2736, lng: 73.958 },
  // Karnataka
  { state: "Karnataka", district: "Belagavi", lat: 15.8497, lng: 74.4977 },
  { state: "Karnataka", district: "Dharwad", lat: 15.4589, lng: 75.0078 },
  { state: "Karnataka", district: "Vijayapura", lat: 16.8302, lng: 75.71 },
  { state: "Karnataka", district: "Bagalkot", lat: 16.1691, lng: 75.6615 },
  { state: "Karnataka", district: "Kalaburagi", lat: 17.3297, lng: 76.8343 },
  { state: "Karnataka", district: "Bengaluru Rural", lat: 13.2846, lng: 77.6078 },
  { state: "Karnataka", district: "Mysuru", lat: 12.2958, lng: 76.6394 },
  { state: "Karnataka", district: "Shivamogga", lat: 13.9299, lng: 75.5681 },
  { state: "Karnataka", district: "Mandya", lat: 12.5218, lng: 76.8951 },
  { state: "Karnataka", district: "Hassan", lat: 13.0033, lng: 76.1004 },
  { state: "Karnataka", district: "Uttara Kannada", lat: 14.7955, lng: 74.6869 },
];

export function haversineKm(
  lat1: number | null | undefined,
  lng1: number | null | undefined,
  lat2: number | null | undefined,
  lng2: number | null | undefined
): number | null {
  if (
    typeof lat1 !== "number" ||
    typeof lng1 !== "number" ||
    typeof lat2 !== "number" ||
    typeof lng2 !== "number" ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return null;
  }

  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function haversineMeters(
  lat1: number | null | undefined,
  lng1: number | null | undefined,
  lat2: number | null | undefined,
  lng2: number | null | undefined
): number | null {
  if (
    typeof lat1 !== "number" ||
    typeof lng1 !== "number" ||
    typeof lat2 !== "number" ||
    typeof lng2 !== "number" ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return null;
  }

  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function findNearestDistrict(lat: number, lng: number): DistrictCentroid {
  let nearest = SERVICE_DISTRICTS[0];
  let bestDist = Infinity;

  for (const d of SERVICE_DISTRICTS) {
    const dist = haversineKm(lat, lng, d.lat, d.lng) ?? Infinity;
    if (dist < bestDist) {
      bestDist = dist;
      nearest = d;
    }
  }
  return nearest;
}

export function buildGoogleMapsDirectionsUrl(opts: {
  lat?: number | null;
  lng?: number | null;
  query?: string | null;
}): string {
  if (typeof opts.lat === "number" && typeof opts.lng === "number") {
    return `https://www.google.com/maps/dir/?api=1&destination=${opts.lat},${opts.lng}`;
  }
  const encoded = encodeURIComponent(opts.query || "Maharashtra, India");
  return `https://www.google.com/maps/search/?api=1&query=${encoded}`;
}

export function buildWhatsAppUrl(phone: string | null | undefined, text?: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  const formatted = digits.length === 10 ? `91${digits}` : digits;
  const base = `https://wa.me/${formatted}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
