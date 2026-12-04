import test from 'node:test';
import assert from 'node:assert/strict';
import { makeProjection, buildSiteQuery, makePoly, pointInPoly, polygonsIntersect, makeSeaTester, parseSiteData, placeRects, scoreSite, makeContext, searchSite, evaluateSite, landmarkPolys, poiPolys, poiCoverage, landcoverKey } from './nusantara-hotel-site.js';
import { LANDMARKS, computePoses, hitsCollider } from './nusantara-landmarks-data.js';
import { LANDCOVER_RULES } from './nusantara-vegetation.js';

const sq = (x0, z0, x1, z1) => makePoly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);

test('proyeksi lokal: bolak-balik lat/lon <-> meter, utara = -z, timur = +x', () => {
  const p = makeProjection(-6.12, 106.84);
  const w = p.toWorld(-6.12 + 0.001, 106.84 + 0.001);
  assert.ok(w.x > 100 && w.z < -100);
  const b = p.toLatLon(w.x, w.z);
  assert.ok(Math.abs(b.lat - (-6.119)) < 1e-9 && Math.abs(b.lon - 106.841) < 1e-9);
});

test('kueri memuat bangunan, air, relasi air, dan garis pantai', () => {
  const q = buildSiteQuery(-6.12, 106.84, 3000);
  for (const s of ['"building"', '"natural"="water"', 'relation', 'coastline', 'around:3000,-6.12,106.84', 'around:4500,-6.12,106.84', 'out geom']) assert.ok(q.includes(s), s);
});

test('titik dalam poligon dan perpotongan poligon (bersilang, di dalam, terpisah)', () => {
  const a = sq(0, 0, 10, 10);
  assert.ok(pointInPoly(5, 5, a) && !pointInPoly(15, 5, a));
  assert.ok(polygonsIntersect(a, sq(5, 5, 15, 15))); // bersilang
  assert.ok(polygonsIntersect(a, sq(2, 2, 4, 4))); // di dalam
  assert.ok(polygonsIntersect(sq(2, 2, 4, 4), a)); // membungkus
  assert.ok(!polygonsIntersect(a, sq(20, 20, 30, 30))); // terpisah
  assert.ok(!polygonsIntersect(a, sq(11, 0, 20, 10))); // bersebelahan tanpa menyentuh
  // persilangan bentuk plus tanpa ada titik sudut di dalam yang lain
  assert.ok(polygonsIntersect(sq(-10, 4, 20, 6), sq(4, -10, 6, 20)));
});

test('laut ada di sisi kanan arah garis pantai (barat ke timur: sisi selatan = +z adalah laut)', () => {
  const sea = makeSeaTester([[[-1000, 0], [1000, 0]]]);
  assert.equal(sea(0, 100), true);
  assert.equal(sea(0, -100), false);
  assert.equal(makeSeaTester([])(0, 100), false);
});

test('parseSiteData: bangunan, air (way dan relasi outer), dan garis pantai dibaca; cincin terbuka dibuang', () => {
  const proj = makeProjection(0, 0);
  const ring = (lat, lon, d) => [{ lat, lon }, { lat, lon: lon + d }, { lat: lat + d, lon: lon + d }, { lat: lat + d, lon }, { lat, lon }];
  const els = [
    { type: 'way', tags: { building: 'yes' }, geometry: ring(0, 0, 0.0005) },
    { type: 'way', tags: { building: 'yes' }, geometry: ring(0, 0, 0.0005).slice(0, 4) }, // terbuka
    { type: 'way', tags: { natural: 'water' }, geometry: ring(0.01, 0, 0.001) },
    { type: 'relation', tags: { natural: 'water' }, members: [{ role: 'outer', geometry: ring(0.02, 0, 0.001) }, { role: 'inner', geometry: ring(0.0205, 0.0005, 0.0002) }] },
    { type: 'way', tags: { natural: 'coastline' }, geometry: [{ lat: 0, lon: 0 }, { lat: 0, lon: 0.01 }, { lat: 0, lon: 0.02 }] },
  ];
  const d = parseSiteData(els, proj);
  assert.equal(d.buildings.length, 1);
  assert.equal(d.water.length, 2); // way + outer relasi (inner diabaikan)
  assert.equal(d.coast.length, 2);
});

// Rangka hotel tiruan: satu jalan 400 x 40 m, titik acuan di tengahnya.
const rects = [[-200, -20, 200, 20]];
const hub = { x: 0, z: 0 };
const empty = { buildings: [], water: [], coast: [] };

