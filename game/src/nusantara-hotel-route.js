// Nusantara: jaringan jalan hotel + jalan OSM dan pencari rute (murni hitungan, tanpa THREE dan tanpa DOM; dites di nusantara-hotel-route.test.js).
// Satuan meter. Sumbu dunia Nusantara: +x timur, +z selatan (sama dengan bingkai hotel di highway.js).
// Tujuan modul ini: jalan hotel tidak boleh buntu di tengah peta. Ruas yang menunjuk simpul yang tidak ada langsung gagal (bukan diam-diam terpotong),
// dan deadEnds()/unreachable() menunjukkan simpul tujuan yang belum tersambung ke jalan lain.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- bingkai hotel -> dunia
/**
 * Bingkai hotel: titik (cx, cz) di bingkai hotel jatuh di (x, z) dunia, lalu seluruh hotel diputar `yaw` radian di bidang x–z
 * (yaw = 0: hotel sejajar sumbu dunia; yaw positif memutar +x menuju +z, yaitu searah jarum jam di peta dengan utara di atas).
 */
export function makeFrame({ x, z, yaw = 0, cx = 0, cz = 0 }) {
  return Object.freeze({ x, z, yaw, cx, cz, cos: Math.cos(yaw), sin: Math.sin(yaw) });
}

export function hotelToWorld(frame, hx, hz) {
  const dx = hx - frame.cx;
  const dz = hz - frame.cz;
  return { x: frame.x + dx * frame.cos - dz * frame.sin, z: frame.z + dx * frame.sin + dz * frame.cos };
}

export function worldToHotel(frame, wx, wz) {
  const dx = wx - frame.x;
  const dz = wz - frame.z;
  return { x: frame.cx + dx * frame.cos + dz * frame.sin, z: frame.cz - dx * frame.sin + dz * frame.cos };
}

// ---------------------------------------------------------------- jaringan
/**
 * Gabungkan jalan hotel dan jalan OSM jadi satu jaringan.
 * nodes / osmNodes: { id: { x, z } } (dunia). edges: [[a, b, nama]] jalan hotel. links: [[a, b, nama]] jalan penghubung hotel <-> OSM.
 * Melempar galat bila ada ruas yang menunjuk simpul yang tidak ada, supaya jalan tidak terpotong tanpa disadari.
 */
export function buildNetwork({ nodes, edges, osmNodes = {}, links = [] }) {
  const all = { ...osmNodes, ...nodes };
  const list = [...edges, ...links].map(([a, b, name]) => {
    if (!all[a]) throw new Error(`Ruas "${name}" menunjuk simpul tidak dikenal: ${a}`);
    if (!all[b]) throw new Error(`Ruas "${name}" menunjuk simpul tidak dikenal: ${b}`);
    return Object.freeze([a, b, name]);
  });
  return Object.freeze({ nodes: Object.freeze(all), edges: Object.freeze(list) });
}

function adjacency(network) {
  const adj = new Map();
  for (const id of Object.keys(network.nodes)) adj.set(id, []);
  for (const [a, b, name] of network.edges) {
    const len = dist(network.nodes[a], network.nodes[b]);
    adj.get(a).push({ to: b, len, name });
    adj.get(b).push({ to: a, len, name });
  }
  return adj;
}

/** Simpul di `ids` yang hanya punya satu ruas atau kurang = jalan buntu (jalan terpotong di ujungnya). */
export function deadEnds(network, ids) {
  const adj = adjacency(network);
  return ids.filter((id) => (adj.get(id)?.length ?? 0) <= 1);
}

/** Simpul di `ids` yang tidak bisa dicapai dari `fromId` lewat jalan mana pun. */
export function unreachable(network, fromId, ids) {
  const adj = adjacency(network);
  const seen = new Set([fromId]);
  const todo = [fromId];
  while (todo.length) {
    const u = todo.pop();
    for (const e of adj.get(u) ?? []) {
      if (!seen.has(e.to)) {
        seen.add(e.to);
        todo.push(e.to);
      }
    }
  }
  return ids.filter((id) => !seen.has(id));
}

/** Titik di jalan terdekat dari (x, z): { x, z, edge (indeks edges), t (0..1), d (jarak) }, atau null bila jaringan kosong. */
export function snapToNetwork(network, x, z) {
  let best = null;
  network.edges.forEach(([a, b], i) => {
    const A = network.nodes[a];
    const B = network.nodes[b];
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

/**
 * Rute terpendek dari posisi `from` ({ x, z }, dunia) ke simpul `toId`.
 * Mengembalikan { legs [{ a, b, name, len, approach }], pts [{ x, z, s }], total (m), approach } atau null bila tujuan tidak dikenal / tidak terjangkau.
 * approach = true bila `from` lebih dari 2 m dari jalan: ruas pertama menuju jalan terdekat.
 */
export function planRoute(network, from, toId) {
  if (!network.nodes[toId] || !Number.isFinite(from?.x) || !Number.isFinite(from?.z)) return null;
  const snap = snapToNetwork(network, from.x, from.z);
  if (!snap) return null;
  const adj = adjacency(network);
  adj.set('me', []);
  const link = (p, q, len, name) => {
    adj.get(p).push({ to: q, len, name });
    adj.get(q).push({ to: p, len, name });
  };
  network.edges.forEach(([a, b, name], i) => {
    if (i !== snap.edge) return;
    // ruas yang dipotong di titik pemain: dua potongan yang bertemu di 'me'
    adj.get(a).splice(adj.get(a).findIndex((e) => e.to === b && e.name === name), 1);
    adj.get(b).splice(adj.get(b).findIndex((e) => e.to === a && e.name === name), 1);
    link(a, 'me', dist(network.nodes[a], snap), name);
    link('me', b, dist(snap, network.nodes[b]), name);
  });
  const path = shortest(adj, 'me', toId);
  if (!path) return null;
  const xy = (id) => (id === 'me' ? snap : network.nodes[id]);
  const approach = snap.d > 2;
  const legs = [];
  if (approach) legs.push({ a: { x: from.x, z: from.z }, b: { x: snap.x, z: snap.z }, name: 'menuju jalan', approach: true });
  for (const p of path) legs.push({ a: { x: xy(p.a).x, z: xy(p.a).z }, b: { x: xy(p.b).x, z: xy(p.b).z }, name: p.name, approach: false });
  const kept = legs.filter((l) => dist(l.a, l.b) > 0.01).map((l) => ({ ...l, len: dist(l.a, l.b) }));
  const first = kept.length ? kept[0].a : { x: from.x, z: from.z };
  const pts = [{ x: first.x, z: first.z, s: 0 }];
  let s = 0;
  for (const l of kept) {
    s += l.len;
    pts.push({ x: l.b.x, z: l.b.z, s });
  }
  return { legs: kept, pts, total: s, approach };
}

/** Jumlah sambungan antar-ruas rute yang titik akhir ruas sebelumnya berbeda dari titik awal ruas berikutnya lebih dari `tol` m (0 = rute utuh). */
export function routeGaps(route, tol = 0.05) {
  let gaps = 0;
  for (let i = 1; i < route.legs.length; i++) if (dist(route.legs[i - 1].b, route.legs[i].a) > tol) gaps++;
  return gaps;
}
