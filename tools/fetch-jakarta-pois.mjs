// Ambil tempat NYATA di Jakarta (Alfamart, Indomaret, SPBU, halte, lampu lalu lintas, dll) dari OpenStreetMap
// lewat Overpass API, lalu simpan sebagai data statis untuk dunia Nusantara. Dijalankan oleh GitHub Actions
// (.github/workflows/jakarta-data.yml); bisa juga manual: node tools/fetch-jakarta-pois.mjs
// Tidak ada data karangan: bila hasil Overpass terlalu sedikit, skrip GAGAL dan tidak menulis berkas apa pun.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LANDMARKS } from '../game/src/nusantara-landmarks-data.js';

// Area data: Jakarta pusat dan sekitarnya (cukup lebar untuk jarak render dunia Nusantara).
export const BBOX = { south: -6.24, west: 106.785, north: -6.14, east: 106.865 };
export const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const UA = 'nikora-jakarta-poi/1.0 (+https://github.com/isriatulbahroni-hub/nikora)';
// Batas minimum agar data dianggap nyata dan lengkap.
export const MINIMUM = { alfamart: 5, indomaret: 5, spbu: 5, halte: 10, lampu: 5 };

export function buildQuery(b = BBOX) {
  const bb = `(${b.south},${b.west},${b.north},${b.east})`;
  return `[out:json][timeout:120];
(
  nwr["shop"~"^(convenience|supermarket|mall)$"]${bb};
  nwr["amenity"~"^(fuel|pharmacy|bank|fast_food|hospital|marketplace)$"]${bb};
  node["amenity"="atm"]${bb};
  node["highway"="bus_stop"]${bb};
  node["highway"="traffic_signals"]${bb};
);
out center tags;`;
}

export function classify(tags = {}) {
  const text = `${tags.brand || ''} ${tags.name || ''} ${tags.operator || ''}`;
  if (tags.shop === 'convenience' || tags.shop === 'supermarket') {
    if (/alfa\s*midi/i.test(text)) return 'alfamidi';
    if (/alfa\s*mart|alfa\s*express/i.test(text)) return 'alfamart';
    if (/indo\s*maret|indomart/i.test(text)) return 'indomaret';
    return tags.shop === 'supermarket' ? 'supermarket' : 'minimarket';
  }
  if (tags.shop === 'mall') return 'mall';
  switch (tags.amenity) {
    case 'fuel': return 'spbu';
    case 'pharmacy': return 'apotek';
    case 'bank': return 'bank';
    case 'atm': return 'atm';
    case 'fast_food': return 'makan';
    case 'hospital': return 'rs';
    case 'marketplace': return 'pasar';
    default: break;
  }
  if (tags.highway === 'bus_stop') return 'halte';
  if (tags.highway === 'traffic_signals') return 'lampu';
  return null;
}

const r5 = (v) => Math.round(v * 1e5) / 1e5;

