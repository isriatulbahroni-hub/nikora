// Navigasi jalan NIKORA (data murni, tanpa THREE dan tanpa DOM; diuji di hotel-navmap.test.js). Gambar dan antarmuka: hotel-navmap-ui.js.
// Peta dibangun dari data yang sama dengan dunia 3D: Lingkar dan empat lengan jalan raya (highway.js), empat gerbang (GATES), halaman drop-off hotel,
// dan rute perjalanan tiap tempat acara (journey.js). Tidak ada gambar peta terpisah, jadi peta dan dunia selalu cocok.
//
// Koordinat bingkai hotel: x ke timur, z ke selatan, utara = -z. Heading seperti vehicle.js: maju = (sin h, cos h); belok kiri = heading bertambah.
import { FORECOURT_Z, GATES, HIGHWAY_SEGMENTS, HUB, RING } from './highway.js';
import { SEGMENTS, buildJourney } from './journey.js';
import { localToWorld } from './hotel-journey-math.js';

export const WALK_SPEED = 5.2; // m/s, sama dengan SPEED berjalan di hotel-main.js
export const CAR_SPEED = 14; // m/s, kecepatan jelajah jalan raya (journey.js, bagian 'utama')
export const OFF_ROUTE = 45; // m: lebih jauh dari ini dari garis rute = rute dihitung ulang
export const ARRIVE_RADIUS = 30; // m: sedekat ini dari tujuan = tiba

/** Panjang dan lama perjalanan setelah gerbang (lorong menuju tempat acara), dari data bagian perjalanan di journey.js. */
export const JOURNEY = Object.freeze({
  length: SEGMENTS.reduce((sum, s) => sum + Math.round((s.to - s.from) * 60 * s.cruise), 0),
  minutes: SEGMENTS[SEGMENTS.length - 1].to,
});

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const segName = (id) => HIGHWAY_SEGMENTS.find((s) => s.id === id)?.name ?? 'Jalan Raya NIKORA';
const gateOf = (id) => GATES.find((g) => g.id === id);

// ---------------------------------------------------------------- jaringan jalan (garis tengah)
export const NODES = Object.freeze({
  nw: { x: RING.minX, z: RING.minZ },
  n: { x: 0, z: RING.minZ },
  ne: { x: RING.maxX, z: RING.minZ },
  e: { x: RING.maxX, z: HUB.z },
  se: { x: RING.maxX, z: RING.maxZ },
  s: { x: 0, z: RING.maxZ },
  sw: { x: RING.minX, z: RING.maxZ },
  w: { x: RING.minX, z: HUB.z },
  drop: { x: 0, z: FORECOURT_Z },
  g_villa: { x: gateOf('villa').x, z: gateOf('villa').z },
  g_hall: { x: gateOf('hall').x, z: gateOf('hall').z },
  g_royal: { x: gateOf('royal').x, z: gateOf('royal').z },
  g_masjid: { x: gateOf('masjid').x, z: gateOf('masjid').z },
});

const RING_NAME = segName('ring_n');
/** Ruas jalan: [simpul, simpul, nama jalan]. Lingkar keliling hotel, lalu empat lengan ke gerbang dan satu cabang ke halaman drop-off. */
export const EDGES = Object.freeze([
  ['nw', 'n', RING_NAME], ['n', 'ne', RING_NAME], ['ne', 'e', RING_NAME], ['e', 'se', RING_NAME],
  ['se', 's', RING_NAME], ['s', 'sw', RING_NAME], ['sw', 'w', RING_NAME], ['w', 'nw', RING_NAME],
  ['n', 'drop', segName('villa')], ['n', 'g_villa', segName('villa')],
  ['w', 'g_hall', segName('aula')], ['e', 'g_royal', segName('royal')], ['s', 'g_masjid', segName('masjid')],
].map((e) => Object.freeze(e)));

const ICONS = Object.freeze({ hotel: '\u{1F3E8}', villa: '\u{1F3E1}', hall: '\u{1F3DB}', royal: '\u{1F451}', masjid: '\u{1F54C}' });

/** Tujuan yang bisa dipilih: hotel (halaman drop-off) dan empat gerbang tempat acara. */
export const DESTINATIONS = Object.freeze([
  Object.freeze({ id: 'hotel', label: 'NIKORA Grand Hotel', short: 'Hotel', icon: ICONS.hotel, node: 'drop', x: 0, z: FORECOURT_Z, gate: null }),
  ...GATES.map((g) => Object.freeze({ id: g.id, label: g.label, short: g.label.split(' \u00b7 ')[0], icon: ICONS[g.id] ?? '\u{1F4CD}', node: `g_${g.id}`, x: g.x, z: g.z, gate: g })),
]);

