import { sql } from './db';

export interface RealPoiItem {
  name: string;
  category: 'Kesehatan' | 'Pendidikan' | 'Perbelanjaan' | 'Transportasi' | 'Ibadah' | 'Ruang Terbuka';
  distanceKm: number;
  driveMinutes: number;
}

const poiCache = new Map<string, { ts: number; items: RealPoiItem[] }>();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const DB_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
let poiCacheTableReady = false;

async function ensurePoiCacheTable(): Promise<void> {
  if (poiCacheTableReady) return;
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS sales_os.poi_cache (
        cache_key TEXT PRIMARY KEY,
        items_json JSONB NOT NULL,
        provider TEXT NOT NULL DEFAULT 'photon',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    poiCacheTableReady = true;
  } catch {
    // Abaikan bila DB sementara tidak siap
  }
}

async function readDbPoiCache(cacheKey: string): Promise<RealPoiItem[] | null> {
  try {
    await ensurePoiCacheTable();
    const rows = await sql`
      SELECT items_json, updated_at
      FROM sales_os.poi_cache
      WHERE cache_key = ${cacheKey}
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) return null;
    const ageMs = Date.now() - new Date(row.updated_at).getTime();
    if (ageMs > DB_CACHE_TTL_MS) return null;
    const items = Array.isArray(row.items_json) ? (row.items_json as RealPoiItem[]) : [];
    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

async function writeDbPoiCache(cacheKey: string, items: RealPoiItem[], provider: string): Promise<void> {
  if (items.length === 0) return;
  try {
    await ensurePoiCacheTable();
    await sql`
      INSERT INTO sales_os.poi_cache (cache_key, items_json, provider, updated_at)
      VALUES (${cacheKey}, ${JSON.stringify(items)}::jsonb, ${provider}, NOW())
      ON CONFLICT (cache_key) DO UPDATE SET
        items_json = EXCLUDED.items_json,
        provider = EXCLUDED.provider,
        updated_at = NOW()
    `;
  } catch {
    // Non-blocking cache write
  }
}

function classifyGoogleTypes(types: string[]): RealPoiItem['category'] | null {
  const s = new Set(types);
  if (s.has('hospital') || s.has('doctor') || s.has('medical_clinic') || s.has('pharmacy')) return 'Kesehatan';
  if (s.has('school') || s.has('university') || s.has('primary_school') || s.has('secondary_school')) {
    return 'Pendidikan';
  }
  if (s.has('shopping_mall') || s.has('supermarket') || s.has('market') || s.has('department_store')) {
    return 'Perbelanjaan';
  }
  if (s.has('train_station') || s.has('bus_station') || s.has('transit_station') || s.has('airport')) {
    return 'Transportasi';
  }
  if (s.has('mosque') || s.has('church') || s.has('hindu_temple') || s.has('place_of_worship')) return 'Ibadah';
  if (s.has('park') || s.has('tourist_attraction')) return 'Ruang Terbuka';
  return null;
}

async function fetchNearbyPoisFromGoogle(
  lat: number,
  lng: number,
  radiusMeters: number,
  apiKey: string
): Promise<RealPoiItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        // FieldMask strictly tier Pro agar masuk kuota gratis 5.000 req/bulan
        'X-Goog-FieldMask': 'places.displayName,places.types,places.location',
      },
      body: JSON.stringify({
        includedTypes: [
          'hospital',
          'school',
          'university',
          'shopping_mall',
          'supermarket',
          'market',
          'train_station',
          'bus_station',
          'mosque',
          'park',
        ],
        maxResultCount: 20,
        languageCode: 'id',
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: Math.min(Math.max(radiusMeters, 500), 10000),
          },
        },
      }),
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json().catch(() => null)) as { places?: any[] } | null;
    const seen = new Set<string>();
    const items: RealPoiItem[] = [];
    for (const p of data?.places || []) {
      const name = String(p?.displayName?.text || '').trim();
      const pLat = Number(p?.location?.latitude);
      const pLng = Number(p?.location?.longitude);
      if (!name || !Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;
      const category = classifyGoogleTypes(Array.isArray(p?.types) ? p.types : []);
      if (!category) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const distanceKm = haversineDistanceKm(lat, lng, pLat, pLng);
      items.push({
        name,
        category,
        distanceKm,
        driveMinutes: estimateDriveMinutes(distanceKm),
      });
    }
    items.sort((a, b) => a.distanceKm - b.distanceKm);
    return items.slice(0, 20);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function classifyGeoapifyCategories(categories: string[]): RealPoiItem['category'] | null {
  const joined = categories.join(',');
  if (joined.includes('healthcare')) return 'Kesehatan';
  if (joined.includes('education')) return 'Pendidikan';
  if (joined.includes('commercial')) return 'Perbelanjaan';
  if (joined.includes('public_transport') || joined.includes('airport')) return 'Transportasi';
  if (joined.includes('religion')) return 'Ibadah';
  if (joined.includes('leisure.park')) return 'Ruang Terbuka';
  return null;
}

async function fetchNearbyPoisFromGeoapify(
  lat: number,
  lng: number,
  radiusMeters: number,
  apiKey: string
): Promise<RealPoiItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const cats = [
      'healthcare.hospital',
      'healthcare.clinic_or_praxis',
      'education.school',
      'education.university',
      'commercial.supermarket',
      'commercial.shopping_mall',
      'commercial.marketplace',
      'public_transport.train',
      'public_transport.bus',
      'religion.place_of_worship',
      'leisure.park',
    ].join(',');
    const r = Math.min(Math.max(radiusMeters, 500), 10000);
    const url = `https://api.geoapify.com/v2/places?categories=${encodeURIComponent(cats)}&filter=circle:${lng},${lat},${r}&bias=proximity:${lng},${lat}&limit=20&apiKey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'DeveloperSalesOS/1.0' },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json().catch(() => null)) as { features?: any[] } | null;
    const seen = new Set<string>();
    const items: RealPoiItem[] = [];
    for (const f of data?.features || []) {
      const props = f?.properties || {};
      const name = String(props.name || '').trim();
      const coords = f?.geometry?.coordinates;
      const pLng = Number(props.lon ?? coords?.[0]);
      const pLat = Number(props.lat ?? coords?.[1]);
      if (!name || !Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;
      const category = classifyGeoapifyCategories(Array.isArray(props.categories) ? props.categories : []);
      if (!category) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const distanceKm = haversineDistanceKm(lat, lng, pLat, pLng);
      items.push({
        name,
        category,
        distanceKm,
        driveMinutes: estimateDriveMinutes(distanceKm),
      });
    }
    items.sort((a, b) => a.distanceKm - b.distanceKm);
    return items.slice(0, 20);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

export function estimateDriveMinutes(distanceKm: number): number {
  // Faktor jalan 1.35x dengan kecepatan rata-rata perkotaan 30 km/jam
  return Math.max(2, Math.round(((distanceKm * 1.35) / 30) * 60));
}

function classifyOsmTags(tags: Record<string, string>): RealPoiItem['category'] | null {
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic') return 'Kesehatan';
  if (tags.amenity === 'school' || tags.amenity === 'university' || tags.amenity === 'college') return 'Pendidikan';
  if (tags.shop === 'mall' || tags.shop === 'supermarket' || tags.amenity === 'marketplace') return 'Perbelanjaan';
  if (tags.railway === 'station' || tags.aeroway === 'aerodrome' || tags.highway === 'motorway_junction') {
    return 'Transportasi';
  }
  if (tags.amenity === 'place_of_worship') return 'Ibadah';
  if (tags.leisure === 'park') return 'Ruang Terbuka';
  return null;
}

export async function fetchNearbyPoisFromOsm(
  lat: number,
  lng: number,
  radiusMeters = 4500
): Promise<RealPoiItem[]> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)},${radiusMeters}`;
  const cached = poiCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.items;
  }
  const dbCached = await readDbPoiCache(cacheKey);
  if (dbCached) {
    poiCache.set(cacheKey, { ts: Date.now(), items: dbCached });
    return dbCached;
  }

  const googleKey = String(process.env.GOOGLE_MAPS_API_KEY || '').trim();
  if (googleKey) {
    const googleItems = await fetchNearbyPoisFromGoogle(lat, lng, radiusMeters, googleKey);
    if (googleItems.length >= 3) {
      poiCache.set(cacheKey, { ts: Date.now(), items: googleItems });
      await writeDbPoiCache(cacheKey, googleItems, 'google_places');
      return googleItems;
    }
  }

  const geoapifyKey = String(process.env.GEOAPIFY_API_KEY || '').trim();
  if (geoapifyKey) {
    const geoItems = await fetchNearbyPoisFromGeoapify(lat, lng, radiusMeters, geoapifyKey);
    if (geoItems.length >= 3) {
      poiCache.set(cacheKey, { ts: Date.now(), items: geoItems });
      await writeDbPoiCache(cacheKey, geoItems, 'geoapify');
      return geoItems;
    }
  }

  const query = `[out:json][timeout:12];
(
  nwr["amenity"~"hospital|clinic|school|university|college|marketplace|place_of_worship"]["name"](around:${radiusMeters},${lat},${lng});
  nwr["shop"~"mall|supermarket"]["name"](around:${radiusMeters},${lat},${lng});
  nwr["railway"="station"]["name"](around:${radiusMeters},${lat},${lng});
  nwr["aeroway"="aerodrome"]["name"](around:${Math.max(radiusMeters, 8000)},${lat},${lng});
  nwr["highway"="motorway_junction"]["name"](around:${Math.max(radiusMeters, 7000)},${lat},${lng});
  nwr["leisure"="park"]["name"](around:${Math.min(radiusMeters, 3000)},${lat},${lng});
);
out center 40;`;

  // Prioritaskan Komoot Photon API (cepat & tidak terkena blokir/timeout IP Overpass di VPS)
  const photonQueries: Array<{ q: string; cat: RealPoiItem['category'] }> = [
    { q: 'rumah sakit', cat: 'Kesehatan' },
    { q: 'klinik', cat: 'Kesehatan' },
    { q: 'puskesmas', cat: 'Kesehatan' },
    { q: 'sekolah', cat: 'Pendidikan' },
    { q: 'universitas', cat: 'Pendidikan' },
    { q: 'pasar', cat: 'Perbelanjaan' },
    { q: 'mall', cat: 'Perbelanjaan' },
    { q: 'supermarket', cat: 'Perbelanjaan' },
    { q: 'stasiun', cat: 'Transportasi' },
    { q: 'terminal', cat: 'Transportasi' },
    { q: 'masjid', cat: 'Ibadah' },
    { q: 'alun alun', cat: 'Ruang Terbuka' },
  ];
  const photonSeen = new Set<string>();
  const photonItems: RealPoiItem[] = [];
  const maxKm = Math.max(radiusMeters / 1000, 6);
  await Promise.all(
    photonQueries.map(async ({ q, cat }) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const url = `https://photon.komoot.io/api?q=${encodeURIComponent(q)}&lat=${lat}&lon=${lng}&limit=6`;
        const res = await fetch(url, {
          headers: { 'User-Agent': 'DeveloperSalesOS/1.0' },
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json().catch(() => null)) as { features?: any[] } | null;
        for (const f of data?.features || []) {
          const name = String(f?.properties?.name || '').trim();
          const coords = f?.geometry?.coordinates;
          if (!name || !Array.isArray(coords) || coords.length < 2) continue;
          const pLng = Number(coords[0]);
          const pLat = Number(coords[1]);
          if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;
          const distKm = haversineDistanceKm(lat, lng, pLat, pLng);
          if (distKm > maxKm) continue;
          const key = name.toLowerCase();
          if (photonSeen.has(key)) continue;
          photonSeen.add(key);
          photonItems.push({
            name,
            category: cat,
            distanceKm: distKm,
            driveMinutes: estimateDriveMinutes(distKm),
          });
        }
      } catch {
        // ignore
      } finally {
        clearTimeout(timer);
      }
    })
  );
  photonItems.sort((a, b) => a.distanceKm - b.distanceKm);
  const topPhoton = photonItems.slice(0, 20);
  if (topPhoton.length >= 6) {
    poiCache.set(cacheKey, { ts: Date.now(), items: topPhoton });
    await writeDbPoiCache(cacheKey, topPhoton, 'photon');
    return topPhoton;
  }

  // Fallback ke Overpass hanya jika hasil Photon kurang dari 6 POI (timeout singkat 4s per mirror)
  const OVERPASS_MIRRORS: Array<{ url: string; timeoutMs: number }> = [
    { url: 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', timeoutMs: 4000 },
    { url: 'https://overpass.kumi.systems/api/interpreter', timeoutMs: 4000 },
  ];

  let elements: any[] = [];
  for (const mirror of OVERPASS_MIRRORS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), mirror.timeoutMs);
    try {
      const res = await fetch(mirror.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'DeveloperSalesOS/1.0',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const json = (await res.json().catch(() => null)) as { elements?: any[]; remark?: string } | null;
      if (!json || !Array.isArray(json.elements) || json.elements.length === 0) continue;
      elements = json.elements;
      break;
    } catch {
      continue;
    } finally {
      clearTimeout(timer);
    }
  }

  if (elements.length === 0) {
    if (topPhoton.length > 0) {
      poiCache.set(cacheKey, { ts: Date.now(), items: topPhoton });
      await writeDbPoiCache(cacheKey, topPhoton, 'photon');
    }
    return topPhoton;
  }

  try {
    const seen = new Set<string>();
    const results: RealPoiItem[] = [];
    for (const el of elements) {
      const tags = el.tags || {};
      const name = String(tags.name || '').trim();
      if (!name || name.length < 3) continue;
      const category = classifyOsmTags(tags);
      if (!category) continue;

      const elLat = Number(el.lat ?? el.center?.lat);
      const elLng = Number(el.lon ?? el.center?.lon);
      if (!Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;

      const key = `${category}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const distanceKm = haversineDistanceKm(lat, lng, elLat, elLng);
      results.push({
        name,
        category,
        distanceKm,
        driveMinutes: estimateDriveMinutes(distanceKm),
      });
    }

    // Batasi per kategori agar seimbang (maks 4 per kategori, total maks 18 POI)
    results.sort((a, b) => a.distanceKm - b.distanceKm);
    const perCat: Record<string, number> = {};
    const balanced: RealPoiItem[] = [];
    for (const item of results) {
      const count = perCat[item.category] || 0;
      if (count >= 4) continue;
      perCat[item.category] = count + 1;
      balanced.push(item);
      if (balanced.length >= 18) break;
    }

    if (balanced.length > 0) {
      poiCache.set(cacheKey, { ts: Date.now(), items: balanced });
      await writeDbPoiCache(cacheKey, balanced, 'overpass');
    }
    return balanced;
  } catch {
    return [];
  }
}