test('letak di ruang kosong: nol tabrakan; yaw memutar jalan', () => {
  assert.equal(scoreSite(placeRects(rects, hub, 0, 0, 0), makeContext(empty)).collisions, 0);
  const placed = placeRects(rects, hub, 100, 50, 90);
  // diputar 90 derajat: jalan memanjang di arah z, berpusat di (100, 50)
  assert.ok(placed[0].maxZ - placed[0].minZ > 399 && placed[0].maxX - placed[0].minX < 41);
});

test('bangunan yang tertimpa jalan dan sampel di air dihitung', () => {
  const data = { buildings: [sq(-10, -10, 10, 10)], water: [sq(150, -50, 300, 50)], coast: [] };
  const s = scoreSite(placeRects(rects, hub, 0, 0, 0), makeContext(data));
  assert.equal(s.buildingHits, 1);
  assert.ok(s.waterSamples > 0);
  assert.equal(s.seaSamples, 0);
  assert.equal(s.collisions, 5 + s.waterSamples);
});

test('sampel di laut dihitung dari garis pantai', () => {
  const data = { buildings: [], water: [], coast: [[[-2000, 0], [2000, 0]]] }; // laut di selatan (+z)
  const s = scoreSite(placeRects(rects, hub, 0, 10, 0), makeContext(data)); // jalan z -10..30 menyeberangi pantai
  assert.ok(s.seaSamples > 0);
  assert.equal(scoreSite(placeRects(rects, hub, 0, -200, 0), makeContext(data)).seaSamples, 0);
});

test('pencarian menghindari bangunan besar di titik awal dan memilih letak tanpa tabrakan yang paling dekat', () => {
  const data = { buildings: [sq(-300, -300, 300, 300)], water: [], coast: [] };
  const start = evaluateSite(rects, hub, data, 0, 0, 0);
  assert.equal(start.buildingHits, 1);
  const best = searchSite(rects, hub, data, { center: { x: 0, z: 0 }, radius: 800, step: 100, yawStep: 30, top: 3 });
  assert.equal(best[0].collisions, 0);
  assert.ok(best[0].dist > 300 && best[0].dist < 800); // di luar bangunan 600 x 600, tidak jauh
  assert.ok(best[0].score <= best[1].score); // terurut
});

test('pencarian di area kosong: tetap di titik awal (jarak 0) dengan nol tabrakan', () => {
  const best = searchSite(rects, hub, empty, { center: { x: 5, z: 5 }, radius: 400, step: 100 });
  assert.equal(best[0].collisions, 0);
  assert.equal(best[0].dist, 0);
});

// ---------------------------------------------------------------- landmark, POI, pohon
test('poligon landmark sama dengan hitsCollider (kotak berputar) dan membungkus lingkaran', () => {
  const proj = makeProjection(-6.17526, 106.82766);
  const def = { id: 't', lat: -6.17526, lon: 106.82766, yawDeg: 37, colliders: [{ type: 'box', x: 5, z: -3, hw: 20, hd: 8 }, { type: 'circle', x: -30, z: 10, r: 4 }] };
  const [box, circle] = landmarkPolys([def], proj, 0);
  const [pose] = computePoses([def], proj.toWorld);
  let n = 0;
  for (let x = -60; x <= 60; x += 3.7) {
    for (let z = -60; z <= 60; z += 3.7) {
      assert.equal(pointInPoly(x, z, box), hitsCollider(pose, def.colliders[0], x, z, 0), `kotak ${x},${z}`);
      // lingkaran: segi-16 pembungkus tidak boleh lebih kecil dari lingkaran aslinya
      if (hitsCollider(pose, def.colliders[1], x, z, 0)) assert.ok(pointInPoly(x, z, circle), `lingkaran ${x},${z}`);
      n++;
    }
  }
  assert.ok(n > 500);
  // margin memperbesar
  const [fat] = landmarkPolys([def], proj, 1);
  assert.ok(fat.maxX - fat.minX > box.maxX - box.minX);
});

test('jalan hotel yang melintasi Monas terhitung menabrak landmark; di tempat lain nol', () => {
  const monas = LANDMARKS.find((l) => l.id === 'monas');
  const proj = makeProjection(monas.lat, monas.lon);
  const data = { ...empty, landmarks: landmarkPolys(LANDMARKS, proj) };
  const onMonas = evaluateSite(rects, hub, data, 0, 0, 0);
  assert.equal(onMonas.landmarkHits, 1);
  assert.equal(onMonas.collisions, 5);
  assert.equal(evaluateSite(rects, hub, data, 0, 600, 0).landmarkHits, 0);
  assert.equal(evaluateSite(rects, hub, { ...empty }, 0, 0, 0).landmarkHits, 0); // tanpa data landmark tidak dihitung
});

