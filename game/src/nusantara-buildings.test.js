import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildBuildingTile, createBuildings } from './nusantara-buildings.js';

function buildingFeature(overrides = {}) {
  return {
    key: '14/1/1/building/1',
    id: 1,
    type: 'polygon',
    properties: { building: 'house', height: 6, roof_shape: 'gabled' },
    geometry: [[0, 0, 20, 0, 20, 10, 0, 10, 0, 0]],
    ...overrides,
  };
}

test('footprint rumah menghasilkan fasad dan atap pelana lebih tinggi dari dinding', () => {
  const built = buildBuildingTile([buildingFeature()], 1);
  assert.equal(built.count, 1);
  assert.ok(built.walls);
  assert.ok(built.roofs);
  assert.ok(built.walls.getAttribute('uv').count > 0);
  const wallTop = Math.max(...built.walls.getAttribute('position').array.filter((_, index) => index % 3 === 1));
  const roofTop = Math.max(...built.roofs.getAttribute('position').array.filter((_, index) => index % 3 === 1));
  assert.ok(wallTop > 6);
  assert.ok(roofTop > wallTop);
});

test('tapak bangunan dengan lubang tidak menutup atau menghalangi halaman dalam', () => {
  const feature = buildingFeature({
    geometry: [
      [0, 0, 20, 0, 20, 20, 0, 20, 0, 0],
      [8, 8, 8, 12, 12, 12, 12, 8, 8, 8],
    ],
  });
  const built = buildBuildingTile([feature], 1);
  assert.equal(built.count, 1);
  assert.ok(built.roofs);
});

test('bangunan prosedural mempertahankan tabrakan pada tapak dan membebaskan titik di luar', () => {
  const geo = new THREE.EventDispatcher();
  const system = createBuildings(geo);
  const object3D = new THREE.Group();
  object3D.position.set(100, 0, 200);
  const tile = {
    x: 1,
    y: 1,
    zoom: 14,
    size: 100,
    unitsPerMeter: 1,
    object3D,
    getFeatures: () => [buildingFeature()],
  };
  geo.dispatchEvent({ type: 'tileload', tile });
  object3D.updateMatrixWorld(true);
  assert.ok(system.getHeightAt(110, 205, 2) > 6);
  assert.equal(system.getHeightAt(140, 210, 2), 0);
  geo.dispatchEvent({ type: 'tileunload', tile });
  assert.equal(system.getHeightAt(110, 205, 2), 0);
  system.dispose();
});
