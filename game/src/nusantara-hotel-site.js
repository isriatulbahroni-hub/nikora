// Nusantara: mencari letak hotel NIKORA yang tidak menimpa bangunan, landmark buatan, tempat nyata (POI), air, dan laut (murni hitungan, tanpa DOM/jaringan; dites di nusantara-hotel-site.test.js).
// Dipakai tools/find-hotel-site.mjs. Proyeksi lokal sederhana (meter dari satu titik acuan, +x timur, +z selatan), cukup teliti untuk beberapa km.
// Batas yang diketahui: pulau di dalam danau (peran "inner" relasi) diabaikan; laut dinilai dari arah garis pantai OSM (laut di sisi kanan);
// pohon hanya DIPERKIRAKAN (lihat estimateTrees); jalan OSM lain dan tinggi tanah tidak diperiksa.
import { hotelToWorld, makeFrame } from './nusantara-hotel-route.js';
import { CATEGORIES } from './nusantara-pois-data.js';
import { LANDCOVER_RULES } from './nusantara-vegetation.js';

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
  way["natural"~"^(wood|scrub|grassland|beach)$"](around:${radius},${lat},${lon});
  way["landuse"~"^(forest|grass|meadow|village_green|recreation_ground|orchard)$"](around:${radius},${lat},${lon});
  way["leisure"~"^(park|garden|recreation_ground)$"](around:${radius},${lat},${lon});
  relation["natural"~"^(wood|scrub|grassland)$"](around:${radius},${lat},${lon});
  relation["landuse"~"^(forest|grass|meadow|village_green|recreation_ground|orchard)$"](around:${radius},${lat},${lon});
  relation["leisure"~"^(park|garden|recreation_ground)$"](around:${radius},${lat},${lon});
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

// Tag OSM area hijau -> kunci aturan di LANDCOVER_RULES (nusantara-vegetation.js), yaitu aturan yang dipakai game untuk menebar pohon.
// Pemetaan ini PERKIRAAN: game memakai kelas landcover dari ubin vektor, bukan tag OSM mentah.
export function landcoverKey(t = {}) {
  const pick = (v, ok) => (ok.includes(v) ? v : null);
  const k = pick(t.natural, ['wood', 'scrub', 'grassland', 'beach'])
    || pick(t.landuse, ['forest', 'grass', 'meadow', 'village_green', 'recreation_ground', 'orchard'])
    || pick(t.leisure, ['park', 'garden', 'recreation_ground']);
  return k && LANDCOVER_RULES[k] ? k : null;
}

/** Elemen Overpass (out geom) -> { buildings, water, coast: [[[x,z],[x,z]], ...], landcover: [{ poly, key, density }] }. */
export function parseSiteData(elements, proj) {
  const buildings = [];
  const water = [];
  const coast = [];
  const landcover = [];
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
    } else if (landcoverKey(t) && !t.building && !isWaterTags(t)) {
      const key = landcoverKey(t);
      const rings = el.type === 'way' ? [closedRing(el.geometry, proj)] : (el.members || []).filter((m) => m.role === 'outer').map((m) => closedRing(m.geometry, proj));
      for (const ring of rings) if (ring && ring.length >= 3) landcover.push({ poly: makePoly(ring), key, density: LANDCOVER_RULES[key].density });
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
  return { buildings, water, coast, landcover };
}


// ---------------------------------------------------------------- rintangan buatan (landmark, tempat nyata)
const rotateLocal = (lx, lz, cos, sin) => [lx * cos + lz * sin, -lx * sin + lz * cos]; // kebalikan putaran di hitsCollider (nusantara-landmarks-data.js)

function colliderPoly(c0, cx, cz, cos, sin, margin) {
  const c = { ...c0, x: c0.x ?? 0, z: c0.z ?? 0 }; // collider POI tidak punya x/z (di pusat tempatnya)
  if (c.type === 'circle') {
    const n = 16;
    const r = (c.r + margin) / Math.cos(Math.PI / n); // segi-16 pembungkus: tidak pernah lebih kecil dari lingkaran
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      const [dx, dz] = rotateLocal(c.x + r * Math.cos(a), c.z + r * Math.sin(a), cos, sin);
      pts.push([cx + dx, cz + dz]);
    }
    return makePoly(pts);
  }
  const hw = c.hw + margin;
  const hd = c.hd + margin;
  const pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => {
    const [dx, dz] = rotateLocal(c.x + lx, c.z + lz, cos, sin);
    return [cx + dx, cz + dz];
  });
  return makePoly(pts);
}

/**
 * Landmark buatan (LANDMARKS di nusantara-landmarks-data.js) -> poligon tabrakannya di proyeksi `proj`.
 * Memakai ukuran tabrakan yang sama dengan landmarks.blocks, ditambah `margin` m (jari-jari pemain, bawaan 0,5).
 */
export function landmarkPolys(defs, proj, margin = 0.5) {
  const out = [];
  for (const def of defs) {
    const { x, z } = proj.toWorld(def.lat, def.lon);
    const yaw = (def.yawDeg * RAD);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    for (const c of def.colliders) out.push({ ...colliderPoly(c, x, z, cos, sin, margin), id: def.id });
  }
  return out;
}

/**
 * Tempat nyata (jakarta-pois.json, sudah lewat parsePois) -> poligon tabrakan (bentuk dari CATEGORIES, tanpa putaran, + margin m).
 * Hanya yang berjarak <= `within` m dari titik asal proyeksi yang dibuat.
 */
