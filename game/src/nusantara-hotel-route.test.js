import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNetwork, deadEnds, unreachable, planRoute, routeGaps, snapToNetwork, makeFrame, hotelToWorld, worldToHotel } from './nusantara-hotel-route.js';

// Lingkar persegi 100 m + satu lengan ke gerbang g di timur (x = 200) yang berakhir buntu.
const nodes = { a: { x: 0, z: 0 }, b: { x: 100, z: 0 }, c: { x: 100, z: 100 }, d: { x: 0, z: 100 }, g: { x: 200, z: 0 } };
const edges = [['a', 'b', 'Lingkar'], ['b', 'c', 'Lingkar'], ['c', 'd', 'Lingkar'], ['d', 'a', 'Lingkar'], ['b', 'g', 'Lengan Timur']];
const osmNodes = { o1: { x: 260, z: 0 }, o2: { x: 260, z: 300 } };

test('gerbang tanpa jalan penghubung = jalan buntu', () => {
  const net = buildNetwork({ nodes, edges });
  assert.deepEqual(deadEnds(net, ['g']), ['g']);
});

test('jalan penghubung ke OSM menutup jalan buntu dan semua tujuan terjangkau', () => {
  const net = buildNetwork({
    nodes, edges, osmNodes: { ...osmNodes },
    links: [['g', 'o1', 'Penghubung'], ['o1', 'o2', 'Jalan OSM']],
  });
  assert.deepEqual(deadEnds(net, ['g']), []);
  assert.deepEqual(unreachable(net, 'a', ['g', 'o1', 'o2']), []);
});

test('ruas yang menunjuk simpul tidak ada melempar galat (tidak terpotong diam-diam)', () => {
  assert.throws(() => buildNetwork({ nodes, edges, links: [['g', 'hilang', 'Penghubung']] }), /simpul tidak dikenal: hilang/);
});

test('simpul yang terpisah dari jaringan dilaporkan tidak terjangkau', () => {
  const net = buildNetwork({ nodes: { ...nodes, z: { x: 900, z: 900 } }, edges });
  assert.deepEqual(unreachable(net, 'a', ['g', 'z']), ['z']);
  assert.equal(planRoute(net, { x: 0, z: 0 }, 'z'), null);
});

test('rute lewat jalan penghubung utuh: panjang benar dan tanpa sambungan putus', () => {
  const net = buildNetwork({ nodes, edges, osmNodes, links: [['g', 'o1', 'Penghubung'], ['o1', 'o2', 'Jalan OSM']] });
  const r = planRoute(net, { x: 0, z: 100 }, 'o2');
  // d -> a (100) -> b (100) -> g (100) -> o1 (60) -> o2 (300), atau d -> c -> b sama panjang (200 ke b)
  assert.equal(Math.round(r.total), 100 + 100 + 100 + 60 + 300);
  assert.equal(routeGaps(r), 0);
  assert.equal(r.approach, false);
  const last = r.pts[r.pts.length - 1];
  assert.deepEqual([last.x, last.z], [260, 300]);
});

test('posisi di tengah ruas: rute memotong ruas itu tanpa celah', () => {
  const net = buildNetwork({ nodes, edges });
  const r = planRoute(net, { x: 150, z: 0 }, 'a'); // di lengan timur, tepat di jalan
  assert.equal(routeGaps(r), 0);
  assert.equal(Math.round(r.total), 150);
  assert.equal(r.approach, false);
});

test('posisi jauh dari jalan: ruas pertama menuju jalan terdekat', () => {
  const net = buildNetwork({ nodes, edges });
  const r = planRoute(net, { x: 50, z: -40 }, 'c');
  assert.equal(r.approach, true);
  assert.equal(r.legs[0].approach, true);
  assert.equal(routeGaps(r), 0);
  assert.equal(Math.round(snapToNetwork(net, 50, -40).d), 40);
});

test('tujuan sama dengan posisi: rute kosong tetapi valid', () => {
  const net = buildNetwork({ nodes, edges });
  const r = planRoute(net, { x: 100, z: 0 }, 'b');
  assert.equal(r.total, 0);
  assert.equal(routeGaps(r), 0);
});

test('bingkai hotel: bolak-balik hotel <-> dunia kembali ke titik semula, pusat jatuh di jangkar', () => {
  const f = makeFrame({ x: 1000, z: -500, yaw: 0.7, cx: 0, cz: 448 });
  const c = hotelToWorld(f, 0, 448);
  assert.ok(Math.abs(c.x - 1000) < 1e-9 && Math.abs(c.z + 500) < 1e-9);
  const w = hotelToWorld(f, 123, 77);
  const h = worldToHotel(f, w.x, w.z);
  assert.ok(Math.abs(h.x - 123) < 1e-9 && Math.abs(h.z - 77) < 1e-9);
  // rotasi tidak mengubah jarak antar-titik
  const w2 = hotelToWorld(f, -200, 300);
  assert.ok(Math.abs(Math.hypot(w.x - w2.x, w.z - w2.z) - Math.hypot(123 + 200, 77 - 300)) < 1e-9);
});
