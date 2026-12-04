// Cari letak hotel NIKORA yang tidak menimpa bangunan, air, dan laut OSM.
// Dijalankan manual dari akar repo (butuh internet, Node 22):
//   node tools/find-hotel-site.mjs                                   -> menilai jangkar hotel sekarang
//   node tools/find-hotel-site.mjs --center=lat,lon,Nama [--center=...] [--radius=1200]   -> memindai beberapa area dan membandingkannya
// Mengambil bangunan, air, dan garis pantai dari Overpass, menilai ribuan kemungkinan letak dan arah putar, lalu mencetak yang terbaik
// beserta alamat ?hotel=lat,lon,arah untuk dicoba di game. Laporan disimpan ke game/public/data/hotel-site-report.json.
// Tidak mengubah jangkar hotel: keputusan memakai letak baru ada di tangan pemilik repo.
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { HIGHWAY_SEGMENTS, HUB } from '../game/src/highway.js';
import { HOTEL_ANCHOR } from '../game/src/nusantara-hotel.js';
import { buildSiteQuery, evaluateSite, makeProjection, parseSiteData, searchSite } from '../game/src/nusantara-hotel-site.js';
import { parseSiteArgs } from '../game/src/nusantara-hotel-site-args.js';
import { ENDPOINTS } from './fetch-jakarta-pois.mjs';

export const SEARCH_RADIUS = 1200;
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

const rects = HIGHWAY_SEGMENTS.map((s) => s.rect);
const dist2 = (a, b) => Math.hypot(a.lat - b.lat, a.lon - b.lon);

async function analyze(center, radius, dataRadius) {
  const proj = makeProjection(center.lat, center.lon);
  console.log(`\n=== ${center.name} (${center.lat}, ${center.lon}) ===`);
  console.log(`Mengambil bangunan, air, dan garis pantai dalam radius ${dataRadius} m…`);
  const data = await overpass(buildSiteQuery(center.lat, center.lon, dataRadius));
  if (!data.elements.length) throw new Error(`${center.name}: Overpass tidak mengembalikan data`);
  const parsed = parseSiteData(data.elements, proj);
  console.log(`Data: ${parsed.buildings.length} bangunan, ${parsed.water.length} poligon air, ${parsed.coast.length} ruas garis pantai`);
  if (parsed.buildings.length < 20) console.warn('Catatan: bangunan sedikit (<20): area sangat lapang atau data tidak lengkap.');

  let current = null;
  if (dist2(center, HOTEL_ANCHOR) < 1e-9) {
    current = evaluateSite(rects, HUB, parsed, 0, 0, HOTEL_ANCHOR.yawDeg);
    console.log(`Letak sekarang (arah ${HOTEL_ANCHOR.yawDeg}°): ${current.buildingHits} bangunan tertimpa, ${current.waterSamples} sampel di air, ${current.seaSamples} sampel di laut`);
  }
  console.log(`Mencari letak terbaik dalam radius ${radius} m…`);
  const best = searchSite(rects, HUB, parsed, { center: { x: 0, z: 0 }, radius, top: 5 });
  const candidates = best.map((c) => {
    const { lat, lon } = proj.toLatLon(c.x, c.z);
    return { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)), yawDeg: c.yawDeg, distFromCenterM: c.dist, buildingHits: c.buildingHits, waterSamples: c.waterSamples, seaSamples: c.seaSamples, collisions: c.collisions };
  });
  candidates.slice(0, 3).forEach((c, i) => {
    console.log(`${i + 1}. ?hotel=${c.lat},${c.lon},${c.yawDeg}  (${c.distFromCenterM} m dari pusat area; ${c.buildingHits} bangunan, ${c.waterSamples} air, ${c.seaSamples} laut)`);
  });
  return {
    name: center.name,
    center: { lat: center.lat, lon: center.lon },
    osmBase: data.osm3s?.timestamp_osm_base || null,
    counts: { buildings: parsed.buildings.length, water: parsed.water.length, coastSegments: parsed.coast.length },
    current: current && { buildingHits: current.buildingHits, waterSamples: current.waterSamples, seaSamples: current.seaSamples },
    candidates,
  };
}

async function main() {
  const { centers, radius, dataRadius } = parseSiteArgs(process.argv.slice(2), HOTEL_ANCHOR, { searchRadius: SEARCH_RADIUS });
  const areas = [];
  for (const [i, center] of centers.entries()) {
    if (i > 0) await sleep(5000); // sopan terhadap server Overpass
    areas.push(await analyze(center, radius, dataRadius));
  }

  const ranked = [...areas].sort((a, b) => a.candidates[0].collisions - b.candidates[0].collisions);
  console.log('\n=== Ringkasan (tabrakan terbaik tiap area; makin kecil makin baik) ===');
  ranked.forEach((a) => {
    const c = a.candidates[0];
    console.log(`${a.name}: tabrakan ${c.collisions} (${c.buildingHits} bangunan, ${c.waterSamples} air, ${c.seaSamples} laut) -> ?hotel=${c.lat},${c.lon},${c.yawDeg}`);
  });
  if (ranked[0].candidates[0].collisions > 0) console.warn('\nPERINGATAN: letak terbaik pun masih menabrak. Coba area yang lebih lapang atau perbesar --radius.');

  const report = {
    meta: {
      source: 'OpenStreetMap via Overpass API',
      attribution: '© OpenStreetMap contributors (ODbL, https://www.openstreetmap.org/copyright)',
      fetchedAt: new Date().toISOString(),
      anchor: { lat: HOTEL_ANCHOR.lat, lon: HOTEL_ANCHOR.lon, yawDeg: HOTEL_ANCHOR.yawDeg },
      searchRadius: radius,
      dataRadius,
      limits: 'pohon, jalan lain, dan tinggi tanah tidak diperiksa; pulau di dalam danau diabaikan; laut dinilai dari arah garis pantai',
    },
    areas: ranked,
  };
  const outDir = new URL('../game/public/data/', import.meta.url);
  await mkdir(outDir, { recursive: true });
  await writeFile(new URL('hotel-site-report.json', outDir), `${JSON.stringify(report, null, 1)}\n`);
  console.log('\nDitulis game/public/data/hotel-site-report.json');
  console.log('Coba di game: tambahkan ?area=pesisir&hotel=... pada alamat. Bila letak baru > 500 m dari jangkar, ubah HOTEL_ANCHOR lalu jalankan ulang tools/fetch-hotel-roads.mjs.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
