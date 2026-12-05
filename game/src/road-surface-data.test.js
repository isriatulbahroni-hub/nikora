import test from 'node:test';
import assert from 'node:assert/strict';
import { ASPHALT_TILE_M, asphaltDetail, asphaltVertexChunk } from './road-surface-data.js';

test('asphaltDetail deterministik dan sama untuk seed yang sama', () => {
  assert.deepEqual(asphaltDetail(2027), asphaltDetail(2027));
  assert.notDeepEqual(asphaltDetail(1), asphaltDetail(2));
});

test('asphaltDetail: jumlah elemen wajar dan posisi awal di dalam ubin 0..1', () => {
  const d = asphaltDetail();
  assert.ok(d.cracks.length >= 3 && d.patches.length >= 3 && d.stains.length >= 3);
  for (const c of d.cracks) {
    assert.ok(c.pts.length >= 5);
    assert.ok(c.pts[0][0] >= 0 && c.pts[0][0] <= 1 && c.pts[0][1] >= 0 && c.pts[0][1] <= 1);
    assert.ok(c.width > 0 && c.width < 3);
  }
  for (const p of d.patches) assert.ok(p.w < 0.25 && p.h < 0.25);
});

test('asphaltDetail keeps defects subtle and sparse enough to stay clear at distance', () => {
  const d = asphaltDetail();
  assert.ok(d.grains <= 2000);
  assert.ok(d.patches.every((patch) => patch.shade >= -0.04 && patch.shade <= 0.04));
  assert.ok(d.stains.every((stain) => stain.alpha <= 0.15));
  assert.equal(ASPHALT_TILE_M, 16);
});

test('asphaltVertexChunk memetakan semua peta ke koordinat dunia XZ dan mendukung instancing', () => {
  const g = asphaltVertexChunk();
  assert.ok(g.includes('aWp.xz'));
  assert.ok(g.includes(`/ ${ASPHALT_TILE_M.toFixed(1)}`));
  for (const v of ['vMapUv', 'vRoughnessMapUv', 'vBumpMapUv']) assert.ok(g.includes(v));
  assert.ok(g.includes('USE_INSTANCING') && g.includes('instanceMatrix'));
});
