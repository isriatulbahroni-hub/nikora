import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { buildRoadQuery, buildGraph, validateGraph, graphToWorld, linkGates } from './nusantara-hotel-roads-data.js';
import { buildNetwork, deadEnds, unreachable, planRoute, routeGaps } from './nusantara-hotel-route.js';

// Elemen Overpass tiruan: dua jalan yang bersilang di node 2, satu pulau jalan terpisah (node 20-21).
const N = (id, lat, lon) => ({ type: 'node', id, lat, lon });
const elements = [
  N(1, 0, 0), N(2, 0, 0.001), N(3, 0, 0.002), N(4, 0.001, 0.001), N(5, -0.001, 0.001), N(20, 0.5, 0.5), N(21, 0.5, 0.501),
  { type: 'way', id: 100, nodes: [1, 2, 3], tags: { highway: 'primary', name: 'Jalan Utama' } },
  { type: 'way', id: 101, nodes: [4, 2, 5], tags: { highway: 'residential' } },
  { type: 'way', id: 102, nodes: [20, 21], tags: { highway: 'residential', name: 'Pulau' } },
  { type: 'way', id: 103, nodes: [3, 999], tags: { highway: 'residential' } }, // simpul 999 tidak ada di data: dilewati
  { type: 'way', id: 104, nodes: [1, 3], tags: { building: 'yes' } }, // bukan jalan
];

test('kueri Overpass memuat pusat, radius, dan menyaring jalan privat serta lorong parkir', () => {
  const q = buildRoadQuery(-6.12, 106.84, 2000);
  assert.match(q, /around:2000,-6.12,106.84/);
  assert.match(q, /parking_aisle/);
  assert.match(q, /\["access"!~"\^\(private\|no\)\$"\]/);
});

test('graf: hanya komponen terbesar yang terhubung, ruas ke simpul hilang dilewati, nama dipetakan', () => {
  const g = validateGraph(buildGraph(elements));
  assert.equal(g.nodes.length, 5); // 1-5; pulau 20/21 dibuang
  assert.equal(g.edges.length, 4); // 1-2, 2-3, 4-2, 2-5
  assert.ok(g.names.includes('Jalan Utama'));
  assert.ok(!g.edges.some(([, , k]) => g.names[k] === 'Pulau'));
});

test('validateGraph menolak graf rusak', () => {
  assert.throws(() => validateGraph({ nodes: [[0, 0]], edges: [[0, 5, 0]], names: [''] }), /di luar daftar/);
  assert.throws(() => validateGraph({ nodes: [['a', 0]], edges: [], names: [''] }), /bukan \[lat, lon\]/);
  assert.throws(() => validateGraph(null), /bentuk tidak dikenal/);
});

// Dunia tiruan: hotel dengan satu gerbang, jalan OSM membentang di x = 1800 (z dari -500 sampai 500).
const world = {
  nodes: { r0: { x: 1800, z: -500 }, r1: { x: 1800, z: 0 }, r2: { x: 1800, z: 500 } },
  edges: [['r0', 'r1', 'Jalan A'], ['r1', 'r2', 'Jalan A']],
};
const hotelNodes = { hub: { x: 1000, z: 0 }, g: { x: 1500, z: 0 } };
const hotelEdges = [['hub', 'g', 'Lengan']];

test('gerbang disambung tepat ke simpul jalan bila titik terdekat adalah simpul', () => {
  const l = linkGates({ g: hotelNodes.g }, world);
  assert.deepEqual(l.links, [['g', 'r1', 'Jalan penghubung hotel']]);
  assert.equal(l.distances.g, 300);
  assert.deepEqual(l.unlinked, []);
  assert.equal(l.edges.length, 2); // tidak ada belahan
});