test('POI dihitung menurut bentuk tabrakannya (SPBU kotak, pin kecil) dan bobotnya 2', () => {
  const proj = makeProjection(-6.2, 106.8);
  const at = (x, z) => proj.toLatLon(x, z);
  const pois = [
    { id: '1', cat: 'spbu', ...(({ lat, lon }) => ({ lat, lon }))(at(0, 0)) }, // di tengah jalan
    { id: '2', cat: 'alfamart', ...(({ lat, lon }) => ({ lat, lon }))(at(100, 10)) }, // di jalan, pin kecil
    { id: '3', cat: 'alfamart', ...(({ lat, lon }) => ({ lat, lon }))(at(100, 80)) }, // di luar jalan
  ];
  const polys = poiPolys(pois, proj);
  assert.equal(polys.length, 3);
  const r = evaluateSite(rects, hub, { ...empty, pois: polys }, 0, 0, 0);
  assert.equal(r.poiHits, 2);
  assert.equal(r.collisions, 4);
});

test('poiCoverage: di luar kotak data POI tidak terhitung', () => {
  const bbox = { south: -6.24, west: 106.785, north: -6.14, east: 106.865 };
  assert.equal(poiCoverage(bbox, -6.175852, 106.8272), true); // Monas
  assert.equal(poiCoverage(bbox, -6.12, 106.84), false); // Ancol
  assert.equal(poiCoverage(bbox, -6.141622, 106.848129), true); // Kemayoran, tepat di tepi
  assert.equal(poiCoverage(bbox, -6.141622, 106.848129, 700), false); // tapi hotel selebar ~700 m keluar kotak
  assert.equal(poiCoverage(null, 0, 0), false);
});

test('landcoverKey memetakan tag OSM ke aturan pohon game', () => {
  assert.equal(landcoverKey({ leisure: 'park' }), 'park');
  assert.equal(landcoverKey({ natural: 'wood' }), 'wood');
  assert.equal(landcoverKey({ landuse: 'forest' }), 'forest');
  assert.equal(landcoverKey({ landuse: 'residential' }), null);
  for (const k of ['wood', 'forest', 'park', 'grass', 'beach']) assert.ok(LANDCOVER_RULES[k].density > 0);
});

test('parseSiteData membaca area hijau; perkiraan pohon = luas x kepadatan aturan game', () => {
  const proj = makeProjection(0, 0);
  const ring = (lat, lon, d) => [{ lat, lon }, { lat, lon: lon + d }, { lat: lat + d, lon: lon + d }, { lat: lat + d, lon }, { lat, lon }];
  // taman 0,01 deg (~1,1 km) menutupi seluruh jalan tiruan 400 x 40 m yang berpusat di (0,0)
  const park = { type: 'way', tags: { leisure: 'park' }, geometry: ring(-0.005, -0.005, 0.01) };
  const house = { type: 'way', tags: { building: 'yes', leisure: 'park' }, geometry: ring(0.004, 0, 0.0005) }; // bangunan bukan area hijau (jauh dari jalan)
  const d = parseSiteData([park, house], proj);
  assert.equal(d.landcover.length, 1);
  assert.equal(d.landcover[0].key, 'park');
  assert.equal(d.buildings.length, 1);
  const r = evaluateSite(rects, hub, d, 0, 0, 0);
  const expected = 400 * 40 * LANDCOVER_RULES.park.density;
  assert.ok(Math.abs(r.treeEstimate - expected) <= 1, `${r.treeEstimate} vs ${expected}`);
  assert.equal(r.collisions, 0); // pohon tidak masuk tabrakan keras
  assert.equal(evaluateSite(rects, hub, { ...empty }, 0, 0, 0).treeEstimate, 0);
});

test('pencarian menghindari landmark dan memilih letak tanpa tabrakan', () => {
  const monas = LANDMARKS.find((l) => l.id === 'monas');
  const proj = makeProjection(monas.lat, monas.lon);
  const data = { ...empty, landmarks: landmarkPolys(LANDMARKS, proj) };
  const [best] = searchSite(rects, hub, data, { center: { x: 0, z: 0 }, radius: 300, step: 50 });
  assert.equal(best.collisions, 0);
  assert.ok(best.dist > 0);
});
