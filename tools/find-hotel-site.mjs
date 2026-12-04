// Cari letak hotel NIKORA di sekitar jangkar yang tidak menimpa bangunan, air, dan laut OSM.
// Dijalankan manual dari akar repo (butuh internet, Node 22): node tools/find-hotel-site.mjs
// Mengambil bangunan, air, dan garis pantai dari Overpass, menilai ribuan kemungkinan letak dan arah putar, lalu mencetak 5 terbaik
// beserta alamat ?hotel=lat,lon,arah untuk dicoba di game. Laporan juga disimpan ke game/public/data/hotel-site-report.json.
// Tidak mengubah jangkar hotel: keputusan memakai letak baru ada di tangan pemilik repo.
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { HIGHWAY_SEGMENTS, HUB } from '../game/src/highway.js';
import { HOTEL_ANCHOR } from '../game/src/nusantara-hotel.js';
import { buildSiteQuery, evaluateSite, makeProjection, parseSiteData, searchSite } from '../game/src/nusantara-hotel-site.js';
import { ENDPOINTS } from './fetch-jakarta-pois.mjs';

// Data diambil sejauh DATA_RADIUS dari jangkar; pencarian hanya sejauh SEARCH_RADIUS supaya seluruh hotel (≈ 600 m dari titik acuan) tetap di dalam data,
// dan tetap di dalam radius graf jalan OSM (2000 m, tools/fetch-hotel-roads.mjs).
export const DATA_RADIUS = 3000;
export const SEARCH_RADIUS = 1200;
export const MIN_BUILDINGS = 20; // Ancol padat bangunan; di bawah ini berarti data tidak lengkap
const UA = 'nikora-hotel-site/1.0 (+https://github.com/isriatulbahroni-hub/nikora)';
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
          signal: AbortSignal.timeout(200000),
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

const fmt = (c, proj) => {
  const { lat, lon } = proj.toLatLon(c.x, c.z);
  return { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)), yawDeg: c.yawDeg };
};

async function main() {
  const { lat, lon, yawDeg } = HOTEL_ANCHOR;
  const proj = makeProjection(lat, lon);
  console.log(`Mengambil bangunan, air, dan garis pantai dalam radius ${DATA_RADIUS} m dari ${lat}, ${lon}…`);
  const data = await overpass(buildSiteQuery(lat, lon, DATA_RADIUS));
  const parsed = parseSiteData(data.elements, proj);
  console.log(`Data: ${parsed.buildings.length} bangunan, ${parsed.water.length} poligon air, ${parsed.coast.length} ruas garis pantai`);
  if (parsed.buildings.length < MIN_BUILDINGS) throw new Error(`Data bangunan terlalu sedikit (${parsed.buildings.length} < ${MIN_BUILDINGS}), tidak dinilai`);

  const rects = HIGHWAY_SEGMENTS.map((s) => s.rect);
  const now = evaluateSite(rects, HUB, parsed, 0, 0, yawDeg);
  console.log(`\nLetak sekarang (${lat}, ${lon}, arah ${yawDeg}°): ${now.buildingHits} bangunan tertimpa, ${now.waterSamples} sampel di air, ${now.seaSamples} sampel di laut`);

  console.log(`\nMencari letak terbaik dalam radius ${SEARCH_RADIUS} m…`);
  const best = searchSite(rects, HUB, parsed, { center: { x: 0, z: 0 }, radius: SEARCH_RADIUS, top: 5 });
  const candidates = best.map((c) => ({ ...fmt(c, proj), distFromAnchorM: c.dist, buildingHits: c.buildingHits, waterSamples: c.waterSamples, seaSamples: c.seaSamples }));
  candidates.forEach((c, i) => {
    console.log(`${i + 1}. ?hotel=${c.lat},${c.lon},${c.yawDeg}  (${c.distFromAnchorM} m dari jangkar; ${c.buildingHits} bangunan, ${c.waterSamples} air, ${c.seaSamples} laut)`);
  });
  if (best[0].collisions > 0) console.warn('\nPERINGATAN: letak terbaik pun masih menabrak. Perbesar SEARCH_RADIUS atau pindahkan jangkar ke area yang lebih lapang.');

  const report = {
    meta: {
      source: 'OpenStreetMap via Overpass API',
      attribution: '© OpenStreetMap contributors (ODbL, https://www.openstreetmap.org/copyright)',
      osmBase: data.osm3s?.timestamp_osm_base || null,
      fetchedAt: new Date().toISOString(),
      anchor: { lat, lon, yawDeg },
      dataRadius: DATA_RADIUS,
      searchRadius: SEARCH_RADIUS,
      counts: { buildings: parsed.buildings.length, water: parsed.water.length, coastSegments: parsed.coast.length },
      limits: 'pohon, jalan lain, dan tinggi tanah tidak diperiksa; pulau di dalam danau diabaikan; laut dinilai dari arah garis pantai',
    },
    current: { buildingHits: now.buildingHits, waterSamples: now.waterSamples, seaSamples: now.seaSamples },
    candidates,
  };
  const outDir = new URL('../game/public/data/', import.meta.url);
  await mkdir(outDir, { recursive: true });
  await writeFile(new URL('hotel-site-report.json', outDir), `${JSON.stringify(report, null, 1)}\n`);
  console.log('\nDitulis game/public/data/hotel-site-report.json');
  console.log('Coba di game: tambahkan ?area=pesisir&hotel=... pada alamat. Bila letak baru > 500 m dari jangkar, jalankan ulang tools/fetch-hotel-roads.mjs setelah mengubah HOTEL_ANCHOR.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
