import * as THREE from 'three';

function ringsFromFeature(feature) {
  return (feature.geometry || []).map((flat) => {
    if (!Array.isArray(flat) || flat.length < 6) return [];
    const ring = [];
    for (let i = 0; i + 1 < flat.length; i += 2) {
      const x = Number(flat[i]);
      const z = Number(flat[i + 1]);
      if (!Number.isFinite(x) || !Number.isFinite(z)) return [];
      const previous = ring[ring.length - 1];
      if (!previous || previous[0] !== x || previous[1] !== z) ring.push([x, z]);
    }
    if (ring.length > 3 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop();
    return ring.length >= 3 ? ring : [];
  }).filter((ring) => ring.length >= 3);
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
  }
  return inside;
}

function boundsOf(ring) {
  const bounds = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
  for (const [x, z] of ring) {
    bounds.minX = Math.min(bounds.minX, x);
    bounds.minZ = Math.min(bounds.minZ, z);
    bounds.maxX = Math.max(bounds.maxX, x);
    bounds.maxZ = Math.max(bounds.maxZ, z);
  }
  return bounds;
}

function parseWaterFeatures(features) {
  return features
    .filter((feature) => feature.type === 'polygon')
    .map((feature) => {
      const rings = ringsFromFeature(feature);
      return rings.length ? { rings, bounds: boundsOf(rings[0]) } : null;
    })
    .filter(Boolean);
}

export function isInsideWater(x, z, polygons) {
  return polygons.some(({ rings, bounds }) => (
    x >= bounds.minX &&
    x <= bounds.maxX &&
    z >= bounds.minZ &&
    z <= bounds.maxZ &&
    pointInRing(x, z, rings[0]) &&
    !rings.slice(1).some((hole) => pointInRing(x, z, hole))
  ));
}

function bridgeSegments(features, unitsPerMeter) {
  const result = [];
  for (const feature of features) {
    const properties = feature.properties || {};
    if (feature.type !== 'line' || !/^(yes|true|1|bridge)$/i.test(String(properties.bridge || properties.brunnel || ''))) continue;
    const width = Number.parseFloat(properties.width);
    const radius = (Number.isFinite(width) && width > 0 ? width : 8) * unitsPerMeter / 2 + 1;
    for (const flat of feature.geometry || []) {
      if (!Array.isArray(flat)) continue;
      for (let i = 0; i + 3 < flat.length; i += 2) {
        const a = [Number(flat[i]), Number(flat[i + 1])];
        const b = [Number(flat[i + 2]), Number(flat[i + 3])];
        if ([...a, ...b].every(Number.isFinite)) result.push({ a, b, radius });
      }
    }
  }
  return result;
}

function nearBridge(x, z, bridges) {
  return bridges.some(({ a, b, radius }) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lengthSquared = dx * dx + dz * dz;
    const t = lengthSquared ? THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared, 0, 1) : 0;
    return (x - (a[0] + t * dx)) ** 2 + (z - (a[1] + t * dz)) ** 2 <= radius ** 2;
  });
}

export function createWaterCollision(geo) {
  const tiles = new Map();
  const localPoint = new THREE.Vector3();

  function tileKey(tile) {
    return `${tile.zoom}/${tile.x}/${tile.y}`;
  }

  function removeTile(tile) {
    const key = tileKey(tile);
    const entry = tiles.get(key);
    if (!entry || entry.tile !== tile) return;
    tiles.delete(key);
  }

  function onTileLoad({ tile }) {
    removeTile(tile);
    tiles.set(tileKey(tile), {
      tile,
      polygons: parseWaterFeatures(tile.getFeatures('water')),
      bridges: bridgeSegments(tile.getFeatures('transportation'), tile.unitsPerMeter),
    });
  }

  function onTileUnload({ tile }) {
    removeTile(tile);
  }

  geo.addEventListener('tileload', onTileLoad);
  geo.addEventListener('tileunload', onTileUnload);

  return {
    blocks(x, z) {
      for (const entry of tiles.values()) {
        const { tile, polygons, bridges } = entry;
        if (!polygons.length) continue;
        localPoint.set(x, 0, z);
        tile.object3D.worldToLocal(localPoint);
        if (
          localPoint.x < 0 ||
          localPoint.z < 0 ||
          localPoint.x > tile.size ||
          localPoint.z > tile.size ||
          !isInsideWater(localPoint.x, localPoint.z, polygons)
        ) continue;
        if (!nearBridge(localPoint.x, localPoint.z, bridges)) return true;
      }
      return false;
    },
    dispose() {
      geo.removeEventListener('tileload', onTileLoad);
      geo.removeEventListener('tileunload', onTileUnload);
      tiles.clear();
    },
  };
}
