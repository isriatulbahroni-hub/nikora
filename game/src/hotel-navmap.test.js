import test from 'node:test';
import assert from 'node:assert/strict';
import { GATES, onHighway } from './highway.js';
import { ARRIVE_RADIUS, DESTINATIONS, JOURNEY, OFF_ROUTE, compass, corridorPoints, formatDistance, formatDuration, locate, planRoute, snapToRoad } from './hotel-navmap.js';

const DROP = { x: 0, z: 380 };

test('tujuan: hotel dan empat gerbang, tiap gerbang punya nama pendek dan penanda', () => {
  assert.equal(DESTINATIONS.length, 5);
  assert.equal(DESTINATIONS[0].id, 'hotel');
  for (const g of GATES) {
    const d = DESTINATIONS.find((x) => x.id === g.id);
    assert.ok(d, g.id);
    assert.equal(d.x, g.x);
    assert.equal(d.z, g.z);
    assert.ok(d.short.length > 0 && d.icon.length > 0, g.id);
  }
});

test('rute dari drop-off ke tiap tujuan berakhir di tujuan dan seluruhnya di atas aspal', () => {
  for (const d of DESTINATIONS) {
    const r = planRoute(DROP, d.id);
    assert.ok(r, d.id);
    const end = r.pts[r.pts.length - 1];
    assert.ok(Math.hypot(end.x - d.x, end.z - d.z) < 0.5, `${d.id} berakhir di tujuan`);
    for (const p of r.pts) assert.ok(onHighway(p.x, p.z, 2), `${d.id} titik ${p.x},${p.z} di aspal`);
    assert.equal(r.steps[r.steps.length - 1].icon, 'tiba', d.id);
  }
});

test('rute terpendek: dari gerbang Aula ke gerbang Royal lewat sisi utara Lingkar (1288 m)', () => {
  const hall = GATES.find((g) => g.id === 'hall');
  const r = planRoute({ x: hall.x, z: hall.z }, 'royal');
  assert.ok(Math.abs(r.total - 1288) < 1, `total ${r.total}`);
});

test('petunjuk belok: hotel ke Royal = kanan, kanan, lalu kiri ke lengan Royal', () => {
  const r = planRoute(DROP, 'royal');
  assert.equal(r.steps.length, 5);
  assert.match(r.steps[0].text, /^Ikuti Jalan Raya NIKORA · Arah Villa ke arah utara$/);
  assert.equal(r.steps[1].icon, 'kanan');
  assert.match(r.steps[1].text, /^Belok kanan ke Lingkar NIKORA$/);
  assert.equal(r.steps[2].icon, 'kanan');
  assert.equal(r.steps[3].icon, 'kiri');
  assert.match(r.steps[3].text, /Arah Royal$/);
  assert.match(r.steps[4].text, /^Tiba di gerbang /);
  assert.ok(r.steps[4].text.includes(formatDistance(JOURNEY.length)));
  for (let i = 1; i < r.steps.length; i++) assert.ok(r.steps[i].at >= r.steps[i - 1].at, 'jarak petunjuk naik');
});

test('pemain jauh dari jalan: ruas pertama menuju jalan terdekat (approach)', () => {
  const r = planRoute({ x: 0, z: 430 }, 'villa');
  assert.equal(r.approach, true);
  assert.match(r.steps[0].text, /^Menuju /);
  assert.ok(r.total > 50);
});

test('locate: awal rute, tengah, ujung, dan jauh dari rute', () => {
  const r = planRoute(DROP, 'royal');
  const a = locate(r, DROP.x, DROP.z);
  assert.ok(a.s < 1 && a.step === 0 && a.off < 1);
  const mid = r.pts[2];
  const m = locate(r, mid.x, mid.z);
  assert.ok(Math.abs(m.s - mid.s) < 1, 'tengah');
  assert.ok(m.step >= 1);
  const end = r.pts[r.pts.length - 1];
  const e = locate(r, end.x, end.z);
  assert.ok(e.remaining < 1 && e.remaining < ARRIVE_RADIUS);
  const far = locate(r, 0, 900);
  assert.ok(far.off > OFF_ROUTE, `off ${far.off}`);
});

test('snapToRoad: titik di jalan jaraknya nol', () => {
  const p = snapToRoad(-300, 448);
  assert.ok(p.d < 1e-9);
  assert.equal(p.x, -300);
});

test('arah mata angin: utara = -z', () => {
  assert.equal(compass(Math.PI), 'utara');
  assert.equal(compass(Math.PI / 2), 'timur');
  assert.equal(compass(0), 'selatan');
  assert.equal(compass(-Math.PI / 2), 'barat');
});

test('format jarak dan waktu dalam bahasa Indonesia', () => {
  assert.equal(formatDistance(250), '250 m');
  assert.equal(formatDistance(1288), '1,3 km');
  assert.equal(formatDuration(30), '30 dtk');
  assert.equal(formatDuration(90), '2 mnt');
  assert.equal(formatDuration(3900), '1 j 5 mnt');
});

test('lorong perjalanan: garis tengah dimulai di gerbang dan panjangnya masuk akal', () => {
  const g = GATES.find((x) => x.id === 'villa');
  const pts = corridorPoints('villa');
  assert.ok(pts.length > 100);
  assert.ok(Math.hypot(pts[0].x - g.x, pts[0].z - g.z) < 1e-6);
  assert.equal(corridorPoints('tidak-ada'), null);
});
