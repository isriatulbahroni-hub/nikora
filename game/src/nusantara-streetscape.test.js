import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildStreetscapeData, buildStreetlightPositions, createStreetscape } from './nusantara-streetscape.js';

const road = (properties, flat) => ({ type: 'line', properties, geometry: [flat] });

test('sidewalks and curbs are additive, and grade-separated roads are skipped', () => {
  const features = [
    road({ class: 'secondary' }, [0, 0, 30, 0]),
    road({ class: 'primary', brunnel: 'bridge' }, [0, 10, 30, 10]),
  ];
  const original = structuredClone(features);
  const data = buildStreetscapeData(features);

  assert.ok(data.positions.length > 0);
  assert.equal(data.sidewalkRoads, 1);
  assert.deepEqual(features, original);
});

test('crosswalks appear only at a connected, non-parallel OSM road endpoint', () => {
  const data = buildStreetscapeData([
    road({ class: 'primary' }, [0, 0, 20, 0]),
    road({ class: 'minor' }, [20, 0, 20, 20]),
    road({ class: 'minor' }, [40, 0, 60, 0]),
  ]);

  assert.equal(data.crosswalkCount, 1);
  assert.ok(data.positions.length > 0);
});

test('LOW streetlights are sparse and HIGH adds detail without shadows', () => {
  const data = buildStreetscapeData([road({ class: 'minor' }, [0, 0, 300, 0])]);
  const low = buildStreetlightPositions(data.lampRoads, 1, 3);
  const high = buildStreetlightPositions(data.lampRoads, 1, 1);

  assert.ok(low.length > 0);
  assert.ok(high.length > low.length);
});

test('tile overlays update lamp density by tier and are removed on unload', () => {
  const listeners = new Map();
  const geo = {
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: (name) => listeners.delete(name),
  };
  const tile = {
    zoom: 14,
    x: 1,
    y: 2,
    unitsPerMeter: 1,
    object3D: new THREE.Group(),
    getFeatures: () => [road({ class: 'minor' }, [0, 0, 300, 0])],
  };
  const streetscape = createStreetscape(geo, 3);

  listeners.get('tileload')({ tile });
  const group = tile.object3D.children[0];
  const lowCount = group.children.find((child) => child.isInstancedMesh).count;
  streetscape.setTier(1);
  const highCount = group.children.find((child) => child.isInstancedMesh).count;
  assert.ok(highCount > lowCount);

  listeners.get('tileunload')({ tile });
  assert.equal(tile.object3D.children.length, 0);
  streetscape.dispose();
  assert.equal(listeners.size, 0);
});
