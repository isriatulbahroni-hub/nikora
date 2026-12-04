// Nusantara: graf jalan OSM di sekitar hotel + penyambungan gerbang hotel ke jalan terdekat (murni hitungan, tanpa THREE; dites di nusantara-hotel-roads-data.test.js).
// Data graf dibuat oleh tools/fetch-hotel-roads.mjs (Overpass) ke game/public/data/hotel-roads.json.
// Bentuk graf: { nodes: [[lat, lon], ...], edges: [[i, j, indeksNama], ...], names: ['', 'Jalan ...', ...] }. Arah satu arah (oneway) diabaikan.

export const ROAD_REGEX = '^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$';
export const LINK_NAME = 'Jalan penghubung hotel';

const r6 = (v) => Math.round(v * 1e6) / 1e6;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Kueri Overpass: jalan raya berkendara dalam radius `radius` m dari (lat, lon), tanpa jalan privat, lorong parkir, dan jalan masuk rumah. */
export function buildRoadQuery(lat, lon, radius) {
  return `[out:json][timeout:120];
(
  way["highway"~"${ROAD_REGEX}"]["access"!~"^(private|no)$"]["service"!~"^(parking_aisle|driveway|drive-through|emergency_access)$"](around:${radius},${lat},${lon});
);
out body;
>;
out skel qt;`;
}

/**
 * Elemen Overpass (way + node) -> graf. Hanya bagian jaringan TERBESAR yang terhubung yang disimpan, jadi tidak ada pulau jalan yang
 * tidak bisa dicapai dari gerbang hotel mana pun. Ruas ke simpul yang tidak ada di data (way terpotong di tepi area) dilewati.
 */
export function buildGraph(elements) {
  const pos = new Map();
  for (const el of elements) if (el.type === 'node' && Number.isFinite(el.lat) && Number.isFinite(el.lon)) pos.set(el.id, [el.lat, el.lon]);
  const names = [''];
  const nameIdx = new Map([['', 0]]);
  const rawEdges = [];
  for (const el of elements) {
    if (el.type !== 'way' || !el.tags?.highway || !Array.isArray(el.nodes)) continue;
    const name = (el.tags.name || el.tags.ref || '').trim();
    if (!nameIdx.has(name)) {
      nameIdx.set(name, names.length);
      names.push(name);
    }
    for (let k = 0; k < el.nodes.length - 1; k++) {
      const a = el.nodes[k];
      const b = el.nodes[k + 1];
      if (a !== b && pos.has(a) && pos.has(b)) rawEdges.push([a, b, nameIdx.get(name)]);
    }
  }
  // komponen terhubung (union-find) lalu ambil yang terbesar
  const parent = new Map();
  const find = (x) => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r);
    while (parent.get(x) !== r) {
      const n = parent.get(x);
      parent.set(x, r);
      x = n;
    }
    return r;
  };
  for (const [a, b] of rawEdges) {
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    parent.set(find(a), find(b));
  }
  const size = new Map();
  for (const id of parent.keys()) size.set(find(id), (size.get(find(id)) ?? 0) + 1);
  let main = null;
  for (const [root, n] of size) if (main === null || n > size.get(main)) main = root;
  const index = new Map();
  const nodes = [];
  const edges = [];
  const seen = new Set();
  for (const [a, b, n] of rawEdges) {
    if (find(a) !== main) continue;
    for (const id of [a, b]) {
      if (!index.has(id)) {
        index.set(id, nodes.length);
        nodes.push([r6(pos.get(id)[0]), r6(pos.get(id)[1])]);
      }
    }
    const i = index.get(a);
    const j = index.get(b);
    const key = i < j ? `${i}-${j}` : `${j}-${i}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push([i, j, n]);
  }
  return { nodes, edges, names };
}

/** Periksa bentuk graf (dipakai saat memuat berkas dan di tes). Melempar galat dengan penjelasan bila rusak. */
export function validateGraph(graph) {
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges) || !Array.isArray(graph.names)) throw new Error('graf jalan: bentuk tidak dikenal');
  const n = graph.nodes.length;
  for (const p of graph.nodes) if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) throw new Error('graf jalan: simpul bukan [lat, lon]');
  for (const [i, j, k] of graph.edges) {
    if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= n || j >= n) throw new Error('graf jalan: ruas menunjuk simpul di luar daftar');
    if (!(k >= 0 && k < graph.names.length)) throw new Error('graf jalan: ruas menunjuk nama di luar daftar');
  }
  return graph;
}

/** Graf (lat/lon) -> simpul dan ruas dunia: { nodes: { r0: { x, z }, ... }, edges: [['r0', 'r1', nama], ...] }. latLonToWorld = geo.latLonToWorld. */
export function graphToWorld(graph, latLonToWorld) {
  const nodes = {};
  graph.nodes.forEach(([lat, lon], i) => { nodes[`r${i}`] = latLonToWorld(lat, lon); });
  const edges = graph.edges.map(([i, j, k]) => [`r${i}`, `r${j}`, graph.names[k] || 'Jalan tanpa nama']);
  return { nodes, edges };
}

/**
 * Sambungkan tiap gerbang hotel ke titik jalan OSM terdekat. gates: { idSimpulGerbang: { x, z } } (dunia); osm: hasil graphToWorld.
 * Bila titik terdekat di tengah ruas, ruas OSM dibelah di titik itu supaya sambungannya benar-benar terhubung (bukan sekadar mendekati).
 * Gerbang yang jalannya lebih jauh dari `maxDist` m tidak disambung dan dilaporkan di `unlinked` (tetap jalan buntu, tidak disembunyikan).
 * Mengembalikan { nodes (OSM + simpul belahan), edges (OSM setelah dibelah), links [[gerbang, simpulJalan, nama]], unlinked [id], distances { id: m } }.
 */
export function linkGates(gates, osm, { maxDist = 2500, snapTol = 1 } = {}) {
  const nodes = { ...osm.nodes };
  const edges = osm.edges.map((e) => [...e]);
  const links = [];
  const unlinked = [];
  const distances = {};
  for (const [id, g] of Object.entries(gates)) {
    let best = null;
    edges.forEach(([a, b], i) => {
      const A = nodes[a];
      const B = nodes[b];
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const len2 = dx * dx + dz * dz;
      const t = len2 ? Math.min(1, Math.max(0, ((g.x - A.x) * dx + (g.z - A.z) * dz) / len2)) : 0;
      const p = { x: A.x + dx * t, z: A.z + dz * t };
      const d = dist(g, p);
      if (!best || d < best.d) best = { i, t, p, d };
    });
    if (!best || best.d > maxDist) {
      unlinked.push(id);
      continue;
    }
    const [a, b, name] = edges[best.i];
    let target;
    if (dist(best.p, nodes[a]) <= snapTol) target = a;
    else if (dist(best.p, nodes[b]) <= snapTol) target = b;
    else {
      target = `s_${id}`;
      nodes[target] = best.p;
      edges.splice(best.i, 1, [a, target, name], [target, b, name]);
    }
    distances[id] = Math.round(best.d);
    links.push([id, target, LINK_NAME]);
  }
  return { nodes, edges, links, unlinked, distances };
}
