import { calculateDistance } from './geometry';

const USER_PHOTOS_STORAGE_KEY = 'travel-safely-place-photos';
const DEFAULT_CENTER = { lat: 13.7563, lng: 100.5018 };

export const TRAVEL_CATEGORIES = [
  { key: 'attractions', osmFilter: '["tourism"~"attraction|museum|viewpoint|theme_park|zoo|gallery|monument"]' },
  { key: 'food', osmFilter: '["amenity"~"restaurant|cafe"]' },
  { key: 'fuel', osmFilter: '["amenity"="fuel"]' },
  { key: 'hospital', osmFilter: '["amenity"~"hospital|clinic"]' },
  { key: 'shopping', osmFilter: '["shop"~"mall|department_store|supermarket"]' },
];

const stripHtml = (value) => {
  if (!value || typeof value !== 'string') return '';
  return value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
};

const getPlaceStorageKey = (place) => {
  if (!place || place.lat == null || place.lng == null) return null;
  return `${Number(place.lat).toFixed(4)},${Number(place.lng).toFixed(4)}`;
};

const readPhotoStore = () => {
  try {
    const raw = localStorage.getItem(USER_PHOTOS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const getUserPlacePhotos = (place) => {
  const key = getPlaceStorageKey(place);
  if (!key) return [];
  const store = readPhotoStore();
  return Array.isArray(store[key]) ? store[key] : [];
};

const compressImageFile = (file, maxDimension = 960, quality = 0.78) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Failed to load selected image'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

export const saveUserPlacePhoto = async (place, file, caption = '', uploader = 'Traveler') => {
  const key = getPlaceStorageKey(place);
  if (!key || !file) return null;

  const dataUrl = await compressImageFile(file);
  const store = readPhotoStore();
  const existing = Array.isArray(store[key]) ? store[key] : [];
  const newPhoto = {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    url: dataUrl,
    source: 'user',
    caption: caption.trim() || place.name || 'Traveler Photo',
    uploader: uploader.trim() || 'Traveler',
    createdAt: new Date().toISOString(),
  };

  store[key] = [newPhoto, ...existing].slice(0, 12);
  localStorage.setItem(USER_PHOTOS_STORAGE_KEY, JSON.stringify(store));
  return newPhoto;
};

export const deleteUserPlacePhoto = (place, photoId) => {
  const key = getPlaceStorageKey(place);
  if (!key || !photoId) return [];
  const store = readPhotoStore();
  const existing = Array.isArray(store[key]) ? store[key] : [];
  const next = existing.filter((p) => p.id !== photoId);
  store[key] = next;
  localStorage.setItem(USER_PHOTOS_STORAGE_KEY, JSON.stringify(store));
  return next;
};

const normalizeNominatimPlace = (item, userLocation, language) => {
  const lat = parseFloat(item.lat);
  const lng = parseFloat(item.lon);
  const namedetails = item.namedetails || {};
  const extratags = item.extratags || {};
  const primaryName =
    namedetails[`name:${language}`] ||
    namedetails.name ||
    item.name ||
    (item.display_name ? item.display_name.split(',')[0].trim() : `${lat.toFixed(4)}, ${lng.toFixed(4)}`);

  return {
    id: String(item.place_id),
    name: primaryName,
    displayName: item.display_name || primaryName,
    category: item.category || item.class || 'place',
    type: item.type || 'destination',
    lat,
    lng,
    wikipedia: extratags.wikipedia || null,
    wikidata: extratags.wikidata || null,
    osmImage: extratags.image || null,
    website: extratags.website || extratags['contact:website'] || null,
    openingHours: extratags.opening_hours || null,
    distanceMeters: userLocation ? calculateDistance(userLocation, { lat, lng }) : null,
  };
};

export const searchTravelPlaces = async (query, userLocation = null, language = 'en') => {
  const trimmed = query?.trim();
  if (!trimmed || trimmed.length < 2) return [];

  const langHeader = language === 'th' ? 'th,en;q=0.8' : 'en-US,en;q=0.8,th;q=0.5';
  const params = new URLSearchParams({
    format: 'jsonv2',
    q: trimmed,
    limit: '8',
    addressdetails: '1',
    extratags: '1',
    namedetails: '1',
  });

  if (userLocation?.lat && userLocation?.lng) {
    const delta = 0.6;
    params.set(
      'viewbox',
      `${userLocation.lng - delta},${userLocation.lat + delta},${userLocation.lng + delta},${userLocation.lat - delta}`
    );
  }

  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: { 'Accept-Language': langHeader },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return data.map((item) => normalizeNominatimPlace(item, userLocation, language));
  } catch (error) {
    console.error('Place search error:', error);
    return [];
  }
};

export const searchNearbyCategory = async (categoryKey, userLocation = null, language = 'en') => {
  const cat = TRAVEL_CATEGORIES.find((c) => c.key === categoryKey);
  if (!cat) return [];

  const center = userLocation?.lat && userLocation?.lng ? userLocation : DEFAULT_CENTER;
  const radius = 5000;
  const overpassQuery = `
    [out:json][timeout:12];
    (
      node${cat.osmFilter}(around:${radius},${center.lat},${center.lng});
      way${cat.osmFilter}(around:${radius},${center.lat},${center.lng});
    );
    out center 25;
  `;

  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(overpassQuery)}`,
    });

    if (!response.ok) throw new Error('Overpass request failed');
    const data = await response.json();
    const elements = data?.elements || [];

    const results = elements
      .map((el) => {
        const lat = el.lat ?? el.center?.lat;
        const lng = el.lon ?? el.center?.lon;
        const tags = el.tags || {};
        const name = tags[`name:${language}`] || tags.name || tags['name:en'] || tags['name:th'];
        if (!lat || !lng || !name) return null;

        const addressParts = [tags['addr:street'], tags['addr:subdistrict'], tags['addr:district'], tags['addr:city']].filter(Boolean);
        return {
          id: `osm-${el.type}-${el.id}`,
          name,
          displayName: addressParts.length > 0 ? `${name}, ${addressParts.join(', ')}` : name,
          category: categoryKey,
          type: tags.tourism || tags.amenity || tags.shop || categoryKey,
          lat,
          lng,
          wikipedia: tags.wikipedia || null,
          wikidata: tags.wikidata || null,
          osmImage: tags.image || null,
          website: tags.website || tags['contact:website'] || null,
          openingHours: tags.opening_hours || null,
          distanceMeters: calculateDistance(center, { lat, lng }),
        };
      })
      .filter(Boolean)
      .sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));

    // Deduplicate nearby entries with identical names
    const seen = new Set();
    return results.filter((item) => {
      const key = item.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 8);
  } catch (error) {
    console.warn('Overpass category search failed, falling back to Nominatim:', error);
    const fallbackTerms = {
      attractions: 'tourist attraction',
      food: 'restaurant cafe',
      fuel: 'gas station',
      hospital: 'hospital',
      shopping: 'shopping mall',
    };
    return searchTravelPlaces(fallbackTerms[categoryKey] || categoryKey, center, language);
  }
};

const fetchWikipediaSummary = async (wikiTag, fallbackLang = 'en') => {
  if (!wikiTag) return null;
  const hasPrefix = wikiTag.includes(':');
  const lang = hasPrefix ? wikiTag.split(':')[0] : fallbackLang;
  const title = hasPrefix ? wikiTag.split(':').slice(1).join(':') : wikiTag;

  try {
    const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
    if (!res.ok) return null;
    const data = await res.json();
    const imgUrl = data.originalimage?.source || data.thumbnail?.source || null;
    return {
      photo: imgUrl
        ? {
            id: `wiki-${lang}-${title}`,
            url: imgUrl,
            source: 'wikipedia',
            caption: data.title || title,
            uploader: 'Wikipedia',
          }
        : null,
      description: data.extract || null,
      wikiUrl: data.content_urls?.desktop?.page || null,
    };
  } catch {
    return null;
  }
};

const fetchWikipediaGeoPhotos = async (lat, lng, lang = 'en') => {
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'geosearch',
      ggscoord: `${lat}|${lng}`,
      ggsradius: '600',
      ggslimit: '4',
      prop: 'pageimages|extracts|coordinates',
      pithumbsize: '900',
      exintro: '1',
      explaintext: '1',
      exsentences: '3',
      format: 'json',
      origin: '*',
    });
    const res = await fetch(`https://${lang}.wikipedia.org/w/api.php?${params.toString()}`);
    if (!res.ok) return { photos: [], description: null };
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    const photos = [];
    let closestDesc = null;
    let closestDist = Infinity;

    for (const page of pages) {
      const coords = page.coordinates?.[0];
      const dist = coords ? calculateDistance({ lat, lng }, { lat: coords.lat, lng: coords.lon }) : Infinity;
      if (page.thumbnail?.source) {
        photos.push({
          id: `wikigeo-${lang}-${page.pageid}`,
          url: page.thumbnail.source,
          source: 'wikipedia',
          caption: page.title,
          uploader: 'Wikipedia',
        });
      }
      if (page.extract && dist < 250 && dist < closestDist) {
        closestDist = dist;
        closestDesc = page.extract;
      }
    }
    return { photos, description: closestDesc };
  } catch {
    return { photos: [], description: null };
  }
};