test('titik terdekat di tengah ruas: ruas dibelah dan gerbang benar-benar terhubung ke jaringan', () => {
  const gate = { x: 1500, z: 250 };
  const l = linkGates({ g: gate }, world);
  assert.equal(l.links[0][1], 's_g');
  assert.deepEqual(l.nodes.s_g, { x: 1800, z: 250 });
  assert.equal(l.edges.length, 3); // r1-r2 dibelah jadi r1-s_g dan s_g-r2
  const net = buildNetwork({
    nodes: { hub: hotelNodes.hub, g: gate }, edges: hotelEdges, osmNodes: l.nodes, osmEdges: l.edges, links: l.links,
  });
  assert.deepEqual(deadEnds(net, ['g']), []);
  assert.deepEqual(unreachable(net, 'hub', ['g', 'r0', 'r2']), []);
  const r = planRoute(net, { x: 1000, z: 0 }, 'r2');
  assert.equal(routeGaps(r), 0);
  assert.equal(Math.round(r.total), Math.round(Math.hypot(500, 250)) + 300 + 250); // lengan hub-gerbang (miring), penghubung 300, lalu 250 ke r2
});

test('dua gerbang di ruas yang sama: belahan kedua memakai ruas hasil belahan pertama', () => {
  const l = linkGates({ g1: { x: 1500, z: -200 }, g2: { x: 1500, z: -300 } }, world);
  assert.equal(l.links.length, 2);
  assert.equal(l.edges.length, 4); // 2 ruas awal + 2 belahan
  const net = buildNetwork({
    nodes: { g1: { x: 1500, z: -200 }, g2: { x: 1500, z: -300 } }, edges: [['g1', 'g2', 'Tautan']], osmNodes: l.nodes, osmEdges: l.edges, links: l.links,
  });
  assert.deepEqual(unreachable(net, 'g1', ['g2', 'r0', 'r1', 'r2']), []);
});

test('gerbang yang jalannya terlalu jauh dilaporkan tidak tersambung (tetap jalan buntu)', () => {
  const l = linkGates({ g: { x: -5000, z: 0 } }, world, { maxDist: 2500 });
  assert.deepEqual(l.unlinked, ['g']);
  assert.deepEqual(l.links, []);
});

test('graphToWorld memakai latLonToWorld dan memberi nama cadangan untuk jalan tanpa nama', () => {
  const g = buildGraph(elements);
  const w = graphToWorld(g, (lat, lon) => ({ x: lon * 100000, z: -lat * 100000 }));
  assert.equal(Object.keys(w.nodes).length, 5);
  assert.ok(w.edges.every(([a, b, name]) => w.nodes[a] && w.nodes[b] && name));
  assert.ok(w.edges.some(([, , name]) => name === 'Jalan tanpa nama'));
});

// Data hasil tools/fetch-hotel-roads.mjs. Dilewati bila belum dibuat, kecuali REQUIRE_HOTEL_ROADS=1 (data wajib ada).
const DATA = new URL('../public/data/hotel-roads.json', import.meta.url);
const skipData = !existsSync(DATA) && process.env.REQUIRE_HOTEL_ROADS !== '1' ? 'game/public/data/hotel-roads.json belum dibuat (jalankan tools/fetch-hotel-roads.mjs)' : false;
test('data jalan OSM hotel: ada, bentuk benar, cukup banyak, dan satu jaringan terhubung', { skip: skipData }, () => {
  assert.ok(existsSync(DATA), 'berkas hotel-roads.json tidak ada');
  const { meta, graph } = JSON.parse(readFileSync(DATA, 'utf8'));
  validateGraph(graph);
  assert.ok(graph.nodes.length >= 200, `simpul terlalu sedikit: ${graph.nodes.length}`);
  assert.ok(graph.edges.length >= 200, `ruas terlalu sedikit: ${graph.edges.length}`);
  assert.ok(meta.attribution && meta.radius > 0 && Number.isFinite(meta.center?.lat));
  const w = graphToWorld(graph, (lat, lon) => ({ x: lon, z: lat }));
  const net = buildNetwork({ nodes: {}, edges: [], osmNodes: w.nodes, osmEdges: w.edges });
  assert.deepEqual(unreachable(net, 'r0', Object.keys(w.nodes)), [], 'graf jalan terpecah jadi beberapa pulau');
});
