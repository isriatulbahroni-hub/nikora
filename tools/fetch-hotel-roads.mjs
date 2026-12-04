// Ambil graf jalan OSM di sekitar hotel NIKORA lewat Overpass API, lalu simpan sebagai data statis untuk dunia Nusantara.
// Dijalankan manual dari akar repo (butuh internet, Node 22): node tools/fetch-hotel-roads.mjs  -> menulis game/public/data/hotel-roads.json
// Setelah itu commit berkas JSON-nya. Dipakai game/src/nusantara-hotel.js untuk menyambungkan keempat gerbang hotel ke jalan OSM terdekat.
// Tidak ada data karangan: bila hasil Overpass terlalu sedikit atau terpecah, skrip GAGAL dan tidak menulis berkas apa pun.
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { HOTEL_ANCHOR } from '../game/src/nusantara-hotel.js';
import { buildGraph, buildRoadQuery, validateGraph } from '../game/src/nusantara-hotel-roads-data.js';
import { ENDPOINTS } from './fetch-jakarta-pois.mjs';

// Radius dari jangkar hotel. Gerbang terjauh ~520 m dari pusat hotel; 2 km memberi ruang bila jangkar digeser sedikit lewat ?hotel=.
export const RADIUS = 2000;
export const MINIMUM = { nodes: 200, edges: 200 };
const UA = 'nikora-hotel-roads/1.0 (+https://github.com/isriatulbahroni-hub/nikora)';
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

async function main() {
  const { lat, lon } = HOTEL_ANCHOR;
  console.log(`Mengambil jalan OSM dalam radius ${RADIUS} m dari ${lat}, ${lon}…`);
  const data = await overpass(buildRoadQuery(lat, lon, RADIUS));
  const graph = validateGraph(buildGraph(data.elements));
  console.log(`Graf: ${graph.nodes.length} simpul, ${graph.edges.length} ruas, ${graph.names.length - 1} nama jalan`);
  if (graph.nodes.length < MINIMUM.nodes || graph.edges.length < MINIMUM.edges) {
    throw new Error(`Data jalan terlalu sedikit, tidak ditulis: ${graph.nodes.length} simpul, ${graph.edges.length} ruas`);
  }
  const meta = {
    source: 'OpenStreetMap via Overpass API',
    attribution: '© OpenStreetMap contributors (ODbL, https://www.openstreetmap.org/copyright)',
    osmBase: data.osm3s?.timestamp_osm_base || null,
    fetchedAt: new Date().toISOString(),
    center: { lat, lon },
    radius: RADIUS,
    nodes: graph.nodes.length,
    edges: graph.edges.length,
  };
  const outDir = new URL('../game/public/data/', import.meta.url);
  await mkdir(outDir, { recursive: true });
  await writeFile(new URL('hotel-roads.json', outDir), `${JSON.stringify({ meta, graph })}\n`);
  console.log('Ditulis game/public/data/hotel-roads.json');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
