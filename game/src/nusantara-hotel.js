// Nusantara: hotel NIKORA di peta Jakarta. Menghubungkan jaringan jalan peta hotel (hotel-navmap.js: Lingkar, empat lengan ke gerbang, halaman drop-off)
// ke dunia Nusantara: bingkai hotel (meter lokal) dipasang di satu titik lat/lon dengan arah putar, lalu digabung dengan jalan OSM lewat jalan penghubung.
// Murni hitungan (tanpa THREE); gambar ada di nusantara-hotel-roads.js, hitungan rute di nusantara-hotel-route.js, graf jalan OSM di nusantara-hotel-roads-data.js.
import { DESTINATIONS, EDGES, NODES } from './hotel-navmap.js';
import { HUB } from './highway.js';
import { buildNetwork, deadEnds, hotelToWorld, makeFrame } from './nusantara-hotel-route.js';
import { graphToWorld, linkGates, validateGraph } from './nusantara-hotel-roads-data.js';

// STATUS KOORDINAT: verified=false = titik awal sementara, BELUM dicek terhadap air dan bangunan OSM (butuh data peta Ancol).
// Geser lewat alamat: ?hotel=lat,lon,arahDerajat (contoh ?area=pesisir&hotel=-6.1224,106.8414,0). Setelah cocok, ubah satu baris di sini.
// Data graf jalan OSM (tools/fetch-hotel-roads.mjs) diambil di sekitar titik ini, jadi bila titik diubah jauh, jalankan ulang skrip itu.
export const HOTEL_ANCHOR = Object.freeze({
  lat: -6.1224326,
  lon: 106.8414099,
  yawDeg: 0,
  verified: false,
  source: 'titik Pantai Laguna, Ancol (START_AREA mode pesisir di nusantara-main.js); belum dicek terhadap air dan bangunan OSM',
});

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
 * osm (opsional):
 *   - { graph }: graf jalan OSM hasil tools/fetch-hotel-roads.mjs (lat/lon). Tiap gerbang disambung ke titik jalan terdekat (ruas dibelah bila perlu).
 *   - { nodes, edges?, links? }: simpul/ruas OSM yang sudah dalam koordinat dunia (dipakai tes).
 * Mengembalikan { anchor, frame, center, network, gateNodes, deadEnds, connectors, nodeFor(idTujuan), toWorld(hx, hz) }.
 * deadEnds = gerbang yang belum punya jalan lanjutan (jalan terpotong); kosong bila semua gerbang sudah tersambung ke jalan OSM.
 * connectors = [{ a, b }] garis jalan penghubung gerbang -> jalan OSM (untuk digambar).
 */
export function createHotelNetwork(latLonToWorld, anchor = HOTEL_ANCHOR, osm = null) {
  const center = latLonToWorld(anchor.lat, anchor.lon);
  const frame = makeFrame({ x: center.x, z: center.z, yaw: (anchor.yawDeg * Math.PI) / 180, cx: HUB.x, cz: HUB.z });
  const nodes = {};
  for (const [id, p] of Object.entries(NODES)) nodes[id] = hotelToWorld(frame, p.x, p.z);
  const gateNodes = DESTINATIONS.filter((d) => d.gate).map((d) => d.node);

  let osmNodes = {};
  let osmEdges = [];
  let links = [];
  if (osm?.graph) {
    const world = graphToWorld(validateGraph(osm.graph), latLonToWorld);
    const gates = Object.fromEntries(gateNodes.map((id) => [id, nodes[id]]));
    const linked = linkGates(gates, world, osm.options);
    osmNodes = linked.nodes;
    osmEdges = linked.edges;
    links = linked.links;
  } else if (osm) {
    osmNodes = osm.nodes ?? {};
    osmEdges = osm.edges ?? [];
    links = osm.links ?? [];
  }

  const network = buildNetwork({ nodes, edges: EDGES, osmNodes, osmEdges, links });
  return {
    anchor,
    frame,
    center,
    network,
    gateNodes,
    deadEnds: deadEnds(network, gateNodes),
    connectors: links.map(([a, b]) => ({ a: network.nodes[a], b: network.nodes[b] })),
    nodeFor: (id) => DESTINATIONS.find((d) => d.id === id)?.node ?? null,
    toWorld: (hx, hz) => hotelToWorld(frame, hx, hz),
  };
}
