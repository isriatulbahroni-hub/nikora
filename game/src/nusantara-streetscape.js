import * as THREE from 'three';
import { ROAD_WIDTHS_METERS, roadClassForFeature } from './nusantara-vegetation.js';

const SIDEWALK_CLASSES = new Set(['primary', 'secondary', 'tertiary', 'minor', 'service']);
const STREETLIGHT_SPACING_METERS = [28, 45, 65, 95];
const SIDEWALK_WIDTH_METERS = 1.2;
const CURB_WIDTH_METERS = 0.15;
// Ruas jalan diperiksa tiap sekian meter terhadap jalan lain; ruas berurutan yang bebas digabung jadi satu bidang,
// jadi jumlah titik hampir sama dengan tanpa pemeriksaan (hanya bertambah di persimpangan).
const SIDEWALK_PIECE_METERS = 3;
// Jarak tambahan (m) dari tepi aspal jalan lain: trotoar di dalam jarak ini dianggap menimpa jalan itu.
const ROAD_CLEARANCE_METERS = 0.3;
const ROAD_INDEX_CELL_METERS = 40;

const DETAIL_RGB = Object.freeze({
  sidewalk: colorComponents(0x8e8d82),
  curb: colorComponents(0x797a72),
  curbFace: colorComponents(0x565e59),
  crosswalk: colorComponents(0xe8e6dc),
});

function colorComponents(hex) {
  const color = new THREE.Color(hex);
  return [color.r, color.g, color.b];
}

function addQuad(positions, colors, a, b, offset, width, y, unitsPerMeter, color) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  if (length < 0.01) return false;
  const nx = -dz / length;
  const nz = dx / length;
  const halfWidth = width * unitsPerMeter / 2;
  const offsetUnits = offset * unitsPerMeter;
  const inner = offsetUnits - halfWidth;
  const outer = offsetUnits + halfWidth;
  const yUnits = y * unitsPerMeter;
  const ax0 = a[0] + nx * inner;
  const az0 = a[1] + nz * inner;
  const ax1 = a[0] + nx * outer;
  const az1 = a[1] + nz * outer;
  const bx0 = b[0] + nx * inner;
  const bz0 = b[1] + nz * inner;
  const bx1 = b[0] + nx * outer;
  const bz1 = b[1] + nz * outer;
  positions.push(ax0, yUnits, az0, ax1, yUnits, az1, bx0, yUnits, bz0, bx0, yUnits, bz0, ax1, yUnits, az1, bx1, yUnits, bz1);
  colors.push(
    color[0], color[1], color[2], color[0], color[1], color[2],
    color[0], color[1], color[2], color[0], color[1], color[2],
    color[0], color[1], color[2], color[0], color[1], color[2],
  );
  return true;
}

function addCurbFace(positions, colors, a, b, offset, y0, y1, unitsPerMeter, color) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  if (length < 0.01) return;
  const nx = -dz / length;
  const nz = dx / length;
  const distance = offset * unitsPerMeter;
  const ax = a[0] + nx * distance;
  const az = a[1] + nz * distance;
  const bx = b[0] + nx * distance;
  const bz = b[1] + nz * distance;
  const y0Units = y0 * unitsPerMeter;
  const y1Units = y1 * unitsPerMeter;
  positions.push(ax, y0Units, az, bx, y0Units, bz, ax, y1Units, az, ax, y1Units, az, bx, y0Units, bz, bx, y1Units, bz);
  colors.push(
    color[0], color[1], color[2], color[0], color[1], color[2],
    color[0], color[1], color[2], color[0], color[1], color[2],
    color[0], color[1], color[2], color[0], color[1], color[2],
  );
}

