import test from 'node:test';
import assert from 'node:assert/strict';
import { DESTINATIONS, planRoute as hotelPlan } from './hotel-navmap.js';
import { FORECOURT_Z } from './highway.js';
import { planRoute, routeGaps, unreachable } from './nusantara-hotel-route.js';
import { HOTEL_ANCHOR, createHotelNetwork, parseHotelParam } from './nusantara-hotel.js';

// Pengganti geo.latLonToWorld: meter dari titik acuan, +x timur, +z selatan.
const latLonToWorld = (lat, lon) => ({ x: (lon - 106.84) * 111320 * Math.cos((6.12 * Math.PI) / 180), z: -(lat + 6.12) * 110574 });

const withOsm = (anchor) => {
  const bare = createHotelNetwork(latLonToWorld, anchor);
  const osmNodes = {};
  const links = [];
  for (const g of bare.gateNodes) {
    const p = bare.network.nodes[g];
    osmNodes[`o_${g}`] = { x: p.x + 80, z: p.z };
    links.push([g, `o_${g}`, 'Jalan penghubung']);
  }
  const ring = bare.gateNodes.map((g) => `o_${g}`);
  ring.forEach((id, i) => links.push([id, ring[(i + 1) % ring.length], 'Jalan OSM']));
  return createHotelNetwork(latLonToWorld, anchor, { nodes: osmNodes, links });
};

test('?hotel= dibaca; nilai rusak atau di luar Indonesia memakai jangkar bawaan', () => {
  assert.equal(parseHotelParam('', HOTEL_ANCHOR), HOTEL_ANCHOR);
  const a = parseHotelParam('?hotel=-6.12,106.84,30');
  assert.deepEqual([a.lat, a.lon, a.yawDeg], [-6.12, 106.84, 30]);
  assert.equal(parseHotelParam('?hotel=abc'), HOTEL_ANCHOR);
  assert.equal(parseHotelParam('?hotel=48.8,2.3,0'), HOTEL_ANCHOR);
});

test('tanpa jalan OSM, keempat gerbang dilaporkan jalan buntu (celah diketahui, tidak tersembunyi)', () => {
  const h = createHotelNetwork(latLonToWorld);
  assert.deepEqual([...h.deadEnds].sort(), ['g_hall', 'g_masjid', 'g_royal', 'g_villa']);
});

test('dengan jalan penghubung ke OSM: tidak ada jalan buntu, semua simpul terjangkau, semua rute utuh', () => {
  for (const yawDeg of [0, 37, -120]) {
    const h = withOsm({ ...HOTEL_ANCHOR, yawDeg });
    assert.deepEqual(h.deadEnds, []);
    assert.deepEqual(unreachable(h.network, 'drop', Object.keys(h.network.nodes)), []);
    const from = h.toWorld(0, FORECOURT_Z);
    for (const d of DESTINATIONS) {
      const r = planRoute(h.network, from, d.node);
      assert.ok(r, `rute ke ${d.id}`);
      assert.equal(routeGaps(r), 0, `rute ke ${d.id} utuh`);
    }
  }
});

test('panjang rute di Nusantara sama dengan peta navigasi hotel (rotasi tidak mengubah jarak)', () => {
  for (const yawDeg of [0, 37]) {
    const h = withOsm({ ...HOTEL_ANCHOR, yawDeg });
    const from = h.toWorld(0, FORECOURT_Z);
    for (const d of DESTINATIONS) {
      const world = planRoute(h.network, from, d.node);
      const hotel = hotelPlan({ x: 0, z: FORECOURT_Z }, d.id);
      assert.ok(Math.abs(world.total - hotel.total) < 1, `${d.id}: ${world.total} vs ${hotel.total}`);
    }
  }
});