export function poiPolys(pois, proj, margin = 0.5, within = 4000) {
  const out = [];
  for (const p of pois) {
    const cat = CATEGORIES[p.cat];
    if (!cat) continue;
    const { x, z } = proj.toWorld(p.lat, p.lon);
    if (Math.abs(x) > within || Math.abs(z) > within) continue;
    out.push({ ...colliderPoly(cat.collider, x, z, 1, 0, margin), id: p.id, cat: p.cat });
  }
  return out;
}

/** Apakah titik (lat, lon) masih di dalam kotak data POI (meta.bbox) ditambah `slack` m? Di luar kotak itu POI tidak terhitung sama sekali. */
export function poiCoverage(bbox, lat, lon, slack = 0) {
  if (!bbox) return false;
  const dLat = slack / 110574;
  const dLon = slack / (111320 * Math.cos(lat * RAD));
  return lat >= bbox.south + dLat && lat <= bbox.north - dLat && lon >= bbox.west + dLon && lon <= bbox.east - dLon;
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

/**
 * Perkiraan jumlah pohon game yang jatuh di jalan hotel: luas jalan di dalam area hijau OSM x kepadatan aturan penebaran pohon game.
 * Hanya perkiraan (pohon asli ditebar acak per ubin vektor); dipakai membandingkan letak, bukan sebagai hitungan pasti.
 */
function estimateTrees(r, landcover, step = 10) {
  if (!landcover) return 0;
  const [c0, c1, , c3] = r.corners;
  const lu = Math.hypot(c1.x - c0.x, c1.z - c0.z);
  const lv = Math.hypot(c3.x - c0.x, c3.z - c0.z);
  const nu = Math.max(1, Math.ceil(lu / step));
  const nv = Math.max(1, Math.ceil(lv / step));
  const cell = (lu / nu) * (lv / nv);
  let trees = 0;
  for (let a = 0; a < nu; a++) {
    for (let b = 0; b < nv; b++) {
      const x = c0.x + ((c1.x - c0.x) * (a + 0.5)) / nu + ((c3.x - c0.x) * (b + 0.5)) / nv;
      const z = c0.z + ((c1.z - c0.z) * (a + 0.5)) / nu + ((c3.z - c0.z) * (b + 0.5)) / nv;
      for (const { poly, density } of landcover.query({ minX: x, maxX: x, minZ: z, maxZ: z })) if (pointInPoly(x, z, poly)) trees += cell * density;
    }
  }
  return trees;
}

/**
 * Hitung tabrakan satu letak: bangunan OSM, landmark buatan, dan tempat nyata (POI) yang tertimpa jalan hotel; sampel (tiap `sampleStep` m)
 * jalan hotel yang jatuh di air atau laut; serta perkiraan jumlah pohon (treeEstimate, TIDAK masuk `collisions`, hanya pemberat kecil di `searchSite`).
 * collisions = bangunan x5 + landmark x5 + POI x2 + sampel air + sampel laut.
 */
export function scoreSite(placed, ctx, { sampleStep = 25 } = {}) {
  const hit = new Set();
  const lmHit = new Set();
  const poiHit = new Set();
  let waterSamples = 0;
  let seaSamples = 0;
  let trees = 0;
  for (const r of placed) {
    for (const { i, poly } of ctx.buildingIndex.query(r)) if (!hit.has(i) && polygonsIntersect(r, poly)) hit.add(i);
    if (ctx.landmarkIndex) for (const { i, poly } of ctx.landmarkIndex.query(r)) if (!lmHit.has(i) && polygonsIntersect(r, poly)) lmHit.add(i);
    if (ctx.poiIndex) for (const { i, poly } of ctx.poiIndex.query(r)) if (!poiHit.has(i) && polygonsIntersect(r, poly)) poiHit.add(i);
    trees += estimateTrees(r, ctx.landcoverIndex);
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
  const buildingHits = hit.size;
  const landmarkHits = lmHit.size;
  const poiHits = poiHit.size;
  return {
    buildingHits, landmarkHits, poiHits, waterSamples, seaSamples,
    treeEstimate: Math.round(trees),
    collisions: buildingHits * 5 + landmarkHits * 5 + poiHits * 2 + waterSamples + seaSamples,
    _trees: trees,
  };
}

// data: { buildings, water, coast, landcover?, landmarks?, pois? } (tiga yang terakhir opsional; tanpa itu tidak dihitung).
export function makeContext(data) {
  const lc = data.landcover ?? [];
  const lcIndex = makeIndex(lc.map((l) => l.poly));
  return {
    buildingIndex: makeIndex(data.buildings),
    waterIndex: makeIndex(data.water),
    isSea: makeSeaTester(data.coast),
    landmarkIndex: data.landmarks?.length ? makeIndex(data.landmarks) : null,
    poiIndex: data.pois?.length ? makeIndex(data.pois) : null,
    landcoverIndex: lc.length ? { query: (box) => lcIndex.query(box).map(({ i, poly }) => ({ i, poly, density: lc[i].density })) } : null,
  };
}

/**
 * Cari letak terbaik: kisi kasar (step m, yawStep derajat) di dalam lingkaran `radius` m dari `center`, lalu perhalus di sekitar `top` kandidat terbaik.
 * Nilai = tabrakan + perkiraan pohon x 0,05 + jarak dari pusat / 1000 (seri: pilih yang lebih dekat). Mengembalikan kandidat terurut: { x, z, yawDeg, dist, buildingHits, landmarkHits, poiHits, waterSamples, seaSamples, treeEstimate, collisions, score }.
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
    const { _trees, ...rest } = s;
    const c = { x, z, yawDeg: yaw, dist: Math.round(dist), ...rest, score: rest.collisions + _trees * 0.05 + dist / 1000 };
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
  const { _trees, ...rest } = scoreSite(placeRects(rects, hub, x, z, yawDeg), makeContext(data));
  return rest;
}