function readPoints(flat) {
  if (!Array.isArray(flat) || flat.length < 4) return [];
  const points = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const x = Number(flat[i]);
    const z = Number(flat[i + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return [];
    points.push([x, z]);
  }
  return points;
}

function endpointKey(point) {
  return `${Math.round(point[0] * 2)},${Math.round(point[1] * 2)}`;
}

function distanceToSegmentSquared(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared)) : 0;
  const px = a[0] + t * dx;
  const pz = a[1] + t * dz;
  return (x - px) ** 2 + (z - pz) ** 2;
}

/**
 * Indeks ruas jalan per sel: dipakai untuk memeriksa apakah sebuah titik jatuh di atas aspal jalan LAIN.
 * Tanpa ini trotoar, tepi jalan, dan zebra cross dari satu jalan digambar menimpa jalan yang memotongnya,
 * sehingga tampak seperti pita krem yang membelah aspal di setiap persimpangan.
 */
function createRoadIndex(roads, unitsPerMeter) {
  const cell = ROAD_INDEX_CELL_METERS * unitsPerMeter;
  const grid = new Map();
  for (const road of roads) {
    const reach = (road.roadWidth / 2 + ROAD_CLEARANCE_METERS) * unitsPerMeter;
    for (let i = 0; i + 1 < road.points.length; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const segment = { id: road.id, a, b, reachSquared: reach * reach };
      const minX = Math.floor((Math.min(a[0], b[0]) - reach) / cell);
      const maxX = Math.floor((Math.max(a[0], b[0]) + reach) / cell);
      const minZ = Math.floor((Math.min(a[1], b[1]) - reach) / cell);
      const maxZ = Math.floor((Math.max(a[1], b[1]) + reach) / cell);
      for (let cx = minX; cx <= maxX; cx++) {
        for (let cz = minZ; cz <= maxZ; cz++) {
          const key = `${cx},${cz}`;
          const list = grid.get(key);
          if (list) list.push(segment);
          else grid.set(key, [segment]);
        }
      }
    }
  }
  return {
    /** Titik (x, z) ada di atas aspal jalan selain `ownId`? Jalan yang ada di `ignoreIds` juga diabaikan. */
    covers(x, z, ownId, ignoreIds = null) {
      const list = grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`);
      if (!list) return false;
      for (const segment of list) {
        if (segment.id === ownId || (ignoreIds && ignoreIds.has(segment.id))) continue;
        if (distanceToSegmentSquared(x, z, segment.a, segment.b) < segment.reachSquared) return true;
      }
      return false;
    },
  };
}

function addCrosswalk(positions, colors, endpoint, tangent, roadWidth, unitsPerMeter) {
  const stripes = 5;
  const centerDistance = roadWidth / 2 + 1.8;
  const stripeWidth = 0.18;
  const stripeGap = 0.48;
  const acrossWidth = Math.max(2, Math.min(8, roadWidth - 0.8));
  for (let i = 0; i < stripes; i++) {
    const along = (i - (stripes - 1) / 2) * stripeGap;
    const center = [
      endpoint[0] + tangent[0] * (centerDistance + along),
      endpoint[1] + tangent[1] * (centerDistance + along),
    ];
    const half = stripeWidth / 2;
    const a = [center[0] - tangent[0] * half, center[1] - tangent[1] * half];
    const b = [center[0] + tangent[0] * half, center[1] + tangent[1] * half];
    addQuad(positions, colors, a, b, 0, acrossWidth, 0.1, unitsPerMeter, DETAIL_RGB.crosswalk);
  }
}

export function buildStreetscapeData(features, unitsPerMeter = 1) {
  const positions = [];
  const colors = [];
  const lampRoads = [];
  const endpoints = new Map();
  let sidewalkRoads = 0;
  let crosswalkCount = 0;

  // Langkah 1: kumpulkan semua jalan di permukaan tanah (jembatan dan terowongan dilewati) dan beri nomor.
  const roads = [];
  for (const feature of features) {
    if (feature.type !== 'line') continue;
    const properties = feature.properties || {};
    if (properties.brunnel === 'bridge' || properties.brunnel === 'tunnel') continue;
    const roadClass = roadClassForFeature(properties);
    const roadWidth = ROAD_WIDTHS_METERS[roadClass];
    if (!roadClass || !roadWidth) continue;
    for (const flat of feature.geometry || []) {
      const points = readPoints(flat);
      if (points.length < 2) continue;
      roads.push({ id: roads.length, points, roadClass, roadWidth, properties });
    }
  }
  const roadIndex = createRoadIndex(roads, unitsPerMeter);
  const pieceLength = SIDEWALK_PIECE_METERS * unitsPerMeter;

  // Langkah 2: trotoar dan tepi jalan, hanya di tempat yang bukan aspal jalan lain.
  for (const road of roads) {
    const { id, points, roadClass, roadWidth, properties } = road;
    if (SIDEWALK_CLASSES.has(roadClass) && properties.sidewalk !== 'no') {
      sidewalkRoads++;
      const edge = roadWidth / 2;
      for (let i = 0; i + 1 < points.length; i++) {
        const segmentStart = points[i];
        const segmentEnd = points[i + 1];
        const dx = segmentEnd[0] - segmentStart[0];
        const dz = segmentEnd[1] - segmentStart[1];
        const length = Math.hypot(dx, dz);
        if (length < 0.01) continue;
        const nx = -dz / length;
        const nz = dx / length;
        const pieces = Math.max(1, Math.ceil(length / pieceLength));
        const pointAt = (t) => [segmentStart[0] + dx * t, segmentStart[1] + dz * t];
        for (const side of [-1, 1]) {
          const curbCenter = side * (edge + CURB_WIDTH_METERS / 2);
          const curbOuterEdge = side * (edge + CURB_WIDTH_METERS);
          const sidewalkCenter = side * (edge + CURB_WIDTH_METERS + SIDEWALK_WIDTH_METERS / 2);
          // Satu bidang per rentang berurutan yang bebas dari jalan lain (bukan per 3 m): titik tidak membengkak.
          let runStart = -1;
          const flush = (endPiece) => {
            if (runStart < 0) return;
            const a = pointAt(runStart / pieces);
            const b = pointAt(endPiece / pieces);
            addQuad(positions, colors, a, b, curbCenter, CURB_WIDTH_METERS, 0.13, unitsPerMeter, DETAIL_RGB.curb);
            addCurbFace(positions, colors, a, b, curbOuterEdge, 0.02, 0.13, unitsPerMeter, DETAIL_RGB.curbFace);
            addQuad(positions, colors, a, b, sidewalkCenter, SIDEWALK_WIDTH_METERS, 0.07, unitsPerMeter, DETAIL_RGB.sidewalk);
            runStart = -1;
          };
          for (let k = 0; k < pieces; k++) {
            const mid = pointAt((k + 0.5) / pieces);
            const sidewalkX = mid[0] + nx * sidewalkCenter * unitsPerMeter;
            const sidewalkZ = mid[1] + nz * sidewalkCenter * unitsPerMeter;
            const curbX = mid[0] + nx * curbCenter * unitsPerMeter;
            const curbZ = mid[1] + nz * curbCenter * unitsPerMeter;
            const blocked = roadIndex.covers(sidewalkX, sidewalkZ, id) || roadIndex.covers(curbX, curbZ, id);
            if (blocked) flush(k);
            else if (runStart < 0) runStart = k;
          }
          flush(pieces);
        }
      }
    }

    if (SIDEWALK_CLASSES.has(roadClass)) {
      lampRoads.push({ points, roadWidth });
      const start = points[0];
      const startLength = Math.hypot(points[1][0] - start[0], points[1][1] - start[1]);
      const end = points[points.length - 1];
      const beforeEnd = points[points.length - 2];
      const endLength = Math.hypot(beforeEnd[0] - end[0], beforeEnd[1] - end[1]);
      if (startLength > 0.01) {
        const entry = { id, point: start, tangent: [(points[1][0] - start[0]) / startLength, (points[1][1] - start[1]) / startLength], roadWidth };
        const key = endpointKey(start);
        endpoints.set(key, [...(endpoints.get(key) || []), entry]);
      }
      if (endLength > 0.01) {
        const entry = { id, point: end, tangent: [(beforeEnd[0] - end[0]) / endLength, (beforeEnd[1] - end[1]) / endLength], roadWidth };
        const key = endpointKey(end);
        endpoints.set(key, [...(endpoints.get(key) || []), entry]);
      }
    }
  }

  // Langkah 3: zebra cross di ujung jalan yang tersambung ke jalan lain, bukan di tengah aspal jalan ketiga.
  for (const entries of endpoints.values()) {
    const distinctRoads = new Map(entries.map((entry) => [entry.id, entry]));
    const joined = [...distinctRoads.values()];
    if (joined.length < 2) continue;
    const candidates = joined.filter((road) => joined.some((other) => {
      if (other.id === road.id) return false;
      const dot = Math.abs(road.tangent[0] * other.tangent[0] + road.tangent[1] * other.tangent[1]);
      return dot < 0.92;
    }));
    if (!candidates.length) continue;
    const minWidth = Math.min(...candidates.map((road) => road.roadWidth));
    const crossingRoad = candidates.find((road) => road.roadWidth === minWidth);
    const centerDistance = (crossingRoad.roadWidth / 2 + 1.8) * unitsPerMeter;
    const crossingX = crossingRoad.point[0] + crossingRoad.tangent[0] * centerDistance;
    const crossingZ = crossingRoad.point[1] + crossingRoad.tangent[1] * centerDistance;
    const ignore = new Set(joined.map((road) => road.id));
    if (roadIndex.covers(crossingX, crossingZ, crossingRoad.id, ignore)) continue;
    addCrosswalk(positions, colors, crossingRoad.point, crossingRoad.tangent, crossingRoad.roadWidth, unitsPerMeter);
    crosswalkCount++;
  }

  return { positions, colors, lampRoads, sidewalkRoads, crosswalkCount };
}

export function buildStreetlightPositions(roads, unitsPerMeter = 1, tier = 3) {
  const spacing = STREETLIGHT_SPACING_METERS[Math.max(0, Math.min(3, tier | 0))];
  const posts = [];
  for (const road of roads) {
    let remaining = spacing / 2;
    let index = 0;
    for (let i = 0; i + 1 < road.points.length; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const length = Math.hypot(dx, dz);
      if (length < 0.01) continue;
      const lengthMeters = length / unitsPerMeter;
      while (remaining < lengthMeters) {
        const t = remaining / lengthMeters;
        const side = index++ % 2 ? 1 : -1;
        const offset = (road.roadWidth / 2 + SIDEWALK_WIDTH_METERS + 0.4) * unitsPerMeter * side;
        const nx = -dz / length;
        const nz = dx / length;
        const targetX = -nx * side;
        const targetZ = -nz * side;
        posts.push({
          x: a[0] + dx * t + nx * offset,
          z: a[1] + dz * t + nz * offset,
          yaw: Math.atan2(-targetZ, targetX),
        });
        remaining += spacing;
      }
      remaining -= lengthMeters;
    }
  }
  return posts;
}

function createLampGeometry() {
  const positions = [];
  const corners = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ];
  const faces = [
    [0, 1, 2, 0, 2, 3], [4, 6, 5, 4, 7, 6],
    [0, 4, 5, 0, 5, 1], [3, 2, 6, 3, 6, 7],
    [1, 5, 6, 1, 6, 2], [0, 3, 7, 0, 7, 4],
  ];
  const addBox = (center, halfSize) => {
    for (const face of faces) {
      for (const index of face) {
        const corner = corners[index];
        positions.push(
          center[0] + corner[0] * halfSize[0],
          center[1] + corner[1] * halfSize[1],
          center[2] + corner[2] * halfSize[2],
        );
      }
    }
  };
  addBox([0, 3, 0], [0.055, 3, 0.055]);
  addBox([0.3, 5.72, 0], [0.34, 0.055, 0.055]);
  addBox([0.62, 5.58, 0], [0.2, 0.12, 0.16]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const lampGeometry = createLampGeometry();
const lampMaterial = new THREE.MeshBasicMaterial({ color: 0x5c6468 });
const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const position = new THREE.Vector3();
const scale = new THREE.Vector3(1, 1, 1);
const up = new THREE.Vector3(0, 1, 0);

function createLampMesh(posts) {
  if (!posts.length) return null;
  const mesh = new THREE.InstancedMesh(lampGeometry, lampMaterial, posts.length);
  posts.forEach((post, index) => {
    position.set(post.x, 0, post.z);
    rotation.setFromAxisAngle(up, post.yaw);
    mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export function createStreetscape(geo, initialTier = 3) {
  const tiles = new Map();
  let tier = Math.max(0, Math.min(3, initialTier | 0));
  const surfaceMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const tileKey = (tile) => `${tile.zoom}/${tile.x}/${tile.y}`;
  const removeEntry = (key, entry) => {
    entry.group.removeFromParent();
    if (entry.surfaceGeometry) entry.surfaceGeometry.dispose();
    if (tiles.get(key) === entry) tiles.delete(key);
  };
  const updateLamps = (entry) => {
    if (entry.lampMesh) entry.group.remove(entry.lampMesh);
    const posts = buildStreetlightPositions(entry.data.lampRoads, entry.unitsPerMeter, tier);
    entry.lampMesh = createLampMesh(posts);
    if (entry.lampMesh) entry.group.add(entry.lampMesh);
  };
  const onTileLoad = ({ tile }) => {
    const key = tileKey(tile);
    const previous = tiles.get(key);
    if (previous) removeEntry(key, previous);
    const unitsPerMeter = tile.unitsPerMeter || 1;
    const data = buildStreetscapeData(tile.getFeatures('transportation') || [], unitsPerMeter);
    if (!data.positions.length && !data.lampRoads.length) return;
    const group = new THREE.Group();
    group.name = 'nusantara-streetscape-estimated';
    const entry = { tile, group, data, unitsPerMeter, surfaceGeometry: null, surfaceMesh: null, lampMesh: null };
    if (data.positions.length) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
      entry.surfaceGeometry = geometry;
      const surface = new THREE.Mesh(geometry, surfaceMaterial);
      surface.name = 'nusantara-sidewalk-curb-crosswalk-estimated';
      surface.renderOrder = 2;
      surface.visible = tier < 3;
      surface.castShadow = false;
      surface.receiveShadow = false;
      entry.surfaceMesh = surface;
      group.add(surface);
      // Data mentah (larik angka JS) tidak dipakai lagi setelah masuk ke GPU: lepaskan supaya memori HP tidak menumpuk.
      data.positions = [];
      data.colors = [];
    }
    updateLamps(entry);
    tile.object3D.add(group);
    tiles.set(key, entry);
  };
  const onTileUnload = ({ tile }) => {
    const key = tileKey(tile);
    const entry = tiles.get(key);
    if (entry && entry.tile === tile) removeEntry(key, entry);
  };

  geo.addEventListener('tileload', onTileLoad);
  geo.addEventListener('tileunload', onTileUnload);

  return {
    setTier(nextTier) {
      const next = Math.max(0, Math.min(3, nextTier | 0));
      if (tier === next) return;
      tier = next;
      for (const entry of tiles.values()) {
        if (entry.surfaceMesh) entry.surfaceMesh.visible = tier < 3;
        updateLamps(entry);
      }
    },
    dispose() {
      geo.removeEventListener('tileload', onTileLoad);
      geo.removeEventListener('tileunload', onTileUnload);
      for (const [key, entry] of tiles) removeEntry(key, entry);
      surfaceMaterial.dispose();
      lampGeometry.dispose();
      lampMaterial.dispose();
    },
  };
}