const fetchWikimediaCommonsPhotos = async (lat, lng) => {
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'geosearch',
      ggsnamespace: '6',
      ggscoord: `${lat}|${lng}`,
      ggsradius: '450',
      ggslimit: '8',
      prop: 'imageinfo',
      iiprop: 'url|mime|extmetadata',
      iiurlwidth: '900',
      format: 'json',
      origin: '*',
    });
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    const photos = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(info.mime)) continue;
      const imageUrl = info.thumburl || info.url;
      if (!imageUrl) continue;

      const meta = info.extmetadata || {};
      const titleClean = stripHtml(meta.ObjectName?.value) || page.title.replace(/^File:/, '').replace(/\.[^.]+$/, '');
      const artistClean = stripHtml(meta.Artist?.value) || 'Wikimedia Commons';

      photos.push({
        id: `commons-${page.pageid}`,
        url: imageUrl,
        source: 'commons',
        caption: titleClean,
        uploader: artistClean,
      });
    }
    return photos;
  } catch {
    return [];
  }
};

export const fetchPlaceMedia = async (place, language = 'en') => {
  if (!place) return { photos: [], description: null, wikiUrl: null };

  const userPhotos = getUserPlacePhotos(place);
  const directPhotos = [];
  if (place.osmImage && /^https?:\/\//i.test(place.osmImage)) {
    directPhotos.push({
      id: `osm-img-${place.id}`,
      url: place.osmImage,
      source: 'osm',
      caption: place.name,
      uploader: 'OpenStreetMap',
    });
  }

  const tasks = [
    place.wikipedia ? fetchWikipediaSummary(place.wikipedia, language) : Promise.resolve(null),
    fetchWikipediaGeoPhotos(place.lat, place.lng, language === 'th' ? 'th' : 'en'),
    language === 'th' ? fetchWikipediaGeoPhotos(place.lat, place.lng, 'en') : Promise.resolve({ photos: [], description: null }),
    fetchWikimediaCommonsPhotos(place.lat, place.lng),
  ];

  const [wikiSummaryRes, wikiGeoPrimaryRes, wikiGeoEnRes, commonsRes] = await Promise.allSettled(tasks);

  const wikiSummary = wikiSummaryRes.status === 'fulfilled' ? wikiSummaryRes.value : null;
  const wikiGeoPrimary = wikiGeoPrimaryRes.status === 'fulfilled' ? wikiGeoPrimaryRes.value : { photos: [], description: null };
  const wikiGeoEn = wikiGeoEnRes.status === 'fulfilled' ? wikiGeoEnRes.value : { photos: [], description: null };
  const commonsPhotos = commonsRes.status === 'fulfilled' ? commonsRes.value : [];

  const combined = [
    ...userPhotos,
    ...directPhotos,
    ...(wikiSummary?.photo ? [wikiSummary.photo] : []),
    ...wikiGeoPrimary.photos,
    ...wikiGeoEn.photos,
    ...commonsPhotos,
  ];

  // Deduplicate by URL
  const seenUrls = new Set();
  const photos = [];
  for (const photo of combined) {
    if (!photo?.url || seenUrls.has(photo.url)) continue;
    seenUrls.add(photo.url);
    photos.push(photo);
    if (photos.length >= 12) break;
  }

  return {
    photos,
    description: wikiSummary?.description || wikiGeoPrimary.description || wikiGeoEn.description || null,
    wikiUrl: wikiSummary?.wikiUrl || null,
  };
};

export const getGoogleMapsSearchUrl = (place) => {
  if (!place) return 'https://www.google.com/maps';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.lat},${place.lng}`)}`;
};

export const getGoogleMapsDirectionsUrl = (place) => {
  if (!place) return 'https://www.google.com/maps';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${place.lat},${place.lng}`)}`;
};
