import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  parsePois, computePoiPoses, createPoiIndex, hitsPoiCollider, countByCategory, signalState, SIGNAL_CYCLE,
} from './nusantara-pois-data.js';
import { classify, normalize, countBy, missingMinimum, buildQuery, checkLandmarks, distanceM, BBOX } from '../../tools/fetch-jakarta-pois.mjs';

// Rumus lokal sederhana hanya untuk tes (di game memakai geo.latLonToWorld).
const flat = (lat, lon) => ({ x: (lon - 106.823) * 111320 * Math.cos((6.19 * Math.PI) / 180), z: (-6.1877 - lat) * -110574 });

test('classify: merek Indonesia dan jenis tempat dari tag OSM', () => {
  assert.equal(classify({ shop: 'convenience', brand: 'Alfamart' }), 'alfamart');
  assert.equal(classify({ shop: 'convenience', name: 'Alfamidi Menteng' }), 'alfamidi');
  assert.equal(classify({ shop: 'supermarket', name: 'Indomaret Point' }), 'indomaret');
  assert.equal(classify({ shop: 'convenience', brand: 'Circle K' }), 'minimarket');
  assert.equal(classify({ shop: 'supermarket', name: 'Hypermart' }), 'supermarket');
  assert.equal(classify({ amenity: 'fuel', brand: 'Pertamina' }), 'spbu');
  assert.equal(classify({ highway: 'bus_stop' }), 'halte');
  assert.equal(classify({ highway: 'traffic_signals' }), 'lampu');
  assert.equal(classify({ amenity: 'cafe' }), null);
});

test('normalize: duplikat dibuang, tanpa koordinat dan pusat di luar area diabaikan', () => {
  const els = [
    { type: 'node', id: 1, lat: -6.18, lon: 106.82, tags: { shop: 'convenience', name: 'Alfamart A' } },
    { type: 'way', id: 2, center: { lat: -6.180004, lon: 106.820003 }, tags: { shop: 'convenience', name: 'Alfamart A' } },
    { type: 'node', id: 3, tags: { amenity: 'fuel' } },
    { type: 'node', id: 4, lat: -6.19, lon: 106.82, tags: { highway: 'traffic_signals' } },
    { type: 'node', id: 5, lat: -6.19, lon: 106.82, tags: { highway: 'traffic_signals' } },
    { type: 'way', id: 6, center: { lat: -6.13, lon: 106.82 }, tags: { amenity: 'fuel' } },
  ];
  const out = normalize(els);
  assert.equal(out.filter((p) => p.c === 'alfamart').length, 1);
  assert.equal(out.filter((p) => p.c === 'lampu').length, 2);
  assert.equal(out.some((p) => p.c === 'spbu'), false, 'pusat bangunan di luar area harus dibuang');
  assert.deepEqual(countBy(out), { alfamart: 1, lampu: 2 });
});

test('missingMinimum: data terlalu sedikit terdeteksi', () => {
  assert.ok(missingMinimum({ alfamart: 1 }).length >= 4);
  assert.deepEqual(missingMinimum({ alfamart: 9, indomaret: 9, spbu: 9, halte: 20, lampu: 9 }), []);
});

test('buildQuery memuat semua jenis dan kotak area', () => {
  const q = buildQuery();
  for (const w of ['convenience', 'fuel', 'bus_stop', 'traffic_signals', 'atm', `${BBOX.south},${BBOX.west}`]) assert.ok(q.includes(w), w);
});

