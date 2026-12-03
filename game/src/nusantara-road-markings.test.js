import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildRoadMarkingData, createRoadMarkings } from './nusantara-road-markings.js';

const road = (properties) => ({
  type: 'line',
  properties,
  geometry: [[0, 0, 30, 0]],
});

test('jalan dua arah mendapat garis tengah kuning dan lajur utama mendapat pemisah putih', () => {
  const localRoad = buildRoadMarkingData([road({ class: 'secondary', lanes: '2', width: '8' })]);
  const arterial = buildRoadMarkingData([road({ class: 'primary', lanes: '4', width: '16' })]);

  assert.ok(localRoad.yellow.length > 0);
  assert.equal(localRoad.white.length, 0);
  assert.ok(arterial.yellow.length > 0);
  assert.ok(arterial.white.length > 0);
});

test('jalan satu arah memakai garis lajur putih, bukan garis tengah kuning', () => {
  const data = buildRoadMarkingData([
    road({ class: 'motorway', lanes: '3', width: '12', oneway: 'yes' }),
  ]);

  assert.ok(data.white.length > 0);
  assert.equal(data.yellow.length, 0);
});

test('rel, jembatan, dan terowongan tidak menerima marka jalan biasa', () => {
  const features = [
    road({ class: 'rail' }),
    road({ class: 'primary', brunnel: 'bridge' }),
    road({ class: 'secondary', brunnel: 'tunnel' }),
  ];
  const data = buildRoadMarkingData(features);

  assert.equal(data.roadCount, 0);
  assert.equal(data.white.length, 0);
  assert.equal(data.yellow.length, 0);
});

test('marka jalan dipasang dan dibersihkan bersama tile OSM', () => {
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
    getFeatures: () => [road({ class: 'secondary', lanes: '2', width: '8' })],
  };
  const markings = createRoadMarkings(geo);

  listeners.get('tileload')({ tile });
  assert.equal(tile.object3D.children.length, 1);
  assert.equal(tile.object3D.children[0].children.length, 1);

  listeners.get('tileunload')({ tile });
  assert.equal(tile.object3D.children.length, 0);
  markings.dispose();
  assert.equal(listeners.size, 0);
});