// Elemen Overpass -> daftar tempat. Duplikat (titik + gedung yang sama) dibuang: kategori + nama + sel ~11 m.
export function normalize(elements, bbox = BBOX) {
  const seen = new Set();
  const out = [];
  for (const el of elements) {
    const tags = el.tags || {};
    const c = classify(tags);
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!c || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (lat < bbox.south || lat > bbox.north || lon < bbox.west || lon > bbox.east) continue;
    const id = `${el.type[0]}${el.id}`;
    const name = (tags.name || '').trim();
    const key = c === 'lampu' ? id : `${c}|${name.toLowerCase()}|${Math.round(lat * 1e4)}|${Math.round(lon * 1e4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rec = { id, c, la: r5(lat), lo: r5(lon) };
    if (name) rec.n = name;
    if (tags.brand && tags.brand !== name) rec.b = tags.brand.trim();
    out.push(rec);
  }
  out.sort((a, b) => a.c.localeCompare(b.c) || a.la - b.la || a.lo - b.lo);
  return out;
}

export function countBy(pois) {
  const counts = {};
  for (const p of pois) counts[p.c] = (counts[p.c] || 0) + 1;
  return counts;
}

export function missingMinimum(counts, minimum = MINIMUM) {
  return Object.entries(minimum).filter(([c, n]) => (counts[c] || 0) < n).map(([c, n]) => `${c}: ${counts[c] || 0} (< ${n})`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(query) {
  let lastErr;
  for (let round = 0; round < 3; round++) {
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': UA, accept: 'application/json' },
          body: `data=${encodeURIComponent(query)}`,
          signal: AbortSignal.timeout(150000),
        });
        if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
        const json = await res.json();
        if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(`${url} -> ${json.remark}`);
        if (!Array.isArray(json.elements)) throw new Error(`${url} -> respons tanpa elements`);
        return json;
      } catch (e) {
        lastErr = e;
        console.warn('Overpass gagal:', e.message);
      }
    }
    await sleep(15000 * (round + 1));
  }
  throw lastErr;
}

// Pemeriksaan koordinat landmark: cocokkan tiap landmark dengan objek OSM bernama sama, laporkan selisih jarak.
const LANDMARK_OSM = {
  monas: { ql: '["name"~"^(Monumen Nasional|Monas)$",i]', test: (t) => /^(monumen nasional|monas)$/i.test(t.name || '') },
  'tugu-selamat-datang': { ql: '["name"~"Selamat Datang",i]', test: (t) => /selamat datang/i.test(t.name || '') },
  'istana-merdeka': {
    ql: '["name"~"Istana Merdeka",i]',
    test: (t) => /istana merdeka/i.test(t.name || '') && (t.office === 'government' || t.historic === 'castle'),
  },
  istiqlal: { ql: '["name"~"Istiqlal",i]', test: (t) => /istiqlal/i.test(t.name || '') && t.amenity === 'place_of_worship' },
  katedral: { ql: '["name"~"Katedral",i]', test: (t) => /katedral/i.test(t.name || '') && t.amenity === 'place_of_worship' },
  gambir: { ql: '["name"~"Gambir",i]', test: (t) => /gambir/i.test(t.name || '') && /^(station|halt)$/.test(t.railway || '') },
};

export function distanceM(a, b) {
  const R = 6371008.8;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function checkLandmarks(elements, landmarks = LANDMARKS) {
  return landmarks.map((lm) => {
    const rule = LANDMARK_OSM[lm.id];
    const cur = { lat: lm.lat, lon: lm.lon };
    const cands = elements
      .filter((el) => rule && rule.test(el.tags || {}) && Number.isFinite(el.lat ?? el.center?.lat))
      .map((el) => ({ el, d: distanceM(cur, { lat: el.lat ?? el.center.lat, lon: el.lon ?? el.center.lon }) }))
      .sort((a, b) => a.d - b.d);
    const best = cands[0];
    return {
      id: lm.id,
      name: lm.name,
      current: cur,
      currentVerified: !!lm.verified,
      candidates: cands.length,
      osm: best
        ? { id: `${best.el.type[0]}${best.el.id}`, name: best.el.tags.name, lat: r5(best.el.lat ?? best.el.center.lat), lon: r5(best.el.lon ?? best.el.center.lon) }
        : null,
      distanceM: best ? Math.round(best.d) : null,
    };
  });
}

async function main() {
  const outDir = new URL('../game/public/data/', import.meta.url);
  console.log('Mengambil data tempat Jakarta dari OpenStreetMap (Overpass)…');
  const data = await overpass(buildQuery());
  const pois = normalize(data.elements);
  const counts = countBy(pois);
  console.log('Jumlah per kategori:', counts);
  const missing = missingMinimum(counts);
  if (missing.length) throw new Error(`Data terlalu sedikit, tidak ditulis: ${missing.join(', ')}`);

  const meta = {
    source: 'OpenStreetMap via Overpass API',
    attribution: '© OpenStreetMap contributors (ODbL, https://www.openstreetmap.org/copyright)',
    osmBase: data.osm3s?.timestamp_osm_base || null,
    fetchedAt: new Date().toISOString(),
    bbox: BBOX,
    total: pois.length,
    counts,
  };
  await mkdir(outDir, { recursive: true });
  await writeFile(new URL('jakarta-pois.json', outDir), `${JSON.stringify({ meta, pois })}\n`);
  console.log(`Ditulis game/public/data/jakarta-pois.json (${pois.length} tempat)`);

  // Landmark: permintaan terpisah (nama), tidak menggagalkan data utama bila gagal.
  try {
    const lmQuery = `[out:json][timeout:60];\n(\n${Object.values(LANDMARK_OSM).map((r) => `  nwr${r.ql}(${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});`).join('\n')}\n);\nout center tags;`;
    await sleep(5000);
    const lm = await overpass(lmQuery);
    const report = { meta: { source: meta.source, osmBase: lm.osm3s?.timestamp_osm_base || null, fetchedAt: meta.fetchedAt }, landmarks: checkLandmarks(lm.elements) };
    await writeFile(new URL('jakarta-landmarks-check.json', outDir), `${JSON.stringify(report, null, 1)}\n`);
    console.log('Laporan landmark:', report.landmarks.map((l) => `${l.id}=${l.distanceM ?? 'tak ditemukan'}m`).join(', '));
  } catch (e) {
    console.warn('Pemeriksaan landmark dilewati:', e.message);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
