import { calculateDistance } from './geometry.js';

const FALLBACK_HOSPITALS = [
  {
    id: 'fallback-rajvithi',
    name: 'Rajavithi Hospital',
    lat: 13.7649,
    lng: 100.5356,
    phone: '02-206-2900',
    source: 'fallback',
  },
  {
    id: 'fallback-siriraj',
    name: 'Siriraj Hospital',
    lat: 13.7589,
    lng: 100.4856,
    phone: '02-419-7000',
    source: 'fallback',
  },
  {
    id: 'fallback-chula',
    name: 'King Chulalongkorn Memorial Hospital',
    lat: 13.7324,
    lng: 100.5364,
    phone: '02-256-4000',
    source: 'fallback',
  },
  {
    id: 'fallback-ramathibodi',
    name: 'Ramathibodi Hospital',
    lat: 13.7662,
    lng: 100.5266,
    phone: '02-201-1000',
    source: 'fallback',
  },
];

export const formatDistance = (meters) => {
  if (!Number.isFinite(meters)) return 'N/A';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
};

/**
 * Searches OpenStreetMap Overpass API for the nearest hospital or medical clinic,
 * falling back to curated regional hospitals if the network request fails or returns empty.
 */
export const findNearestHospitals = async (location, limit = 3) => {
  const referencePoint = location || { lat: 13.7563, lng: 100.5018 };

  const fallbackSorted = FALLBACK_HOSPITALS.map((h) => ({
    ...h,
    distance: calculateDistance(referencePoint, { lat: h.lat, lng: h.lng }),
  }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);

  if (!location) {
    return fallbackSorted;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const query = `
      [out:json][timeout:5];
      (
        node["amenity"="hospital"](around:8000,${location.lat},${location.lng});
        way["amenity"="hospital"](around:8000,${location.lat},${location.lng});
        node["amenity"="clinic"](around:4000,${location.lat},${location.lng});
      );
      out center 15;
    `;

    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    if (!response.ok) return fallbackSorted;

    const data = await response.json();
    const elements = (data.elements || [])
      .map((el) => {
        const lat = el.lat ?? el.center?.lat;
        const lng = el.lon ?? el.center?.lon;
        const name = el.tags?.name || el.tags?.['name:en'] || el.tags?.['name:th'];
        if (!lat || !lng || !name) return null;

        return {
          id: `osm-${el.id}`,
          name,
          lat,
          lng,
          phone: el.tags?.phone || el.tags?.['contact:phone'] || '1669',
          emergency: el.tags?.emergency || 'yes',
          distance: calculateDistance(referencePoint, { lat, lng }),
          source: 'openstreetmap',
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.distance - b.distance);

    return elements.length > 0 ? elements.slice(0, limit) : fallbackSorted;
  } catch {
    clearTimeout(timeoutId);
    return fallbackSorted;
  }
};

export const createDispatchRecord = ({
  alertType,
  location,
  hospital,
  riskEvaluation,
  profile,
  autoTriggered = false,
}) => ({
  id: `INC-${Date.now().toString(36).toUpperCase()}`,
  timestamp: new Date().toISOString(),
  alertType,
  autoTriggered,
  location: location
    ? { lat: Number(location.lat.toFixed(6)), lng: Number(location.lng.toFixed(6)) }
    : null,
  hospital: hospital
    ? {
        name: hospital.name,
        distanceMeters: Math.round(hospital.distance || 0),
        phone: hospital.phone || '1669',
        lat: hospital.lat,
        lng: hospital.lng,
        source: hospital.source,
      }
    : null,
  riskScore: riskEvaluation?.score ?? 0,
  riskLevel: riskEvaluation?.level ?? 'LOW',
  userProfile: {
    ip: profile?.ip || 'local',
    displayName: profile?.displayName || 'Traveler',
    ageGroup: profile?.ageGroup || 'adult',
    emergencyContact: profile?.emergencyContact || '',
    medicalNotes: profile?.medicalNotes || '',
  },
});
