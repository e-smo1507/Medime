import { env } from '../../config/env.js';

const TYPE_LABELS = {
  hospital: 'Hospital',
  pharmacy: 'Pharmacy / medical store',
  clinic: 'Clinic',
  doctor: 'Doctor',
  dentist: 'Dentist',
};

const ALLOWED_TYPES = new Set(['all', 'hospital', 'pharmacy', 'clinic', 'doctor']);

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function roundDistance(km) {
  return Math.round(km * 10) / 10;
}

export function buildSearchLinks(lat, lng, specialty = '') {
  const origin = `${lat},${lng}`;
  const links = [
    {
      label: 'Hospitals near me',
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`hospital near ${origin}`)}`,
    },
    {
      label: 'Pharmacies near me',
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`pharmacy near ${origin}`)}`,
    },
  ];
  if (specialty) {
    links.push({
      label: `${specialty} near me`,
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${specialty} near ${origin}`)}`,
    });
  }
  return links;
}

function normalizeParams({ lat, lng, radius, type, specialty }) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error('Latitude must be between -90 and 90.');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('Longitude must be between -180 and 180.');
  }
  const radiusMeters = Math.min(10000, Math.max(1000, Number(radius) || 5000));
  const cleanType = ALLOWED_TYPES.has(type) ? type : 'all';
  const cleanSpecialty = String(specialty || '').replace(/[^\p{L}\p{N}\s&/-]/gu, '').trim().slice(0, 60);
  return { lat: latitude, lng: longitude, radius: radiusMeters, type: cleanType, specialty: cleanSpecialty };
}

function dedupeAndSort(places) {
  const seen = new Set();
  const unique = [];
  for (const place of places) {
    const key = `${String(place.name).toLowerCase()}|${Math.round(place.lat * 1000)}|${Math.round(place.lng * 1000)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(place);
  }
  return unique.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 30);
}

function googleTypes(type, specialty) {
  const types = new Set();
  if (type === 'hospital') types.add('hospital');
  else if (type === 'pharmacy') types.add('pharmacy');
  else if (type === 'clinic') {
    types.add('doctor');
    types.add('hospital');
  } else if (type === 'doctor') types.add('doctor');
  else {
    types.add('hospital');
    types.add('pharmacy');
    types.add('doctor');
  }
  if (/dent/i.test(specialty)) types.add('dentist');
  return Array.from(types).slice(0, 5);
}

function kindFromGoogle(place) {
  const types = [place.primaryType, ...(place.types || [])].filter(Boolean);
  if (types.includes('pharmacy')) return 'pharmacy';
  if (types.includes('hospital')) return 'hospital';
  if (types.includes('dentist')) return 'dentist';
  if (types.includes('doctor')) return 'doctor';
  return 'clinic';
}

async function fetchGooglePlaces(params) {
  const url = 'https://places.googleapis.com/v1/places:searchNearby';
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': env.googleMapsApiKey,
      'X-Goog-FieldMask': [
        'places.id',
        'places.displayName',
        'places.formattedAddress',
        'places.location',
        'places.rating',
        'places.userRatingCount',
        'places.nationalPhoneNumber',
        'places.internationalPhoneNumber',
        'places.currentOpeningHours.openNow',
        'places.currentOpeningHours.weekdayDescriptions',
        'places.googleMapsUri',
        'places.websiteUri',
        'places.primaryType',
        'places.types',
        'places.businessStatus',
      ].join(','),
    },
    body: JSON.stringify({
      includedTypes: googleTypes(params.type, params.specialty),
      maxResultCount: 20,
      rankPreference: 'DISTANCE',
      languageCode: 'en',
      regionCode: 'IN',
      locationRestriction: {
        circle: {
          center: { latitude: params.lat, longitude: params.lng },
          radius: params.radius,
        },
      },
    }),
    signal: AbortSignal.timeout(20000),
  });

  const rawText = await response.text();
  let data = {};
  try {
    data = JSON.parse(rawText);
  } catch {
    data = {};
  }
  if (!response.ok) {
    const message = data?.error?.message || `Google Places returned HTTP ${response.status}.`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  const places = (data.places || [])
    .filter((place) => place?.location && place?.displayName?.text)
    .map((place) => {
      const kind = kindFromGoogle(place);
      const lat = place.location.latitude;
      const lng = place.location.longitude;
      const distanceKm = roundDistance(haversineKm(params.lat, params.lng, lat, lng));
      const opening = place.currentOpeningHours?.weekdayDescriptions?.join('; ') || '';
      return {
        id: `google:${place.id || `${lat},${lng}`}`,
        name: place.displayName.text,
        kind,
        kindLabel: TYPE_LABELS[kind] || 'Clinic',
        distanceKm,
        address: place.formattedAddress || 'Address not listed',
        phone: place.nationalPhoneNumber || place.internationalPhoneNumber || '',
        website: place.websiteUri || '',
        openingHours: opening.slice(0, 500),
        openNow: typeof place.currentOpeningHours?.openNow === 'boolean' ? place.currentOpeningHours.openNow : null,
        rating: typeof place.rating === 'number' ? place.rating : null,
        ratingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
        lat,
        lng,
        mapsUrl:
          place.googleMapsUri ||
          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.displayName.text} ${lat},${lng}`)}`,
        directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
        source: 'google',
      };
    });

  return dedupeAndSort(places);
}

function buildOverpassQuery({ lat, lng, radius, type }) {
  const blocks = [];
  const add = (selector) => blocks.push(`${selector}(around:${radius},${lat},${lng});`);
  if (type === 'all' || type === 'hospital') add('nwr["amenity"="hospital"]');
  if (type === 'all' || type === 'pharmacy') add('nwr["amenity"="pharmacy"]');
  if (type === 'all' || type === 'clinic') {
    add('nwr["amenity"="clinic"]');
    add('nwr["healthcare"="clinic"]');
  }
  if (type === 'all' || type === 'doctor') add('nwr["healthcare"="doctor"]');
  return `[out:json][timeout:20];(${blocks.join('')});out center tags 80;`;
}

function kindFromOsm(tags = {}) {
  if (tags.amenity === 'pharmacy') return 'pharmacy';
  if (tags.amenity === 'hospital' || tags.healthcare === 'hospital') return 'hospital';
  if (tags.amenity === 'clinic' || tags.healthcare === 'clinic') return 'clinic';
  if (tags.healthcare === 'doctor') return 'doctor';
  if (tags.healthcare === 'dentist') return 'dentist';
  return 'clinic';
}

function osmAddress(tags = {}) {
  if (tags['addr:full']) return tags['addr:full'];
  const parts = [
    [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' '),
    tags['addr:suburb'],
    tags['addr:city'],
    tags['addr:state'],
    tags['addr:postcode'],
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Address not listed on OpenStreetMap';
}

async function fetchOverpass(params) {
  const query = buildOverpassQuery(params);
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'MediMe/1.0 (nearby care search)',
    },
    body: `data=${encodeURIComponent(query)}`,
    signal: AbortSignal.timeout(22000),
  });
  if (!response.ok) {
    const error = new Error(`OpenStreetMap returned HTTP ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  const data = await response.json();
  const places = (data.elements || [])
    .map((element) => {
      const tags = element.tags || {};
      const lat = element.lat ?? element.center?.lat;
      const lng = element.lon ?? element.center?.lon;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const kind = kindFromOsm(tags);
      const name = tags.name || tags['name:en'] || `Unnamed ${TYPE_LABELS[kind] || 'clinic'}`;
      const address = osmAddress(tags);
      const distanceKm = roundDistance(haversineKm(params.lat, params.lng, lat, lng));
      return {
        id: `osm:${element.type}:${element.id}`,
        name,
        kind,
        kindLabel: TYPE_LABELS[kind] || 'Clinic',
        distanceKm,
        address,
        phone: tags.phone || tags['contact:phone'] || tags.telephone || '',
        website: tags.website || tags['contact:website'] || '',
        openingHours: String(tags.opening_hours || '').slice(0, 500),
        openNow: null,
        rating: null,
        ratingCount: null,
        lat,
        lng,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${address}`)}`,
        directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
        source: 'openstreetmap',
      };
    })
    .filter(Boolean);

  return dedupeAndSort(places);
}

