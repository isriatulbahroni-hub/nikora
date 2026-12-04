import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSiteArgs } from './nusantara-hotel-site-args.js';

const anchor = { lat: -6.1224, lon: 106.8414 };

test('tanpa argumen: hanya jangkar sekarang, radius dan margin bawaan', () => {
  const a = parseSiteArgs([], anchor);
  assert.deepEqual(a.centers, [{ lat: -6.1224, lon: 106.8414, name: 'Jangkar-sekarang' }]);
  assert.equal(a.radius, 1200);
  assert.equal(a.dataRadius, 3000);
});

test('beberapa --center dengan nama, dan nama bawaan bila tanpa nama', () => {
  const a = parseSiteArgs(['--center=-6.1475,106.847,Kemayoran', '--center=-6.3025,106.8951'], anchor);
  assert.equal(a.centers.length, 2);
  assert.deepEqual(a.centers[0], { lat: -6.1475, lon: 106.847, name: 'Kemayoran' });
  assert.equal(a.centers[1].name, '-6.3025,106.8951');
});

test('--radius mengubah radius dan radius data', () => {
  const a = parseSiteArgs(['--radius=1500'], anchor);
  assert.equal(a.radius, 1500);
  assert.equal(a.dataRadius, 3300);
});

test('argumen salah ditolak dengan penjelasan', () => {
  assert.throws(() => parseSiteArgs(['--center=abc,def'], anchor), /--center tidak valid/);
  assert.throws(() => parseSiteArgs(['--center=48.8,2.3,Paris'], anchor), /--center tidak valid/);
  assert.throws(() => parseSiteArgs(['--radius=50'], anchor), /--radius harus/);
  assert.throws(() => parseSiteArgs(['--radius=9000'], anchor), /--radius harus/);
  assert.throws(() => parseSiteArgs(['--hotel=1'], anchor), /Argumen tidak dikenal/);
});