/** Titik di jalan terdekat dari (x, z): { x, z, edge (indeks EDGES), t (0..1 sepanjang ruas), d (jarak ke jalan) }. */
export function snapToRoad(x, z) {
  let best = null;
  EDGES.forEach(([a, b], i) => {
    const A = NODES[a];
    const B = NODES[b];
    const dx = B.x - A.x;
    const dz = B.z - A.z;
    const len2 = dx * dx + dz * dz;
    const t = len2 ? clamp(((x - A.x) * dx + (z - A.z) * dz) / len2, 0, 1) : 0;
    const px = A.x + dx * t;
    const pz = A.z + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { x: px, z: pz, edge: i, t, d };
  });
  return best;
}

function shortest(adj, from, to) {
  const d = new Map([[from, 0]]);
  const prev = new Map();
  const todo = new Set([from]);
  const done = new Set();
  while (todo.size) {
    let u = null;
    for (const k of todo) if (u === null || d.get(k) < d.get(u)) u = k;
    todo.delete(u);
    done.add(u);
    if (u === to) break;
    for (const e of adj.get(u) ?? []) {
      if (done.has(e.to)) continue;
      const nd = d.get(u) + e.len;
      if (!d.has(e.to) || nd < d.get(e.to)) {
        d.set(e.to, nd);
        prev.set(e.to, { from: u, name: e.name });
        todo.add(e.to);
      }
    }
  }
  if (!d.has(to)) return null;
  const path = [];
  let k = to;
  while (k !== from) {
    const p = prev.get(k);
    path.unshift({ a: p.from, b: k, name: p.name });
    k = p.from;
  }
  return path;
}

const COMPASS = Object.freeze(['utara', 'timur laut', 'timur', 'tenggara', 'selatan', 'barat daya', 'barat', 'barat laut']);
/** Arah mata angin dari heading (utara = -z). */
export function compass(heading) {
  const a = (Math.atan2(Math.sin(heading), -Math.cos(heading)) + TAU) % TAU;
  return COMPASS[Math.round(a / (TAU / 8)) % 8];
}

export function formatDistance(m) {
  if (!Number.isFinite(m)) return '';
  if (m < 1000) return `${Math.max(0, m < 100 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatDuration(sec) {
  if (!Number.isFinite(sec)) return '';
  if (sec < 60) return `${Math.max(1, Math.round(sec))} dtk`;
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} mnt`;
  return `${Math.floor(m / 60)} j ${m % 60} mnt`;
}

const arrivalText = (dest) => (dest.gate
  ? `Tiba di gerbang ${dest.short}. Lanjut ${formatDistance(JOURNEY.length)} (\u00b1 ${Math.round(JOURNEY.minutes)} menit) lewat jalan perjalanan`
  : `Tiba di ${dest.label} (halaman drop-off)`);

function finishRoute(dest, legs, from, approach) {
  for (const l of legs) {
    l.len = dist(l.a, l.b);
    l.heading = Math.atan2(l.b.x - l.a.x, l.b.z - l.a.z);
  }
  const pts = [{ x: legs.length ? legs[0].a.x : from.x, z: legs.length ? legs[0].a.z : from.z, s: 0 }];
  let s = 0;
  for (const l of legs) {
    s += l.len;
    pts.push({ x: l.b.x, z: l.b.z, s });
  }
  // ruas berurutan yang namanya sama dan arahnya hampir lurus digabung jadi satu petunjuk
  const groups = [];
  for (const l of legs) {
    const g = groups[groups.length - 1];
    if (g && g.name === l.name && g.approach === l.approach && Math.abs(wrap(l.heading - g.last)) < 0.35) {
      g.len += l.len;
      g.last = l.heading;
    } else groups.push({ name: l.name, approach: l.approach, heading: l.heading, last: l.heading, len: l.len, start: l.a });
  }
  let at = 0;
  for (const g of groups) {
    g.at = at;
    at += g.len;
  }
  const total = at;
  const steps = groups.map((g, i) => {
    let icon = 'lurus';
    let text;
    if (i === 0) text = g.approach ? `Menuju ${g.name} terdekat (arah ${compass(g.heading)})` : `Ikuti ${g.name} ke arah ${compass(g.heading)}`;
    else {
      const d = wrap(g.heading - groups[i - 1].last);
      const ad = Math.abs(d);
      if (ad < 0.44) text = `Lurus terus ke ${g.name}`;
      else if (ad > 2.62) {
        icon = 'balik';
        text = `Putar balik di ${g.name}`;
      } else {
        icon = d > 0 ? 'kiri' : 'kanan';
        text = `${ad > 2.0 ? 'Belok tajam' : 'Belok'} ${d > 0 ? 'kiri' : 'kanan'} ke ${g.name}`;
      }
    }
    return { text, icon, at: g.at, length: g.len, x: g.start.x, z: g.start.z };
  });
  const end = pts[pts.length - 1];
  steps.push({ text: arrivalText(dest), icon: 'tiba', at: total, length: 0, x: end.x, z: end.z });
  return { dest, pts, total, steps, approach };
}

