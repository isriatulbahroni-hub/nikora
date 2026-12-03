import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANDMARKS, computePoses, createCollisionIndex, hitsCollider } from './nusantara-landmarks-data.js';

// Proyeksi datar kasar di sekitar titik asal Nusantara (cukup untuk menguji tanda sumbu dan skala).
const ORIGIN = { lat: -6.1877, lon: 106.823 };
const toWorld = (lat, lon) => ({
  x: (lon - ORIGIN.lon) * 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180),
  z: -(lat - ORIGIN.lat) * 110574, // utara = -Z
});

test('semua landmark ada di Jakarta pusat dan lengkap datanya', () => {
  const ids = new Set();
  for (const d of LANDMARKS) {
    assert.ok(!ids.has(d.id), `id ganda ${d.id}`);
    ids.add(d.id);
    assert.ok(d.lat < -6.1 && d.lat > -6.25, `${d.id}: lintang di luar Jakarta pusat`);
    assert.ok(d.lon > 106.78 && d.lon < 106.88, `${d.id}: bujur di luar Jakarta pusat`);
    assert.ok(d.colliders.length > 0, `${d.id}: tanpa tabrakan`);
    assert.equal(typeof d.verified, 'boolean');
    assert.ok(d.source.length > 0);
  }
  for (const wajib of ['monas', 'tugu-selamat-datang', 'istana-merdeka', 'istiqlal', 'katedral', 'gambir']) {
    assert.ok(ids.has(wajib), `landmark ${wajib} belum ada`);
  }
});

test('Monas dan Tugu Selamat Datang bertanda terverifikasi, sisanya jujur belum', () => {
  const v = Object.fromEntries(LANDMARKS.map((d) => [d.id, d.verified]));
  assert.equal(v.monas, true);
  assert.equal(v['tugu-selamat-datang'], true);
  assert.equal(v.istiqlal, false);
});

test('posisi dunia: Monas di timur laut titik asal (x positif, z negatif) sekitar 1,4 km utara', () => {
  const monas = computePoses(LANDMARKS, toWorld).find((p) => p.def.id === 'monas');
  assert.ok(Math.abs(monas.x - 516) < 10, `x=${monas.x}`);
  assert.ok(Math.abs(monas.z + 1375) < 10, `z=${monas.z}`);
});

test('kotak tabrakan tanpa putaran, dengan radius pemain', () => {
  const pose = { x: 100, z: 200, yaw: 0, cos: 1, sin: 0 };
  const box = { type: 'box', x: 0, z: 0, hw: 10, hd: 5 };
  assert.equal(hitsCollider(pose, box, 100, 200), true);
  assert.equal(hitsCollider(pose, box, 109, 200), true);
  assert.equal(hitsCollider(pose, box, 111, 200), false);
  assert.equal(hitsCollider(pose, box, 111, 200, 2), true); // radius pemain melebarkan kotak
  assert.equal(hitsCollider(pose, box, 100, 206), false);
});

test('kotak tabrakan berputar 90 derajat mengikuti arah putar Three.js (+x lokal -> -z dunia)', () => {
  const yaw = Math.PI / 2;
  const pose = { x: 0, z: 0, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw) };
  const box = { type: 'box', x: 0, z: 0, hw: 10, hd: 2 };
  assert.equal(hitsCollider(pose, box, 0, 8), true); // sisi panjang kini memanjang di sumbu z
  assert.equal(hitsCollider(pose, box, 0, -8), true);
  assert.equal(hitsCollider(pose, box, 8, 0), false);
  // bentuk dengan offset lokal (+10, 0) harus jatuh di dunia (0, -10)
  const offset = { type: 'box', x: 10, z: 0, hw: 1, hd: 1 };
  assert.equal(hitsCollider(pose, offset, 0, -10), true);
  assert.equal(hitsCollider(pose, offset, 0, 10), false);
});

test('lingkaran tabrakan', () => {
  const pose = { x: 0, z: 0, yaw: 0, cos: 1, sin: 0 };
  const c = { type: 'circle', x: 0, z: 0, r: 3 };
  assert.equal(hitsCollider(pose, c, 2.9, 0), true);
  assert.equal(hitsCollider(pose, c, 3.2, 0), false);
  assert.equal(hitsCollider(pose, c, 3.2, 0, 0.45), true);
});

test('indeks tabrakan: pusat tiap landmark terhalang, tanah terbuka bebas', () => {
  const poses = computePoses(LANDMARKS, toWorld);
  const index = createCollisionIndex(poses);
  for (const p of poses) assert.equal(index.blocks(p.x, p.z), true, `${p.def.id} tidak menghalangi di pusatnya`);
  assert.equal(index.blocks(0, 0), false); // titik asal Sarinah-Thamrin
  assert.equal(index.blocks(5000, 5000), false);
  const monas = poses.find((p) => p.def.id === 'monas');
  assert.equal(index.blocks(monas.x + 22, monas.z), true); // di tepi pelataran (setengah sisi 22,5)
  assert.equal(index.blocks(monas.x + 24, monas.z), false);
  assert.equal(index.blocks(monas.x + 24, monas.z, 0.45), false); // 24 > 22,5 + 0,45
  assert.equal(index.blocks(monas.x + 22.8, monas.z, 0.45), true);
});

test('landmark tidak saling bertumpuk (pusat berjarak > 150 m)', () => {
  const poses = computePoses(LANDMARKS, toWorld);
  for (let i = 0; i < poses.length; i++) {
    for (let j = i + 1; j < poses.length; j++) {
      const d = Math.hypot(poses[i].x - poses[j].x, poses[i].z - poses[j].z);
      assert.ok(d > 150, `${poses[i].def.id} dan ${poses[j].def.id} hanya ${d.toFixed(0)} m`);
    }
  }
});
