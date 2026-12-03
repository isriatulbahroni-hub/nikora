import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWaterCollision, isInsideWater } from './nusantara-water.js';

const water = {
  rings: [
    [[0, 0], [100, 0], [100, 100], [0, 100]],
    [[40, 40], [60, 40], [60, 60], [40, 60]],
  ],
  bounds: { minX: 0, minZ: 0, maxX: 100, maxZ: 100 },
};

test('tabrakan air mengikuti poligon OSM dan tetap bisa melewati lubang poligon', () => {
  assert.equal(isInsideWater(20, 20, [water]), true);
  assert.equal(isInsideWater(50, 50, [water]), false);
  assert.equal(isInsideWater(120, 20, [water]), false);
});

test('pemain tertahan di air OSM, kecuali pada jembatan OSM dan setelah tile dibongkar', () => {
  const geo = new THREE.EventDispatcher();
  const tile = {
    zoom: 14,
    x: 1,
    y: 1,
    size: 100,
    unitsPerMeter: 1,
    object3D: new THREE.Group(),
    getFeatures(layer) {
      if (layer === 'water') return [{ type: 'polygon', geometry: [[0, 0, 100, 0, 100, 100, 0, 100, 0, 0]] }];
      if (layer === 'transportation') return [{ type: 'line', properties: { brunnel: 'bridge' }, geometry: [[50, 0, 50, 100]] }];
      return [];
    },
  };
  const collision = createWaterCollision(geo);
  geo.dispatchEvent({ type: 'tileload', tile });
  tile.object3D.updateMatrixWorld(true);

  assert.equal(collision.blocks(20, 20), true);
  assert.equal(collision.blocks(50, 50), false);
  geo.dispatchEvent({ type: 'tileunload', tile });
  assert.equal(collision.blocks(20, 20), false);
  collision.dispose();
});