/**
 * Rute terpendek dari posisi `from` ({ x, z }) ke tujuan `destId` lewat jaringan jalan.
 * Mengembalikan { dest, pts [{ x, z, s }], total (m), steps [{ text, icon, at, length, x, z }], approach } atau null.
 * approach = true bila pemain jauh dari jalan: ruas pertama (garis putus-putus) menuju jalan terdekat.
 */
export function planRoute(from, destId) {
  const dest = DESTINATIONS.find((d) => d.id === destId);
  if (!dest || !Number.isFinite(from?.x) || !Number.isFinite(from?.z)) return null;
  const snap = snapToRoad(from.x, from.z);
  const adj = new Map();
  const add = (a, b, len, name) => {
    for (const [p, q] of [[a, b], [b, a]]) {
      if (!adj.has(p)) adj.set(p, []);
      adj.get(p).push({ to: q, len, name });
    }
  };
  const xy = (id) => (id === 'me' ? snap : NODES[id]);
  EDGES.forEach(([a, b, name], i) => {
    if (i === snap.edge) {
      add(a, 'me', dist(NODES[a], snap), name);
      add('me', b, dist(snap, NODES[b]), name);
    } else add(a, b, dist(NODES[a], NODES[b]), name);
  });
  const path = shortest(adj, 'me', dest.node);
  if (!path) return null;
  const approach = snap.d > 6;
  const legs = [];
  if (approach) legs.push({ a: { x: from.x, z: from.z }, b: { x: snap.x, z: snap.z }, name: EDGES[snap.edge][2], approach: true });
  for (const p of path) legs.push({ a: { x: xy(p.a).x, z: xy(p.a).z }, b: { x: xy(p.b).x, z: xy(p.b).z }, name: p.name, approach: false });
  return finishRoute(dest, legs.filter((l) => dist(l.a, l.b) > 0.01), from, approach);
}

/**
 * Posisi (x, z) terhadap rute: { s (m dari awal), off (jarak ke garis rute), step (indeks petunjuk yang sedang dijalani), remaining (sisa m), x, z (titik terdekat di rute) }.
 * Petunjuk berikutnya = route.steps[step + 1], jaraknya = steps[step + 1].at - s.
 */
export function locate(route, x, z) {
  const P = route.pts;
  if (P.length < 2) return { s: 0, off: Math.hypot(x - P[0].x, z - P[0].z), step: 0, remaining: 0, x: P[0].x, z: P[0].z };
  let best = null;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i];
    const b = P[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    const t = len2 ? clamp(((x - a.x) * dx + (z - a.z) * dz) / len2, 0, 1) : 0;
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (!best || d < best.off) best = { off: d, s: a.s + Math.sqrt(len2) * t, x: px, z: pz };
  }
  let step = 0;
  for (let i = 0; i < route.steps.length - 1; i++) if (best.s >= route.steps[i].at - 0.01) step = i;
  return { ...best, step, remaining: Math.max(0, route.total - best.s) };
}

const corridorCache = new Map();
/**
 * Garis tengah lorong perjalanan di luar gerbang `id` (villa, hall, royal, masjid) dalam koordinat dunia hotel, dicuplik tiap `every` simpul rute (24 m).
 * Rute dibangun dari journey.js dan dipasang di gerbang persis seperti hotel-journey.js (hotel-journey-math.js localToWorld).
 */
export function corridorPoints(id, every = 12) {
  const key = `${id}:${every}`;
  if (corridorCache.has(key)) return corridorCache.get(key);
  const g = gateOf(id);
  if (!g) return null;
  const j = buildJourney(id);
  const out = [];
  for (let i = 0; i < j.n; i += every) out.push(localToWorld(g, j.xs[i], j.zs[i]));
  out.push(localToWorld(g, j.xs[j.n - 1], j.zs[j.n - 1]));
  corridorCache.set(key, out);
  return out;
}
