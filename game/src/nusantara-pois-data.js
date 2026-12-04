// Nusantara: data tempat NYATA Jakarta (OpenStreetMap) -> posisi dunia + tabrakan. Murni hitungan (tanpa Three.js),
// dites dengan node --test. Berkas data dibuat oleh tools/fetch-jakarta-pois.mjs lewat GitHub Actions.
// Nama dan posisi semuanya dari data; hanya warna merek dan bentuk model yang buatan.

// kind: bentuk model di nusantara-pois.js. collider: bentuk tabrakan lokal (sumbu dunia, tanpa putaran).
// Kategori toko (lihat STOREFRONTS di nusantara-storefronts-data.js) digambar sebagai papan toko di dinding bangunan, bukan tiang:
// tabrakannya ikut bangunan peta (atau toko berdiri sendiri di nusantara-storefronts.js), jadi collider = null di sini.
export const CATEGORIES = {
  alfamart: { label: 'Alfamart', kind: 'pin', color: 0xe30613, collider: null },
  indomaret: { label: 'Indomaret', kind: 'pin', color: 0x0b4ea2, collider: null },
  alfamidi: { label: 'Alfamidi', kind: 'pin', color: 0xf4b400, collider: null },
  minimarket: { label: 'Minimarket', kind: 'pin', color: 0x2e9e5b, collider: null },
  supermarket: { label: 'Supermarket', kind: 'pin', color: 0x8e44ad, collider: null },
  apotek: { label: 'Apotek', kind: 'pin', color: 0x1fa35c, collider: null },
  bank: { label: 'Bank', kind: 'pin', color: 0x1b4f9c, collider: null },
  atm: { label: 'ATM', kind: 'pin', color: 0x0f7ea8, collider: { type: 'circle', r: 0.3 } },
  makan: { label: 'Makanan cepat saji', kind: 'pin', color: 0xf08a00, collider: null },
  bangunan: { label: 'Toko bangunan', kind: 'pin', color: 0xe8841a, collider: null },
  kafe: { label: 'Kafe', kind: 'pin', color: 0x6f4e37, collider: null },
  restoran: { label: 'Restoran', kind: 'pin', color: 0xb23a2e, collider: null },
  rs: { label: 'Rumah sakit', kind: 'pin', color: 0xd91f4c, collider: { type: 'circle', r: 0.3 } },
  pasar: { label: 'Pasar', kind: 'pin', color: 0x8b5a2b, collider: { type: 'circle', r: 0.3 } },
  mall: { label: 'Mal', kind: 'pin', color: 0x6c5ce7, collider: { type: 'circle', r: 0.3 } },
  spbu: { label: 'SPBU', kind: 'spbu', color: 0xd01f2e, collider: { type: 'box', hw: 4, hd: 3 } },
  halte: { label: 'Halte bus', kind: 'halte', color: 0x00a0c6, collider: { type: 'box', hw: 2.6, hd: 1.1 } },
  lampu: { label: 'Lampu lalu lintas', kind: 'lampu', color: 0x333333, collider: { type: 'circle', r: 0.25 } },
};

// json = isi jakarta-pois.json. Rekaman tak valid dibuang dan dihitung; kosong sama sekali = galat (bukan data palsu).
export function parsePois(json) {
  if (!json || !Array.isArray(json.pois)) throw new Error('Data POI tidak valid: tidak ada daftar pois');
  const pois = [];
  let skipped = 0;
  for (const p of json.pois) {
    const ok = p && CATEGORIES[p.c] && Number.isFinite(p.la) && Number.isFinite(p.lo) && Math.abs(p.la) <= 90 && Math.abs(p.lo) <= 180;
    if (ok) pois.push({ id: String(p.id), cat: p.c, name: p.n || '', brand: p.b || '', lat: p.la, lon: p.lo });
    else skipped++;
  }
  if (!pois.length) throw new Error('Data POI kosong');
  return { pois, skipped, meta: json.meta || null };
}

// latLonToWorld = geo.latLonToWorld.bind(geo).
export function computePoiPoses(pois, latLonToWorld) {
  return pois.map((p) => {
    const { x, z } = latLonToWorld(p.lat, p.lon);
    return { poi: p, x, z };
  });
}

export function hitsPoiCollider(pose, px, pz, radius = 0) {
  const c = CATEGORIES[pose.poi.cat].collider;
  if (!c) return false;
  const dx = px - pose.x;
  const dz = pz - pose.z;
  if (c.type === 'circle') {
    const rr = c.r + radius;
    return dx * dx + dz * dz < rr * rr;
  }
  return Math.abs(dx) < c.hw + radius && Math.abs(dz) < c.hd + radius;
}

// Indeks sel (grid) supaya pencarian dekat tetap cepat walau tempatnya ribuan.
export function createPoiIndex(poses, cell = 64) {
  const grid = new Map();
  const key = (cx, cz) => `${cx},${cz}`;
  for (const pose of poses) {
    const k = key(Math.floor(pose.x / cell), Math.floor(pose.z / cell));
    const list = grid.get(k);
    if (list) list.push(pose);
    else grid.set(k, [pose]);
  }
  function near(x, z, r) {
    const out = [];
    const c0 = Math.floor((x - r) / cell);
    const c1 = Math.floor((x + r) / cell);
    const d0 = Math.floor((z - r) / cell);
    const d1 = Math.floor((z + r) / cell);
    for (let cx = c0; cx <= c1; cx++) {
      for (let cz = d0; cz <= d1; cz++) {
        const list = grid.get(key(cx, cz));
        if (!list) continue;
        for (const pose of list) {
          const dx = pose.x - x;
          const dz = pose.z - z;
          if (dx * dx + dz * dz <= r * r) out.push(pose);
        }
      }
    }
    return out;
  }
  return {
    near,
    blocks(px, pz, radius = 0) {
      for (const pose of near(px, pz, 8 + radius)) if (hitsPoiCollider(pose, px, pz, radius)) return true;
      return false;
    },
    // count tempat terdekat dalam jarak max (m), terurut dari yang terdekat. filter opsional (pose) => boolean.
    nearest(x, z, max, count = 3, filter = null) {
      return near(x, z, max)
        .filter((p) => !filter || filter(p))
        .map((p) => ({ pose: p, d: Math.hypot(p.x - x, p.z - z) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, count);
    },
  };
}

export function countByCategory(pois) {
  const counts = {};
  for (const p of pois) counts[p.cat] = (counts[p.cat] || 0) + 1;
  return counts;
}

// Fase lampu lalu lintas: siklus hijau 25 dtk, kuning 3 dtk, merah 32 dtk. SIMULASI (data OSM hanya memuat posisi lampu).
// Fase tiap lampu digeser dari id supaya persimpangan tidak serempak. Mengembalikan 'green' | 'yellow' | 'red'.
export const SIGNAL_CYCLE = { green: 25, yellow: 3, red: 32 };
export function signalState(id, tSec) {
  const total = SIGNAL_CYCLE.green + SIGNAL_CYCLE.yellow + SIGNAL_CYCLE.red;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const t = (((tSec + (h % total)) % total) + total) % total;
  if (t < SIGNAL_CYCLE.green) return 'green';
  if (t < SIGNAL_CYCLE.green + SIGNAL_CYCLE.yellow) return 'yellow';
  return 'red';
}