test('checkLandmarks: jarak ke objek OSM bernama sama', () => {
  const lm = [{ id: 'monas', name: 'Monas', lat: -6.17526, lon: 106.82766, verified: true }];
  const els = [{ type: 'way', id: 9, center: { lat: -6.1753, lon: 106.8277 }, tags: { name: 'Monumen Nasional' } }];
  const [r] = checkLandmarks(els, lm);
  assert.equal(r.osm.name, 'Monumen Nasional');
  assert.ok(r.distanceM < 20);
  assert.equal(checkLandmarks([], lm)[0].osm, null);
  const palace = [{ id: 'istana-merdeka', name: 'Istana Merdeka', lat: -6.1701524, lon: 106.824157 }];
  const candidates = [
    { type: 'way', id: 10, center: { lat: -6.16831, lon: 106.82296 }, tags: { name: 'Pompa Istana Merdeka' } },
    { type: 'way', id: 11, center: { lat: -6.1701524, lon: 106.824157 }, tags: { name: 'Istana Merdeka', office: 'government' } },
  ];
  assert.equal(checkLandmarks(candidates, palace)[0].osm.id, 'w11');
  assert.ok(Math.abs(distanceM({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) - 111195) < 200);
});

test('parsePois: membuang rekaman rusak, menolak data kosong', () => {
  const { pois, skipped } = parsePois({ pois: [{ id: 'n1', c: 'spbu', la: -6.2, lo: 106.8, n: 'SPBU 31' }, { id: 'n2', c: 'xx', la: 0, lo: 0 }, { id: 'n3', c: 'halte', la: 'a', lo: 1 }] });
  assert.equal(pois.length, 1);
  assert.equal(skipped, 2);
  assert.equal(pois[0].name, 'SPBU 31');
  assert.throws(() => parsePois({ pois: [] }));
  assert.throws(() => parsePois(null));
});

test('indeks: tabrakan kotak SPBU dan tiang, pencarian terdekat terurut', () => {
  const { pois } = parsePois({ pois: [
    { id: 'a', c: 'spbu', la: -6.1877, lo: 106.823, n: 'SPBU' },
    { id: 'b', c: 'alfamart', la: -6.18772, lo: 106.82312, n: 'Alfamart' },
    { id: 'c', c: 'indomaret', la: -6.19, lo: 106.83, n: 'Jauh' },
  ] });
  const poses = computePoiPoses(pois, flat);
  const idx = createPoiIndex(poses);
  const a = poses[0];
  assert.equal(idx.blocks(a.x, a.z, 0.4), true);
  assert.equal(idx.blocks(a.x + 3.9, a.z, 0), true);
  assert.equal(idx.blocks(a.x + 6, a.z, 0.4), false);
  const n = idx.nearest(a.x, a.z, 100, 5);
  assert.deepEqual(n.map((r) => r.pose.poi.id), ['a', 'b']);
  assert.ok(n[0].d <= n[1].d);
  assert.equal(hitsPoiCollider(poses[0], poses[0].x, poses[0].z, 0), true);
  assert.equal(hitsPoiCollider(poses[1], poses[1].x, poses[1].z, 0), false);
  assert.deepEqual(countByCategory(pois), { spbu: 1, alfamart: 1, indomaret: 1 });
});

test('signalState: siklus hijau-kuning-merah dan fase berbeda antar lampu', () => {
  const total = SIGNAL_CYCLE.green + SIGNAL_CYCLE.yellow + SIGNAL_CYCLE.red;
  const seen = new Set();
  for (let t = 0; t < total; t++) seen.add(signalState('n1', t));
  assert.deepEqual([...seen].sort(), ['green', 'red', 'yellow']);
  assert.equal(signalState('n1', 5), signalState('n1', 5 + total));
  const states = new Set(['n1', 'n2', 'n3', 'w44', 'n9001', 'w7'].map((id) => signalState(id, 0)));
  assert.ok(states.size > 1);
});

// Data nyata hasil GitHub Actions. REQUIRE_POI_DATA=1 (dipasang di workflow) mewajibkan berkasnya ada.
const dataUrl = new URL('../public/data/jakarta-pois.json', import.meta.url);
test('berkas data nyata Jakarta (OSM) valid', { skip: !existsSync(dataUrl) && !process.env.REQUIRE_POI_DATA }, () => {
  assert.ok(existsSync(dataUrl), 'jakarta-pois.json belum ada');
  const json = JSON.parse(readFileSync(dataUrl, 'utf8'));
  assert.match(json.meta.source, /OpenStreetMap/);
  assert.match(json.meta.attribution, /OpenStreetMap contributors/);
  const { pois, skipped } = parsePois(json);
  assert.equal(skipped, 0);
  assert.equal(pois.length, json.meta.total);
  assert.equal(new Set(pois.map((p) => p.id)).size, pois.length, 'id harus unik');
  const b = json.meta.bbox;
  for (const p of pois) assert.ok(p.lat >= b.south && p.lat <= b.north && p.lon >= b.west && p.lon <= b.east, `${p.id} di luar area`);
  assert.deepEqual(missingMinimum(countByCategory(pois)), []);
});
