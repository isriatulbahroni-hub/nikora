// Nusantara: hotel NIKORA di peta Jakarta. Menghubungkan jaringan jalan peta hotel (hotel-navmap.js: Lingkar, empat lengan ke gerbang, halaman drop-off)
// ke dunia Nusantara: bingkai hotel (meter lokal) dipasang di satu titik lat/lon dengan arah putar, lalu digabung dengan jalan OSM lewat jalan penghubung.
// Murni hitungan (tanpa THREE); gambar ada di nusantara-hotel-roads.js, hitungan rute di nusantara-hotel-route.js.
import { DESTINATIONS, EDGES, NODES } from './hotel-navmap.js';
import { HUB } from './highway.js';
import { buildNetwork, deadEnds, hotelToWorld, makeFrame } from './nusantara-hotel-route.js';

// STATUS KOORDINAT: verified=false = titik awal sementara, BELUM dicek terhadap air dan bangunan OSM (butuh data peta Ancol).
// Geser lewat alamat: ?hotel=lat,lon,arahDerajat (contoh ?area=pesisir&hotel=-6.1224,106.8414,0). Setelah cocok, ubah satu baris di sini.
export const HOTEL_ANCHOR = Object.freeze({
  lat: -6.1224326,
  lon: 106.8414099,
  yawDeg: 0,
  verified: false,
  source: 'titik Pantai Laguna, Ancol (START_AREA mode pesisir di nusantara-main.js); belum dicek terhadap air dan bangunan OSM',
});

// Jalan OSM yang dipakai sebagai tempat menyambung, dan jalan penghubung dari ujung lengan hotel ke sana.
// nodes: { id: { x, z } } dalam koordinat DUNIA Nusantara (hasil latLonToWorld); links: [[simpulHotel, simpulOsm, nama]], simpulHotel = g_villa | g_hall | g_royal | g_masjid.
// MASIH KOSONG: graf jalan OSM belum diambil (butuh skrip Overpass lewat GitHub Actions seperti data tempat nyata). Selama kosong, keempat gerbang
// dilaporkan sebagai jalan buntu (lihat deadEnds di createHotelNetwork), jadi tidak ada jalan terpotong yang tidak diketahui.
export const OSM_ROADS = Object.freeze({ nodes: Object.freeze({}), links: Object.freeze([]) });

/** Jangkar dari alamat (?hotel=lat,lon,arahDerajat); nilai di luar Indonesia atau bukan angka diabaikan dan memakai `fallback`. */
export function parseHotelParam(search = '', fallback = HOTEL_ANCHOR) {
  const raw = new URLSearchParams(search).get('hotel');
  if (!raw) return fallback;
  const [lat, lon, yaw = 0] = raw.split(',').map(Number);
  const ok = Number.isFinite(lat) && Number.isFinite(lon) && Number.isFinite(yaw) && lat >= -11.5 && lat <= 6.5 && lon >= 94.5 && lon <= 141.5;
  return ok ? Object.freeze({ lat, lon, yawDeg: yaw, verified: false, source: 'alamat ?hotel=' }) : fallback;
}

/**
 * Jaringan jalan hotel di dunia Nusantara. latLonToWorld = (lat, lon) => { x, z } (geo.latLonToWorld).
 * Mengembalikan { anchor, frame, center, network, gateNodes, deadEnds, nodeFor(idTujuan), toWorld(hx, hz) }.
 * deadEnds = gerbang yang belum punya jalan lanjutan (jalan terpotong); kosong bila semua gerbang sudah tersambung ke jalan OSM.
 */
export function createHotelNetwork(latLonToWorld, anchor = HOTEL_ANCHOR, osm = OSM_ROADS) {
  const center = latLonToWorld(anchor.lat, anchor.lon);
  const frame = makeFrame({ x: center.x, z: center.z, yaw: (anchor.yawDeg * Math.PI) / 180, cx: HUB.x, cz: HUB.z });
  const nodes = {};
  for (const [id, p] of Object.entries(NODES)) nodes[id] = hotelToWorld(frame, p.x, p.z);
  const network = buildNetwork({ nodes, edges: EDGES, osmNodes: osm.nodes, links: osm.links });
  const gateNodes = DESTINATIONS.filter((d) => d.gate).map((d) => d.node);
  return {
    anchor,
    frame,
    center,
    network,
    gateNodes,
    deadEnds: deadEnds(network, gateNodes),
    nodeFor: (id) => DESTINATIONS.find((d) => d.id === id)?.node ?? null,
    toWorld: (hx, hz) => hotelToWorld(frame, hx, hz),
  };
}
