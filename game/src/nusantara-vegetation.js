import * as THREE from 'three';

const MAX_TREES_PER_TILE = 480;
const MAX_TREES_PER_POLYGON = 280;
const BLOCK_GRID_SIZE = 32;
const TREE_COLLISION_RADIUS = 0.3;

export const ROAD_WIDTHS_METERS = Object.freeze({
  motorway: 22,
  trunk: 20,
  primary: 18,
  secondary: 15,
  tertiary: 12,
  minor: 9,
  service: 7,
  pedestrian: 5,
  path: 3.5,
  track: 4,
});

const LANE_WIDTHS_METERS = {
  motorway: 3.75,
  trunk: 3.5,
  primary: 3.5,
  secondary: 3.25,
  tertiary: 3,
  minor: 2.75,
  service: 2.5,
  pedestrian: 2.5,
  path: 1.2,
  track: 2.5,
};

const ROAD_ALIASES = {
  residential: 'minor',
  unclassified: 'minor',
  living_street: 'minor',
  motorway_link: 'motorway',
  trunk_link: 'trunk',
  primary_link: 'primary',
  secondary_link: 'secondary',
  tertiary_link: 'tertiary',
  footway: 'path',
  cycleway: 'path',
  bridleway: 'path',
  steps: 'path',
};

const LANDCOVER_RULES = {
  forest: { density: 1 / 180, species: 'forest' },
  wood: { density: 1 / 180, species: 'forest' },
  park: { density: 1 / 280, species: 'broadleaf' },
  garden: { density: 1 / 420, species: 'broadleaf' },
  grass: { density: 1 / 650, species: 'broadleaf' },
  grassland: { density: 1 / 650, species: 'broadleaf' },
  meadow: { density: 1 / 650, species: 'broadleaf' },
  village_green: { density: 1 / 350, species: 'broadleaf' },
  recreation_ground: { density: 1 / 350, species: 'broadleaf' },
  orchard: { density: 1 / 110, species: 'broadleaf' },
  mangrove: { density: 1 / 130, species: 'mangrove' },
  beach: { density: 1 / 900, species: 'palm' },
  scrub: { density: 1 / 360, species: 'forest' },
  shrubbery: { density: 1 / 360, species: 'forest' },
};

const LEAF_COLORS = {
  forest: [0x315f32, 0x3f7137, 0x4b7f3f],
  broadleaf: [0x3c7138, 0x4b8240, 0x5b8b48],
  mangrove: [0x365f3b, 0x466e43, 0x52794b],
  palm: [0x39733b, 0x4b8244, 0x588d4e],
};

const TREE_MODELS = {
  forest: [
    { geometry: 'trunk', material: 'trunk', y: 3.4, scale: [0.28, 6.8, 0.28] },
    { geometry: 'cone', material: 'leaf', y: 6.4, scale: [2.8, 6.2, 2.8] },
    { geometry: 'cone', material: 'leaf', y: 10, scale: [1.9, 4.7, 1.9] },
  ],
  broadleaf: [
    { geometry: 'trunk', material: 'trunk', y: 2, scale: [0.25, 4, 0.25] },
    { geometry: 'leaf', material: 'leaf', y: 5.2, scale: [3, 2.5, 2.8] },
    { geometry: 'leaf', material: 'leaf', y: 6.5, scale: [2.1, 2, 2.1] },
  ],
  mangrove: [
    { geometry: 'trunk', material: 'trunk', y: 1.45, scale: [0.22, 2.9, 0.22] },
    { geometry: 'leaf', material: 'leaf', y: 3.6, scale: [1.9, 1.6, 1.9] },
  ],
  palm: [
    { geometry: 'trunk', material: 'trunk', y: 4.2, scale: [0.2, 8.4, 0.2] },
    { geometry: 'leaf', material: 'leaf', y: 8.9, scale: [1.8, 0.9, 1.8] },
    ...Array.from({ length: 6 }, (_, index) => {
      const angle = (index / 6) * Math.PI * 2;
      return {
        geometry: 'cone',
        material: 'leaf',
        y: 8.8,
        x: Math.cos(angle) * 0.55,
        z: Math.sin(angle) * 0.55,
        scale: [0.5, 2.9, 0.5],
        tilt: Math.PI / 3,
        angle,
      };
    }),
  ],
};