function mapError(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'timed out';
  if (error?.status) return `HTTP ${error.status}`;
  return 'unavailable';
}

/**
 * Find nearby hospitals, clinics, doctors and pharmacies. Google Places is
 * used when a key is configured; otherwise (or if it fails) OpenStreetMap's
 * Overpass API is used. If both are unreachable, the response still carries
 * Google Maps search links so the UI remains useful.
 */
export async function getNearbyCare(input) {
  const params = normalizeParams(input);
  const searchLinks = buildSearchLinks(params.lat, params.lng, params.specialty);
  let googleFailure = '';

  if (env.googleMapsApiKey) {
    try {
      const places = await fetchGooglePlaces(params);
      return {
        places,
        source: 'google',
        notice: 'Live results from Google Places. Listings can change; call ahead. In an emergency, go to the nearest hospital or call 108.',
        searchLinks,
        specialty: params.specialty,
        radiusMeters: params.radius,
      };
    } catch (error) {
      googleFailure = mapError(error);
    }
  }

  try {
    const places = await fetchOverpass(params);
    return {
      places,
      source: 'openstreetmap',
      notice: `Live results from OpenStreetMap${googleFailure ? ` (Google Places was ${googleFailure})` : ''}. Listings may be incomplete; call ahead. In an emergency, go to the nearest hospital or call 108.`,
      searchLinks,
      specialty: params.specialty,
      radiusMeters: params.radius,
    };
  } catch (error) {
    const osmFailure = mapError(error);
    return {
      places: [],
      source: 'links',
      notice: `Live nearby search is unavailable right now (OpenStreetMap ${osmFailure}${googleFailure ? `, Google Places ${googleFailure}` : ''}). Use the Google Maps searches below, or call 108 in an emergency.`,
      searchLinks,
      specialty: params.specialty,
      radiusMeters: params.radius,
    };
  }
}
