// Nusantara: mencari letak hotel NIKORA yang tidak menimpa bangunan dan air OSM (murni hitungan, tanpa THREE/DOM/jaringan; dites di nusantara-hotel-site.test.js).
// Dipakai tools/find-hotel-site.mjs. Proyeksi lokal sederhana (meter dari satu titik acuan, +x timur, +z selatan), cukup teliti untuk beberapa km.
// Batas yang diketahui: pulau di dalam danau (peran "inner" relasi) diabaikan; laut dinilai dari arah garis pantai OSM (laut di sisi kanan);
// pohon, jalan lain, dan tinggi tanah tidak diperiksa.
import { hotelToWorld, makeFrame } from './nusantara-hotel-route.js';

const RAD = Math.PI / 180;

export function makeProjection(lat0, lon0) {
  const k = Math.cos(lat0 * RAD);
  return {
    toWorld: (lat, lon) => ({ x: (lon - lon0) * 111320 * k, z: -(lat - lat0) * 110574 }),
    toLatLon: (x, z) => ({ lat: lat0 - z / 110574, lon: lon0 + x / (111320 * k) }),
  };
}

/** Kueri Overpass: bangunan, air, dan garis pantai di sekitar titik; garis pantai diambil lebih luas supaya sisi laut tetap bisa dinilai. */
export function buildSiteQuery(lat, lon, radius, coastRadius = radius + 1500) {
  return `[out:json][timeout:180];
(
  way["building"](around:${radius},${lat},${lon});
  way["natural"="water"](around:${radius},${lat},${lon});
  way["landuse"~"^(reservoir|basin)$"](around:${radius},${lat},${lon});
  way["waterway"="riverbank"](around:${radius},${lat},${lon});
  relation["natural"="water"](around:${radius},${lat},${lon});
  way["natural"="coastline"](around:${coastRadius},${lat},${lon});
);
out geom;`;
}

// ---------------------------------------------------------------- geometri
const bboxOf = (pts) => {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
};
export const makePoly = (pts) => ({ pts, ...bboxOf(pts) });
const bboxOverlap = (a, b) => a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ;

export function pointInPoly(x, z, poly) {
  if (x < poly.minX || x > poly.maxX || z < poly.minZ || z > poly.maxZ) return false;
  const p = poly.pts;
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i];
    const [xj, zj] = p[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const cross = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
function segmentsCross(a, b, c, d) {
  const d1 = cross(c[0], c[1], d[0], d[1], a[0], a[1]);
  const d2 = cross(c[0], c[1], d[0], d[1], b[0], b[1]);
  const d3 = cross(a[0], a[1], b[0], b[1], c[0], c[1]);
  const d4 = cross(a[0], a[1], b[0], b[1], d[0], d[1]);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}

/** Dua poligon sederhana bersinggungan/bertumpuk: ada sisi yang bersilang, atau satu berada di dalam yang lain. */
export function polygonsIntersect(A, B) {
  if (!bboxOverlap(A, B)) return false;
  const a = A.pts;
  const b = B.pts;
  for (let i = 0; i < a.length; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) if (segmentsCross(a1, a2, b[j], b[(j + 1) % b.length])) return true;
  }
  return pointInPoly(a[0][0], a[0][1], B) || pointInPoly(b[0][0], b[0][1], A);
}

// Indeks sel sederhana supaya pencarian tidak memeriksa ribuan bangunan untuk tiap kandidat.
export function makeIndex(polys, cell = 200) {
  const map = new Map();
  polys.forEach((p, i) => {
    for (let cx = Math.floor(p.minX / cell); cx <= Math.floor(p.maxX / cell); cx++) {
      for (let cz = Math.floor(p.minZ / cell); cz <= Math.floor(p.maxZ / cell); cz++) {
        const key = `${cx},${cz}`;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(i);
      }
    }
  });
  return {
    query(box) {
      const out = new Set();
      for (let cx = Math.floor(box.minX / cell); cx <= Math.floor(box.maxX / cell); cx++) {
        for (let cz = Math.floor(box.minZ / cell); cz <= Math.floor(box.maxZ / cell); cz++) for (const i of map.get(`${cx},${cz}`) ?? []) out.add(i);
      }
      return [...out].map((i) => ({ i, poly: polys[i] }));
    },
  };
}