function hashString(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function randomFrom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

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

function pointInPolygon(x, z, rings) {
  return rings.length > 0 && pointInRing(x, z, rings[0]) && !rings.slice(1).some((ring) => pointInRing(x, z, ring));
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

function polygonArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(area / 2);
}

function landcoverRule(properties = {}) {
  const names = [properties.subclass, properties.class].map((name) => String(name || '').toLowerCase());
  return names.map((name) => LANDCOVER_RULES[name]).find(Boolean) || null;
}

export function roadClassForFeature(properties = {}) {
  for (const rawName of [properties.subclass, properties.class]) {
    const name = String(rawName || '').toLowerCase();
    const roadClass = ROAD_ALIASES[name] || (ROAD_WIDTHS_METERS[name] ? name : null);
    if (roadClass) return roadClass;
  }
  return null;
}

function taggedWidthMeters(properties, roadClass) {
  const width = String(properties.width || '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(ft|feet|')?$/i);
  if (width) {
    const value = Number(width[1].replace(',', '.'));
    if (Number.isFinite(value) && value > 0 && value <= 100) return width[2] ? value * 0.3048 : value;
  }
  const lanes = Number.parseFloat(properties.lanes);
  if (Number.isFinite(lanes) && lanes > 0 && lanes <= 20) {
    return lanes * LANE_WIDTHS_METERS[roadClass] + (roadClass === 'motorway' || roadClass === 'trunk' ? 5 : 1);
  }
  return ROAD_WIDTHS_METERS[roadClass] || 5;
}

export function roadWidthForFeature(properties = {}) {
  const roadClass = roadClassForFeature(properties);
  return roadClass ? taggedWidthMeters(properties, roadClass) : null;
}

export function scatterTreesInLandcover(features, tileSize, unitsPerMeter = 1, isBlocked = () => false, maxTrees = MAX_TREES_PER_TILE) {
  const trees = [];
  for (const feature of features) {
    if (trees.length >= maxTrees) break;
    if (feature.type !== 'polygon') continue;
    const rule = landcoverRule(feature.properties);
    if (!rule) continue;
    const rings = ringsFromFeature(feature);
    if (!rings.length) continue;
    const bounds = boundsOf(rings[0]);
    const holesArea = rings.slice(1).reduce((sum, ring) => sum + polygonArea(ring), 0);
    const areaMeters = Math.max(0, polygonArea(rings[0]) - holesArea) / (unitsPerMeter ** 2);
    const desired = Math.min(MAX_TREES_PER_POLYGON, Math.round(areaMeters * rule.density), maxTrees - trees.length);
    if (desired <= 0) continue;
    const random = randomFrom(hashString(feature.key || `${feature.properties.class}:${bounds.minX}:${bounds.minZ}`));
    let attempts = 0;
    let placed = 0;
    while (placed < desired && attempts++ < desired * 12) {
      const x = bounds.minX + random() * (bounds.maxX - bounds.minX);
      const z = bounds.minZ + random() * (bounds.maxZ - bounds.minZ);
      if (x < 0 || z < 0 || x > tileSize || z > tileSize) continue;
      if (!pointInPolygon(x, z, rings) || isBlocked(x, z)) continue;
      trees.push({
        x,
        z,
        species: rule.species,
        scale: 0.82 + random() * 0.38,
        rotation: random() * Math.PI * 2,
        colorIndex: Math.floor(random() * LEAF_COLORS[rule.species].length),
      });
      placed++;
    }
  }
  return trees;
}

function distanceToSegmentSquared(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared ? THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared, 0, 1) : 0;
  const px = a[0] + t * dx;
  const pz = a[1] + t * dz;
  return (x - px) ** 2 + (z - pz) ** 2;
}

