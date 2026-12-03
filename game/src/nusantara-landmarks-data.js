// Nusantara: data landmark Jakarta + tabrakan. Murni hitungan (tanpa Three.js) supaya bisa dites dengan node --test.
// Satuan lokal landmark = meter, pusat = titik lat/lon. Sumbu lokal: +x timur, +z selatan (sama dengan dunia Three-geo-play).
// yawDeg memutar model dan kotak tabrakan di sumbu Y (arah putar Three.js: +x lokal menuju -z dunia).
//
// STATUS KOORDINAT: verified=true berarti sudah dicocokkan dengan sumber publik (lihat 'source').
// verified=false = perkiraan dari pengetahuan umum, BELUM dicek ke OSM/Nominatim (butuh akses internet).
// Cek lalu ubah satu baris di tabel ini; model dan tabrakan mengikuti otomatis.

export const LANDMARKS = [
  {
    id: 'monas',
    name: 'Monumen Nasional (Monas)',
    lat: -6.17526,
    lon: 106.82766,
    yawDeg: 0,
    verified: true,
    source: 'koordinat monumen dari jurnal Ubhara Jaya 2025; cocok dengan OpenStreetMap way/1159084257',
    colliders: [{ type: 'box', x: 0, z: 0, hw: 22.5, hd: 22.5 }],
  },
  {
    id: 'tugu-selamat-datang',
    name: 'Tugu Selamat Datang (Bundaran HI)',
    lat: -6.19498,
    lon: 106.82307,
    yawDeg: 0,
    verified: true,
    source: 'OpenStreetMap node/318076752',
    colliders: [{ type: 'circle', x: 0, z: 0, r: 3 }],
  },
  {
    id: 'istana-merdeka',
    name: 'Istana Merdeka',
    lat: -6.1701524,
    lon: 106.824157,
    yawDeg: 0, // menghadap selatan (+z) ke Lapangan Merdeka; arah belum dicek
    verified: true,
    source: 'OpenStreetMap way/28703056 (hasil pencarian Nominatim)',
    colliders: [
      { type: 'box', x: 0, z: 0, hw: 32, hd: 38.5 },
      { type: 'box', x: 0, z: 42.5, hw: 24, hd: 5 },
    ],
  },
  {
    id: 'istiqlal',
    name: 'Masjid Istiqlal',
    lat: -6.17026,
    lon: 106.8312,
    yawDeg: 0, // arah bangunan belum dicek
    verified: true,
    source: 'OpenStreetMap relation/9627236 (pusat area)',
    colliders: [
      { type: 'box', x: 0, z: 0, hw: 60, hd: 45 },
      { type: 'box', x: 68, z: 52, hw: 3.5, hd: 3.5 },
    ],
  },
  {
    id: 'katedral',
    name: 'Gereja Katedral Jakarta',
    lat: -6.16919,
    lon: 106.83325,
    yawDeg: 0, // arah bangunan belum dicek
    verified: true,
    source: 'OpenStreetMap way/97196698 (pusat bangunan)',
    colliders: [{ type: 'box', x: 0, z: 0, hw: 14, hd: 29 }],
  },
  {
    id: 'gambir',
    name: 'Stasiun Gambir',
    lat: -6.17666,
    lon: 106.83065,
    yawDeg: 0, // arah bangunan belum dicek
    verified: true,
    source: 'OpenStreetMap node/4891132084',
    colliders: [{ type: 'box', x: 0, z: 0, hw: 35, hd: 11 }],
  },
];

function reachOf(def) {
  let r = 0;
  for (const c of def.colliders) {
    const own = c.type === 'circle' ? c.r : Math.hypot(c.hw, c.hd);
    r = Math.max(r, Math.hypot(c.x, c.z) + own);
  }
  return r;
}

// Posisi dunia tiap landmark. latLonToWorld = geo.latLonToWorld.bind(geo).
export function computePoses(defs, latLonToWorld) {
  return defs.map((def) => {
    const { x, z } = latLonToWorld(def.lat, def.lon);
    const yaw = (def.yawDeg * Math.PI) / 180;
    return { def, x, z, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw), reach: reachOf(def) };
  });
}

// Apakah lingkaran pemain (px, pz, radius) menyentuh satu bentuk tabrakan landmark.
export function hitsCollider(pose, c, px, pz, radius = 0) {
  const dx = px - pose.x;
  const dz = pz - pose.z;
  const lx = dx * pose.cos - dz * pose.sin;
  const lz = dx * pose.sin + dz * pose.cos;
  if (c.type === 'circle') {
    const ex = lx - c.x;
    const ez = lz - c.z;
    const rr = c.r + radius;
    return ex * ex + ez * ez < rr * rr;
  }
  return Math.abs(lx - c.x) < c.hw + radius && Math.abs(lz - c.z) < c.hd + radius;
}

export function createCollisionIndex(poses) {
  return {
    blocks(px, pz, radius = 0) {
      for (const p of poses) {
        const dx = px - p.x;
        const dz = pz - p.z;
        const lim = p.reach + radius;
        if (dx * dx + dz * dz > lim * lim) continue; // jauh: lewati tanpa memeriksa bentuk
        for (const c of p.def.colliders) if (hitsCollider(p, c, px, pz, radius)) return true;
      }
      return false;
    },
  };
}