/**
 * Titik (x, z) ada di laut? Laut OSM ada di sisi KANAN arah garis pantai. Dinilai dari ruas garis pantai terdekat (dalam `maxDist` m);
 * hasil dipotong per sel 25 m. Tanpa garis pantai selalu false.
 */
export function makeSeaTester(coastSegs, maxDist = 3000) {
  const memo = new Map();
  return (x, z) => {
    if (!coastSegs.length) return false;
    const key = `${Math.floor(x / 25)},${Math.floor(z / 25)}`;
    if (memo.has(key)) return memo.get(key);
    let best = Infinity;
    let side = false;
    for (const [a, b] of coastSegs) {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len2 = dx * dx + dz * dz;
      const t = len2 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / len2)) : 0;
      const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
      if (d < best) {
        best = d;
        // di bingkai (x timur, y utara = -z): sisi kanan arah a->b <=> silang < 0
        side = dx * -(z - a[1]) - -dz * (x - a[0]) < 0;
      }
    }
    const sea = best <= maxDist && side;
    memo.set(key, sea);
    return sea;
  };
}

// ---------------------------------------------------------------- data OSM -> poligon
const closedRing = (geometry, proj) => {
  if (!Array.isArray(geometry) || geometry.length < 4) return null;
  const f = geometry[0];
  const l = geometry[geometry.length - 1];
  if (f.lat !== l.lat || f.lon !== l.lon) return null;
  return geometry.slice(0, -1).map((g) => { const p = proj.toWorld(g.lat, g.lon); return [p.x, p.z]; });
};

const isWaterTags = (t = {}) => t.natural === 'water' || t.landuse === 'reservoir' || t.landuse === 'basin' || t.waterway === 'riverbank';

/** Elemen Overpass (out geom) -> { buildings: [poly], water: [poly], coast: [[[x,z],[x,z]], ...] }. */
export function parseSiteData(elements, proj) {
  const buildings = [];
  const water = [];
  const coast = [];
  for (const el of elements) {
    const t = el.tags || {};
    if (el.type === 'way' && t.natural === 'coastline' && Array.isArray(el.geometry)) {
      for (let i = 0; i < el.geometry.length - 1; i++) {
        const a = proj.toWorld(el.geometry[i].lat, el.geometry[i].lon);
        const b = proj.toWorld(el.geometry[i + 1].lat, el.geometry[i + 1].lon);
        coast.push([[a.x, a.z], [b.x, b.z]]);
      }
    } else if (el.type === 'way' && t.building) {
      const ring = closedRing(el.geometry, proj);
      if (ring && ring.length >= 3) buildings.push(makePoly(ring));
    } else if (el.type === 'way' && isWaterTags(t)) {
      const ring = closedRing(el.geometry, proj);
      if (ring && ring.length >= 3) water.push(makePoly(ring));
    } else if (el.type === 'relation' && isWaterTags(t)) {
      for (const m of el.members || []) {
        if (m.role !== 'outer') continue;
        const ring = closedRing(m.geometry, proj);
        if (ring && ring.length >= 3) water.push(makePoly(ring));
      }
    }
  }
  return { buildings, water, coast };
}

// ---------------------------------------------------------------- penilaian letak
/** Persegi panjang jalan hotel (bingkai hotel) -> poligon dunia untuk satu letak: titik hotel `hub` jatuh di (x, z), diputar yawDeg derajat. */
export function placeRects(rects, hub, x, z, yawDeg) {
  const frame = makeFrame({ x, z, yaw: yawDeg * RAD, cx: hub.x, cz: hub.z });
  return rects.map(([x0, z0, x1, z1]) => {
    const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([hx, hz]) => hotelToWorld(frame, hx, hz));
    return { ...makePoly(c.map((p) => [p.x, p.z])), corners: c };
  });
}