export function createBlockerGrid(tile, buildingFeatures, roadFeatures) {
  const cells = Array.from({ length: BLOCK_GRID_SIZE * BLOCK_GRID_SIZE }, () => []);
  const add = (blocker) => {
    const cellX = (x) => THREE.MathUtils.clamp(Math.floor((x / tile.size) * BLOCK_GRID_SIZE), 0, BLOCK_GRID_SIZE - 1);
    const cellZ = (z) => THREE.MathUtils.clamp(Math.floor((z / tile.size) * BLOCK_GRID_SIZE), 0, BLOCK_GRID_SIZE - 1);
    for (let z = cellZ(blocker.bounds.minZ); z <= cellZ(blocker.bounds.maxZ); z++) {
      for (let x = cellX(blocker.bounds.minX); x <= cellX(blocker.bounds.maxX); x++) {
        cells[z * BLOCK_GRID_SIZE + x].push(blocker);
      }
    }
  };

  for (const feature of buildingFeatures) {
    if (feature.type !== 'polygon') continue;
    const rings = ringsFromFeature(feature);
    if (!rings.length) continue;
    add({ type: 'building', rings, bounds: boundsOf(rings[0]) });
  }

  for (const feature of roadFeatures) {
    if (feature.type !== 'line') continue;
    const roadClass = roadClassForFeature(feature.properties);
    if (!roadClass) continue;
    const radius = (taggedWidthMeters(feature.properties, roadClass) / 2 + 1) * tile.unitsPerMeter;
    for (const flat of feature.geometry || []) {
      if (!Array.isArray(flat) || flat.length < 4) continue;
      for (let i = 0; i + 3 < flat.length; i += 2) {
        const a = [Number(flat[i]), Number(flat[i + 1])];
        const b = [Number(flat[i + 2]), Number(flat[i + 3])];
        if (![...a, ...b].every(Number.isFinite)) continue;
        add({
          type: 'road',
          a,
          b,
          radius,
          bounds: {
            minX: Math.min(a[0], b[0]) - radius,
            minZ: Math.min(a[1], b[1]) - radius,
            maxX: Math.max(a[0], b[0]) + radius,
            maxZ: Math.max(a[1], b[1]) + radius,
          },
        });
      }
    }
  }

  return (x, z) => {
    const cx = THREE.MathUtils.clamp(Math.floor((x / tile.size) * BLOCK_GRID_SIZE), 0, BLOCK_GRID_SIZE - 1);
    const cz = THREE.MathUtils.clamp(Math.floor((z / tile.size) * BLOCK_GRID_SIZE), 0, BLOCK_GRID_SIZE - 1);
    for (const blocker of cells[cz * BLOCK_GRID_SIZE + cx]) {
      const { minX, minZ, maxX, maxZ } = blocker.bounds;
      if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
      if (blocker.type === 'building' && pointInPolygon(x, z, blocker.rings)) return true;
      if (blocker.type === 'road' && distanceToSegmentSquared(x, z, blocker.a, blocker.b) < blocker.radius ** 2) return true;
    }
    return false;
  };
}

