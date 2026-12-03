import * as THREE from 'three';
import { roadClassForFeature, roadWidthForFeature } from './nusantara-vegetation.js';

const DEFAULT_LANES = {
  motorway: 4,
  trunk: 4,
  primary: 4,
  secondary: 2,
  tertiary: 2,
  minor: 2,
  service: 2,
};

function laneCount(properties, roadClass) {
  const parsed = Number.parseInt(properties.lanes, 10);
  if (Number.isFinite(parsed) && parsed > 0 && parsed <= 16) return parsed;
  return DEFAULT_LANES[roadClass] || 1;
}

function isOneway(properties) {
  return ['yes', 'true', '1', '-1'].includes(String(properties.oneway || '').toLowerCase());
}

function interpolate(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function addQuad(output, a, b, offset, width, unitsPerMeter) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  if (length < 0.01) return;
  const normalX = -dz / length;
  const normalZ = dx / length;
  const halfWidth = width * unitsPerMeter / 2;
  const offsetUnits = offset * unitsPerMeter;
  const leftX = normalX * (offsetUnits - halfWidth);
  const leftZ = normalZ * (offsetUnits - halfWidth);
  const rightX = normalX * (offsetUnits + halfWidth);
  const rightZ = normalZ * (offsetUnits + halfWidth);
  output.push(
    a[0] + leftX, 0, a[1] + leftZ,
    a[0] + rightX, 0, a[1] + rightZ,
    b[0] + leftX, 0, b[1] + leftZ,
    b[0] + leftX, 0, b[1] + leftZ,
    a[0] + rightX, 0, a[1] + rightZ,
    b[0] + rightX, 0, b[1] + rightZ,
  );
}

function addLine(output, points, offset, width, unitsPerMeter, dash = null) {
  let distance = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segmentLength = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segmentLength < 0.01) continue;
    if (!dash) {
      addQuad(output, a, b, offset, width, unitsPerMeter);
      distance += segmentLength;
      continue;
    }

    const period = dash.on + dash.off;
    let cursor = 0;
    while (cursor < segmentLength) {
      const phase = (distance + cursor) % period;
      if (phase < dash.on) {
        const dashLength = Math.min(segmentLength - cursor, dash.on - phase);
        addQuad(output, interpolate(a, b, cursor / segmentLength), interpolate(a, b, (cursor + dashLength) / segmentLength), offset, width, unitsPerMeter);
        cursor += dashLength;
      } else {
        cursor += Math.min(segmentLength - cursor, period - phase);
      }
    }
    distance += segmentLength;
  }
}

export function buildRoadMarkingData(features, unitsPerMeter = 1) {
  const white = [];
  const yellow = [];
  let roadCount = 0;

  for (const feature of features) {
    if (feature.type !== 'line') continue;
    const properties = feature.properties || {};
    if (properties.brunnel === 'bridge' || properties.brunnel === 'tunnel') continue;
    const roadClass = roadClassForFeature(properties);
    if (!roadClass) continue;
    const width = roadWidthForFeature(properties);
    if (!width || width < 3.5) continue;
    roadCount++;

    const lanes = laneCount(properties, roadClass);
    const oneway = isOneway(properties);
    const dividerRoad = roadClass === 'motorway' || roadClass === 'trunk';
    const lineWidth = 0.1;
    const laneWidth = width / lanes;

    for (const flat of feature.geometry || []) {
      if (!Array.isArray(flat) || flat.length < 4) continue;
      const points = [];
      for (let i = 0; i + 1 < flat.length; i += 2) {
        const x = Number(flat[i]);
        const z = Number(flat[i + 1]);
        if (Number.isFinite(x) && Number.isFinite(z)) points.push([x, z]);
      }
      if (points.length < 2) continue;

      if (!oneway && !dividerRoad && width >= 6) {
        const centerOffset = width >= 9 ? 0.11 : 0;
        addLine(yellow, points, centerOffset, lineWidth, unitsPerMeter);
        if (centerOffset) addLine(yellow, points, -centerOffset, lineWidth, unitsPerMeter);
      }

      if (lanes > 1 && (oneway || lanes > 2 || dividerRoad)) {
        for (let lane = 1; lane < lanes; lane++) {
          const offset = -width / 2 + laneWidth * lane;
          if (!oneway && Math.abs(offset) < laneWidth * 0.15) continue;
          addLine(white, points, offset, lineWidth, unitsPerMeter, { on: 3 * unitsPerMeter, off: 6 * unitsPerMeter });
        }
      }

      if (['motorway', 'trunk', 'primary'].includes(roadClass) && width >= 12) {
        const edgeOffset = width / 2 - 0.35;
        addLine(white, points, edgeOffset, 0.12, unitsPerMeter);
        addLine(white, points, -edgeOffset, 0.12, unitsPerMeter);
      }
    }
  }

  return { white, yellow, roadCount };
}

function makeMarkingMesh(positions, color, height) {
  if (!positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = height;
  mesh.renderOrder = 2;
  return mesh;
}

export function createRoadMarkings(geo) {
  const tiles = new Map();

  function tileKey(tile) {
    return `${tile.zoom}/${tile.x}/${tile.y}`;
  }

  function disposeEntry(key, entry) {
    entry.group.removeFromParent();
    entry.group.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) object.material.dispose();
    });
    if (tiles.get(key) === entry) tiles.delete(key);
  }

  function onTileLoad({ tile }) {
    const key = tileKey(tile);
    const existing = tiles.get(key);
    if (existing) disposeEntry(key, existing);
    const data = buildRoadMarkingData(tile.getFeatures('transportation'), tile.unitsPerMeter);
    if (!data.roadCount) return;
    const group = new THREE.Group();
    group.name = 'nusantara-road-markings';
    const white = makeMarkingMesh(data.white, 0xe9e5d8, 0.08 * tile.unitsPerMeter);
    const yellow = makeMarkingMesh(data.yellow, 0xf2c84b, 0.09 * tile.unitsPerMeter);
    if (white) group.add(white);
    if (yellow) group.add(yellow);
    if (group.children.length) {
      tile.object3D.add(group);
      tiles.set(key, { tile, group });
    }
  }

  function onTileUnload({ tile }) {
    const key = tileKey(tile);
    const entry = tiles.get(key);
    if (entry && entry.tile === tile) disposeEntry(key, entry);
  }

  geo.addEventListener('tileload', onTileLoad);
  geo.addEventListener('tileunload', onTileUnload);

  return {
    dispose() {
      geo.removeEventListener('tileload', onTileLoad);
      geo.removeEventListener('tileunload', onTileUnload);
      for (const [key, entry] of tiles) disposeEntry(key, entry);
    },
  };
}