/** Hitung tabrakan satu letak: bangunan yang tertimpa jalan hotel, serta sampel (tiap `sampleStep` m) jalan hotel yang jatuh di air atau laut. */
export function scoreSite(placed, ctx, { sampleStep = 25 } = {}) {
  const hit = new Set();
  let waterSamples = 0;
  let seaSamples = 0;
  for (const r of placed) {
    for (const { i, poly } of ctx.buildingIndex.query(r)) if (!hit.has(i) && polygonsIntersect(r, poly)) hit.add(i);
    const [c0, c1, , c3] = r.corners;
    const lu = Math.hypot(c1.x - c0.x, c1.z - c0.z);
    const lv = Math.hypot(c3.x - c0.x, c3.z - c0.z);
    const nu = Math.max(1, Math.round(lu / sampleStep));
    const nv = Math.max(1, Math.round(lv / sampleStep));
    for (let a = 0; a <= nu; a++) {
      for (let b = 0; b <= nv; b++) {
        const x = c0.x + ((c1.x - c0.x) * a) / nu + ((c3.x - c0.x) * b) / nv;
        const z = c0.z + ((c1.z - c0.z) * a) / nu + ((c3.z - c0.z) * b) / nv;
        if (ctx.waterIndex.query({ minX: x, maxX: x, minZ: z, maxZ: z }).some(({ poly }) => pointInPoly(x, z, poly))) waterSamples++;
        else if (ctx.isSea(x, z)) seaSamples++;
      }
    }
  }
  return { buildingHits: hit.size, waterSamples, seaSamples, collisions: hit.size * 5 + waterSamples + seaSamples };
}

export function makeContext(data) {
  return { buildingIndex: makeIndex(data.buildings), waterIndex: makeIndex(data.water), isSea: makeSeaTester(data.coast) };
}

/**
 * Cari letak terbaik: kisi kasar (step m, yawStep derajat) di dalam lingkaran `radius` m dari `center`, lalu perhalus di sekitar `top` kandidat terbaik.
 * Nilai = tabrakan + jarak dari pusat / 1000 (seri: pilih yang lebih dekat). Mengembalikan kandidat terurut: { x, z, yawDeg, dist, buildingHits, waterSamples, seaSamples, collisions, score }.
 */
export function searchSite(rects, hub, data, { center = { x: 0, z: 0 }, radius = 1200, step = 100, yawStep = 30, top = 5 } = {}) {
  const ctx = makeContext(data);
  const seen = new Map();
  const evaluate = (x, z, yawDeg) => {
    const yaw = ((yawDeg % 360) + 360) % 360;
    const key = `${Math.round(x)}|${Math.round(z)}|${yaw}`;
    if (seen.has(key)) return seen.get(key);
    const s = scoreSite(placeRects(rects, hub, x, z, yaw), ctx);
    const dist = Math.hypot(x - center.x, z - center.z);
    const c = { x, z, yawDeg: yaw, dist: Math.round(dist), ...s, score: s.collisions + dist / 1000 };
    seen.set(key, c);
    return c;
  };
  for (let dx = -radius; dx <= radius; dx += step) {
    for (let dz = -radius; dz <= radius; dz += step) {
      if (Math.hypot(dx, dz) > radius) continue;
      for (let yaw = 0; yaw < 360; yaw += yawStep) evaluate(center.x + dx, center.z + dz, yaw);
    }
  }
  const best = [...seen.values()].sort((a, b) => a.score - b.score).slice(0, top);
  for (const c of best) {
    for (let dx = -step / 2; dx <= step / 2; dx += step / 4) {
      for (let dz = -step / 2; dz <= step / 2; dz += step / 4) {
        if (Math.hypot(c.x + dx - center.x, c.z + dz - center.z) > radius) continue;
        for (let dy = -yawStep / 2; dy <= yawStep / 2; dy += 5) evaluate(c.x + dx, c.z + dz, c.yawDeg + dy);
      }
    }
  }
  return [...seen.values()].sort((a, b) => a.score - b.score).slice(0, top);
}

/** Nilai satu letak tertentu (mis. jangkar sekarang) untuk pembanding. */
export function evaluateSite(rects, hub, data, x, z, yawDeg) {
  return scoreSite(placeRects(rects, hub, x, z, yawDeg), makeContext(data));
}