function makeTreeMeshes(group, trees, unitsPerMeter, geometries, materials) {
  const bySpecies = new Map();
  for (const tree of trees) {
    const list = bySpecies.get(tree.species);
    if (list) list.push(tree);
    else bySpecies.set(tree.species, [tree]);
  }
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const yaw = new THREE.Quaternion();
  const partRotation = new THREE.Quaternion();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const up = new THREE.Vector3(0, 1, 0);
  const offset = new THREE.Vector3();
  const color = new THREE.Color();

  for (const [species, poses] of bySpecies) {
    for (const part of TREE_MODELS[species]) {
      const mesh = new THREE.InstancedMesh(geometries[part.geometry], materials[part.material], poses.length);
      mesh.name = `nusantara-tree-${species}`;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      poses.forEach((tree, index) => {
        yaw.setFromAxisAngle(up, tree.rotation);
        euler.set(part.tilt || 0, part.angle || 0, 0);
        partRotation.setFromEuler(euler);
        quaternion.copy(yaw).multiply(partRotation);
        offset.set(part.x || 0, part.y, part.z || 0)
          .multiplyScalar(unitsPerMeter * tree.scale)
          .applyQuaternion(yaw);
        position.set(tree.x, 0, tree.z).add(offset);
        scale.set(
          part.scale[0] * unitsPerMeter * tree.scale,
          part.scale[1] * unitsPerMeter * tree.scale,
          part.scale[2] * unitsPerMeter * tree.scale,
        );
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(index, matrix);
        color.setHex(part.material === 'leaf' ? LEAF_COLORS[species][tree.colorIndex] : 0x6b4a2f);
        mesh.setColorAt(index, color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
}

function makeCollisionGrid(trees, unitsPerMeter) {
  const cellSize = 8 * unitsPerMeter;
  const grid = new Map();
  for (const tree of trees) {
    const key = `${Math.floor(tree.x / cellSize)},${Math.floor(tree.z / cellSize)}`;
    const list = grid.get(key);
    if (list) list.push(tree);
    else grid.set(key, [tree]);
  }
  return { cellSize, grid };
}

export function createVegetation(geo) {
  const geometries = {
    trunk: new THREE.CylinderGeometry(0.16, 0.22, 1, 6),
    cone: new THREE.ConeGeometry(1, 1, 7),
    leaf: new THREE.IcosahedronGeometry(1, 1),
  };
  const materials = {
    trunk: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true }),
  };
  const tiles = new Map();
  const localPoint = new THREE.Vector3();

  function tileKey(tile) {
    return `${tile.zoom}/${tile.x}/${tile.y}`;
  }

  function removeTile(tile) {
    const key = tileKey(tile);
    const entry = tiles.get(key);
    if (!entry || entry.tile !== tile) return;
    entry.group.removeFromParent();
    tiles.delete(key);
  }

  function onTileLoad({ tile }) {
    removeTile(tile);
    const isBlocked = createBlockerGrid(
      tile,
      tile.getFeatures('building'),
      tile.getFeatures('transportation'),
    );
    const trees = scatterTreesInLandcover(
      tile.getFeatures('landcover'),
      tile.size,
      tile.unitsPerMeter,
      isBlocked,
    );
    const group = new THREE.Group();
    group.name = 'nusantara-osm-vegetation';
    makeTreeMeshes(group, trees, tile.unitsPerMeter, geometries, materials);
    tile.object3D.add(group);
    tiles.set(tileKey(tile), {
      tile,
      group,
      trees,
      collision: makeCollisionGrid(trees, tile.unitsPerMeter),
    });
  }

  function onTileUnload({ tile }) {
    removeTile(tile);
  }

  geo.addEventListener('tileload', onTileLoad);
  geo.addEventListener('tileunload', onTileUnload);

  return {
    getCount() {
      let total = 0;
      for (const entry of tiles.values()) total += entry.trees.length;
      return total;
    },
    blocks(x, z, radius = 0) {
      for (const entry of tiles.values()) {
        const { tile, collision } = entry;
        localPoint.set(x, 0, z);
        tile.object3D.worldToLocal(localPoint);
        if (localPoint.x < 0 || localPoint.z < 0 || localPoint.x > tile.size || localPoint.z > tile.size) continue;
        const { cellSize, grid } = collision;
        const cx = Math.floor(localPoint.x / cellSize);
        const cz = Math.floor(localPoint.z / cellSize);
        const range = Math.ceil((radius + TREE_COLLISION_RADIUS * tile.unitsPerMeter) / cellSize);
        for (let gz = cz - range; gz <= cz + range; gz++) {
          for (let gx = cx - range; gx <= cx + range; gx++) {
            for (const tree of grid.get(`${gx},${gz}`) || []) {
              const dx = tree.x - localPoint.x;
              const dz = tree.z - localPoint.z;
              const blockedRadius = radius + TREE_COLLISION_RADIUS * tile.unitsPerMeter;
              if (dx * dx + dz * dz < blockedRadius * blockedRadius) return true;
            }
          }
        }
      }
      return false;
    },
    dispose() {
      geo.removeEventListener('tileload', onTileLoad);
      geo.removeEventListener('tileunload', onTileUnload);
      for (const entry of tiles.values()) removeTile(entry.tile);
      for (const geometry of Object.values(geometries)) geometry.dispose();
      for (const material of Object.values(materials)) material.dispose();
    },
  };
}
