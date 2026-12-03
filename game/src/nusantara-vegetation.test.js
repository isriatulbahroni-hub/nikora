import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlockerGrid, roadWidthForFeature, scatterTreesInLandcover } from './nusantara-vegetation.js';

const park = (key = 'park-1') => ({
  key,
  type: 'polygon',
  properties: { class: 'grass', subclass: 'park' },
  geometry: [[0, 0, 400, 0, 400, 400, 0, 400, 0, 0]],
});

test('pohon ditempatkan deterministik hanya di poligon tutupan lahan OSM yang didukung', () => {
  const features = [park(), { ...park('unknown'), properties: { class: 'unknown', subclass: 'unknown' } }];
  const first = scatterTreesInLandcover(features, 400);
  const second = scatterTreesInLandcover(features, 400);

  assert.ok(first.length > 0);
  assert.deepEqual(first, second);
  assert.ok(first.every((tree) => tree.x >= 0 && tree.x <= 400 && tree.z >= 0 && tree.z <= 400));
  assert.ok(first.every((tree) => tree.species === 'broadleaf'));
});

test('tutupan lahan berlubang tidak ditanami dan bangunan/jalan OSM memblokir pohon', () => {
  const tile = { size: 400, unitsPerMeter: 1 };
  const building = {
    type: 'polygon',
    geometry: [[0, 0, 90, 0, 90, 400, 0, 400, 0, 0]],
  };
  const road = {
    type: 'line',
    properties: { class: 'minor' },
    geometry: [[200, 0, 200, 400]],
  };
  const blocked = createBlockerGrid(tile, [building], [road]);
  const trees = scatterTreesInLandcover([park()], 400, 1, blocked);

  assert.ok(trees.length > 0);
  assert.ok(trees.every((tree) => tree.x > 90));
  assert.ok(trees.every((tree) => Math.abs(tree.x - 200) > 5.5));

  const holeFeature = {
    ...park('park-with-hole'),
    geometry: [
      [0, 0, 400, 0, 400, 400, 0, 400, 0, 0],
      [100, 100, 300, 100, 300, 300, 100, 300, 100, 100],
    ],
  };
  const withoutBlockers = scatterTreesInLandcover([holeFeature], 400);
  assert.ok(withoutBlockers.every((tree) => tree.x < 100 || tree.x > 300 || tree.z < 100 || tree.z > 300));
});

test('lebar jalan memakai width/lanes OSM jika tersedia dan fallback berbeda menurut kelas', () => {
  assert.equal(roadWidthForFeature({ class: 'primary', width: '12' }), 12);
  assert.equal(roadWidthForFeature({ subclass: 'residential', lanes: '2' }), 6.5);
  assert.ok(roadWidthForFeature({ class: 'motorway' }) > roadWidthForFeature({ class: 'service' }));
  assert.equal(roadWidthForFeature({ class: 'rail' }), null);
});
