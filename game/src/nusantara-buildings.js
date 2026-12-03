import * as THREE from 'three';

const GRID_SIZE = 24;
const FLOOR_HEIGHT = 3.2;
const WINDOW_MODULE = 3;

const WALL_PALETTES = {
  house: [0xf1e4c8, 0xede9df, 0xb8d4e3, 0xc5dbb4, 0xf0cdb5, 0xecd88a, 0xe6d3bd],
  shop: [0xe8d9b0, 0xd9a58f, 0xc4d3dd, 0xe5e0d2, 0xe2c27a],
  office: [0x7f9fb5, 0x9db4c0, 0x6f8797],
  school: [0xede9df, 0xe6d3bd, 0xf1e4c8],
  industrial: [0x9aa0a6, 0xa2a39f, 0x8c969d],
};
const ROOF_PALETTES = {
  tile: [0xb5533a, 0xa84a32, 0xc0623f, 0x9a4630],
  metal: [0x6c7075, 0x7b8085, 0x8a6f5a],
  concrete: [0x8c8d8a, 0x999994, 0x777a79],
  school: [0xa94a36, 0xb5533a],
};

function hashString(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function unitHash(hash, salt = 0) {
  let value = (hash ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

function pick(list, value) {
  return list[Math.min(list.length - 1, Math.floor(value * list.length))];
}

function numberProperty(properties, names) {
  for (const name of names) {
    const value = Number.parseFloat(properties[name]);
    if (Number.isFinite(value) && value >= 0) return value;
  }
  return null;
}

function ringFromFlat(flat) {
  if (!Array.isArray(flat) || flat.length < 6) return [];
  const ring = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const x = Number(flat[i]);
    const z = Number(flat[i + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return [];
    const previous = ring[ring.length - 1];
    if (!previous || previous[0] !== x || previous[1] !== z) ring.push([x, z]);
  }
  if (ring.length > 3) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) ring.pop();
  }
  return ring.length >= 3 ? ring : [];
}

function signedArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area / 2;
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
  }
  return inside;
}

function boundsOf(ring) {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of ring) {
    minX = Math.min(minX, x);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxZ = Math.max(maxZ, z);
  }
  return { minX, minZ, maxX, maxZ };
}

function orientedRectangle(ring) {
  let longest = 0;
  let angle = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length > longest) {
      longest = length;
      angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    }
  }
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const [x, z] of ring) {
    const u = x * c + z * s;
    const v = -x * s + z * c;
    minU = Math.min(minU, u);
    maxU = Math.max(maxU, u);
    minV = Math.min(minV, v);
    maxV = Math.max(maxV, v);
  }
  const halfU = (maxU - minU) / 2;
  const halfV = (maxV - minV) / 2;
  const area = Math.abs(signedArea(ring));
  const boxArea = 4 * halfU * halfV;
  return {
    cx: ((minU + maxU) / 2) * c - ((minV + maxV) / 2) * s,
    cz: ((minU + maxU) / 2) * s + ((minV + maxV) / 2) * c,
    halfU,
    halfV,
    angle,
    fill: boxArea > 0 ? area / boxArea : 0,
  };
}

function classify(properties) {
  const type = [
    properties.building,
    properties.kind,
    properties.kind_detail,
    properties.class,
  ].filter(Boolean).join(' ').toLowerCase();
  if (/industrial|warehouse|factory/.test(type)) return 'industrial';
  if (/school|university|college|kindergarten/.test(type)) return 'school';
  if (/office|commercial|apartments|hotel|hospital/.test(type)) return 'office';
  if (/shop|retail|supermarket|restaurant|cafe/.test(type)) return 'shop';
  return 'house';
}

function styleFor(feature, properties) {
  const hash = hashString(feature.key || `${feature.id}:${feature.geometry?.[0]?.join(',')}`);
  const use = classify(properties);
  const wallList = WALL_PALETTES[use];
  const wall = new THREE.Color(pick(wallList, unitHash(hash)));
  wall.multiplyScalar(0.94 + unitHash(hash, 2) * 0.12);

  const explicitRoof = String(properties.roof_shape || properties['roof:shape'] || '').toLowerCase();
  const roofType = /gable/.test(explicitRoof)
    ? 'gable'
    : /hip/.test(explicitRoof)
      ? 'hip'
      : /flat/.test(explicitRoof)
        ? 'flat'
        : use === 'house'
          ? (unitHash(hash, 1) < 0.58 ? 'gable' : 'hip')
          : use === 'school'
            ? 'hip'
            : 'flat';
  const roofList = use === 'school'
    ? ROOF_PALETTES.school
    : use === 'house'
      ? (unitHash(hash, 3) < 0.76 ? ROOF_PALETTES.tile : ROOF_PALETTES.metal)
      : use === 'industrial'
        ? ROOF_PALETTES.metal
        : ROOF_PALETTES.concrete;
  const roof = new THREE.Color(pick(roofList, unitHash(hash, 4)));
  roof.multiplyScalar(0.92 + unitHash(hash, 5) * 0.12);
  return { use, wall, roof, roofType, hash };
}

class GeometryWriter {
  positions = [];
  colors = [];
  uvs = [];

  triangle(a, b, c, color, uvA = [0, 0], uvB = [0, 0], uvC = [0, 0]) {
    for (const [point, uv] of [[a, uvA], [b, uvB], [c, uvC]]) {
      this.positions.push(point[0], point[1], point[2]);
      this.colors.push(color.r, color.g, color.b);
      this.uvs.push(uv[0], uv[1]);
    }
  }

  quad(points, color, uvs) {
    this.triangle(points[0], points[1], points[2], color, uvs[0], uvs[1], uvs[2]);
    this.triangle(points[0], points[2], points[3], color, uvs[0], uvs[2], uvs[3]);
  }

  upwardTriangle(a, b, c, color) {
    const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const ac = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    if (ab.cross(ac).y < 0) [b, c] = [c, b];
    this.triangle(a, b, c, color);
  }

  geometry() {
    if (this.positions.length === 0) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

function addWalls(writer, rings, bottom, top, unitsPerMeter, color) {
  const floorCount = Math.max(1, (top - bottom) / (unitsPerMeter * FLOOR_HEIGHT));
  for (const ring of rings) {
    const ccw = signedArea(ring) > 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 0.05 * unitsPerMeter) continue;
      const u1 = length / (unitsPerMeter * WINDOW_MODULE);
      const v1 = floorCount / WINDOW_MODULE;
      const aBottom = [a[0], bottom, a[1]];
      const aTop = [a[0], top, a[1]];
      const bBottom = [b[0], bottom, b[1]];
      const bTop = [b[0], top, b[1]];
      if (ccw) {
        writer.quad(
          [aBottom, aTop, bTop, bBottom],
          color,
          [[0, 0], [0, v1], [u1, v1], [u1, 0]],
        );
      } else {
        writer.quad(
          [aBottom, bBottom, bTop, aTop],
          color,
          [[0, 0], [u1, 0], [u1, v1], [0, v1]],
        );
      }
    }
  }
}

function shapeTriangles(rings) {
  const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z));
  const holes = rings.slice(1).map((ring) => ring.map(([x, z]) => new THREE.Vector2(x, z)));
  const vertices = contour.concat(...holes);
  const triangles = THREE.ShapeUtils.triangulateShape(contour, holes);
  return { vertices, triangles };
}

function addFlatRoof(writer, rings, y, color) {
  const { vertices, triangles } = shapeTriangles(rings);
  for (const triangle of triangles) {
    const points = triangle.map((index) => {
      const point = vertices[index];
      return [point.x, y, point.y];
    });
    writer.upwardTriangle(points[0], points[1], points[2], color);
  }
}

function addPitchedRoof(walls, roofs, rectangle, y, unitsPerMeter, style) {
  const { cx, cz, halfU, halfV, angle } = rectangle;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const hu = halfU + 0.3 * unitsPerMeter;
  const hv = halfV + 0.3 * unitsPerMeter;
  const eave = y - 0.05 * unitsPerMeter;
  const rise = Math.min(4 * unitsPerMeter, Math.max(1.2 * unitsPerMeter, 0.35 * 2 * halfV));
  const ridge = eave + rise;
  const point = (u, v, h) => [cx + u * c - v * s, h, cz + u * s + v * c];
  const roofColor = style.roof;
  const darkRoof = roofColor.clone().multiplyScalar(0.82);

  if (style.roofType === 'gable') {
    roofs.quad(
      [point(-hu, 0, ridge), point(hu, 0, ridge), point(hu, hv, eave), point(-hu, hv, eave)],
      roofColor,
      [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
    roofs.quad(
      [point(hu, 0, ridge), point(-hu, 0, ridge), point(-hu, -hv, eave), point(hu, -hv, eave)],
      darkRoof,
      [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
    walls.upwardTriangle(point(halfU, -halfV, eave), point(halfU, halfV, eave), point(halfU, 0, ridge - 0.35 * unitsPerMeter), style.wall);
    walls.upwardTriangle(point(-halfU, halfV, eave), point(-halfU, -halfV, eave), point(-halfU, 0, ridge - 0.35 * unitsPerMeter), style.wall);
    return ridge;
  }

  const ridgeHalf = Math.max(0, hu - hv);
  roofs.quad(
    [point(-ridgeHalf, 0, ridge), point(ridgeHalf, 0, ridge), point(hu, hv, eave), point(-hu, hv, eave)],
    roofColor,
    [[0, 0], [1, 0], [1, 1], [0, 1]],
  );
  roofs.quad(
    [point(ridgeHalf, 0, ridge), point(-ridgeHalf, 0, ridge), point(-hu, -hv, eave), point(hu, -hv, eave)],
    darkRoof,
    [[0, 0], [1, 0], [1, 1], [0, 1]],
  );
  roofs.upwardTriangle(point(hu, -hv, eave), point(hu, hv, eave), point(ridgeHalf, 0, ridge), roofColor);
  roofs.upwardTriangle(point(-hu, hv, eave), point(-hu, -hv, eave), point(-ridgeHalf, 0, ridge), darkRoof);
  return ridge;
}

function makeBuilding(feature, unitsPerMeter) {
  const properties = feature.properties || {};
  const rings = (feature.geometry || []).map(ringFromFlat).filter((ring) => ring.length >= 3);
  if (feature.type !== 'polygon' || rings.length === 0) return null;
  const outerArea = Math.abs(signedArea(rings[0]));
  const holesArea = rings.slice(1).reduce((sum, ring) => sum + Math.abs(signedArea(ring)), 0);
  const areaMeters = Math.max(0, outerArea - holesArea) / (unitsPerMeter * unitsPerMeter);
  if (areaMeters < 3) return null;

  const style = styleFor(feature, properties);
  const baseMeters = numberProperty(properties, ['render_min_height', 'min_height']) ?? 0;
  const levels = numberProperty(properties, ['render_levels', 'levels', 'building:levels']);
  const fallbackHeight = levels !== null
    ? levels * FLOOR_HEIGHT
    : style.use === 'office'
      ? 12
      : style.use === 'industrial'
        ? 8
        : 6;
  const heightMeters = Math.max(
    baseMeters + 0.5,
    numberProperty(properties, ['render_height', 'height']) ?? fallbackHeight,
  );
  const bottom = baseMeters * unitsPerMeter;
  const top = heightMeters * unitsPerMeter;
  const parapet = style.roofType === 'flat' && (style.use === 'shop' || style.use === 'office')
    ? 0.45 * unitsPerMeter
    : 0;
  const wallTop = top + parapet;
  return {
    rings,
    bounds: boundsOf(rings[0]),
    bottom,
    wallTop,
    height: top,
    areaMeters,
    style,
    unitsPerMeter,
  };
}

export function buildBuildingTile(features, unitsPerMeter) {
  const walls = new GeometryWriter();
  const roofs = new GeometryWriter();
  const buildings = [];
  for (const feature of features) {
    const building = makeBuilding(feature, unitsPerMeter);
    if (!building) continue;
    const { rings, bottom, wallTop, style } = building;
    addWalls(walls, rings, bottom, wallTop, unitsPerMeter, style.wall);
    const rectangle = rings.length === 1 ? orientedRectangle(rings[0]) : null;
    if (
      rectangle &&
      rectangle.fill >= 0.78 &&
      rectangle.halfU > 0.5 * unitsPerMeter &&
      rectangle.halfV > 0.5 * unitsPerMeter &&
      style.roofType !== 'flat'
    ) {
      building.height = addPitchedRoof(walls, roofs, rectangle, wallTop, unitsPerMeter, style);
    } else {
      addFlatRoof(roofs, rings, wallTop, style.roof);
      building.height = wallTop;
    }
    buildings.push(building);
  }
  return { walls: walls.geometry(), roofs: roofs.geometry(), buildings, count: buildings.length };
}

function makeFacadeTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let color = [255, 255, 255];
      const insideWindow = x >= 14 && x <= 49 && y >= 9 && y <= 53;
      if (insideWindow) color = [218, 222, 220];
      if (x >= 17 && x <= 46 && y >= 12 && y <= 49) color = [105, 139, 158];
      if (x >= 30 && x <= 32 && y >= 12 && y <= 49) color = [215, 222, 220];
      if (y >= 30 && y <= 32 && x >= 17 && x <= 46) color = [215, 222, 220];
      const index = (y * size + x) * 4;
      data[index] = color[0];
      data[index + 1] = color[1];
      data[index + 2] = color[2];
      data[index + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function makeGrid(tile, buildings) {
  const cells = Array.from({ length: GRID_SIZE * GRID_SIZE }, () => []);
  for (const building of buildings) {
    const { minX, minZ, maxX, maxZ } = building.bounds;
    const minCellX = THREE.MathUtils.clamp(Math.floor((minX / tile.size) * GRID_SIZE), 0, GRID_SIZE - 1);
    const maxCellX = THREE.MathUtils.clamp(Math.floor((maxX / tile.size) * GRID_SIZE), 0, GRID_SIZE - 1);
    const minCellZ = THREE.MathUtils.clamp(Math.floor((minZ / tile.size) * GRID_SIZE), 0, GRID_SIZE - 1);
    const maxCellZ = THREE.MathUtils.clamp(Math.floor((maxZ / tile.size) * GRID_SIZE), 0, GRID_SIZE - 1);
    for (let z = minCellZ; z <= maxCellZ; z++) {
      for (let x = minCellX; x <= maxCellX; x++) cells[z * GRID_SIZE + x].push(building);
    }
  }
  return cells;
}

function contains(building, x, z) {
  const { minX, minZ, maxX, maxZ } = building.bounds;
  if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
  if (!pointInRing(x, z, building.rings[0])) return false;
  return !building.rings.slice(1).some((hole) => pointInRing(x, z, hole));
}

export function createBuildings(geo) {
  const facadeTexture = makeFacadeTexture();
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: facadeTexture,
    vertexColors: true,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const roofMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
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
    entry.group.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
    });
    tiles.delete(key);
  }

  function onTileLoad({ tile }) {
    removeTile(tile);
    const built = buildBuildingTile(tile.getFeatures('building'), tile.unitsPerMeter);
    const group = new THREE.Group();
    group.name = 'nusantara-procedural-buildings';
    if (built.walls) {
      const mesh = new THREE.Mesh(built.walls, wallMaterial);
      mesh.name = 'facades';
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    if (built.roofs) {
      const mesh = new THREE.Mesh(built.roofs, roofMaterial);
      mesh.name = 'roofs';
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    tile.object3D.add(group);
    tiles.set(tileKey(tile), {
      tile,
      group,
      buildings: built.buildings,
      grid: makeGrid(tile, built.buildings),
      count: built.count,
    });
  }

  function onTileUnload({ tile }) {
    removeTile(tile);
  }

  geo.addEventListener('tileload', onTileLoad);
  geo.addEventListener('tileunload', onTileUnload);

  return {
    getHeightAt(x, z, below = 0) {
      let highest = 0;
      for (const entry of tiles.values()) {
        const { tile, grid } = entry;
        if (!tile.size || !grid.length) continue;
        localPoint.set(x, 0, z);
        tile.object3D.worldToLocal(localPoint);
        if (localPoint.x < 0 || localPoint.z < 0 || localPoint.x > tile.size || localPoint.z > tile.size) continue;
        const cellX = THREE.MathUtils.clamp(Math.floor((localPoint.x / tile.size) * GRID_SIZE), 0, GRID_SIZE - 1);
        const cellZ = THREE.MathUtils.clamp(Math.floor((localPoint.z / tile.size) * GRID_SIZE), 0, GRID_SIZE - 1);
        const candidates = grid[cellZ * GRID_SIZE + cellX];
        const minBase = below * tile.unitsPerMeter;
        for (const building of candidates) {
          if (building.bottom <= minBase && building.height > highest && contains(building, localPoint.x, localPoint.z)) {
            highest = building.height;
          }
        }
      }
      return highest;
    },
    getCount() {
      let count = 0;
      for (const entry of tiles.values()) count += entry.count;
      return count;
    },
    dispose() {
      geo.removeEventListener('tileload', onTileLoad);
      geo.removeEventListener('tileunload', onTileUnload);
      for (const entry of tiles.values()) removeTile(entry.tile);
      facadeTexture.dispose();
      wallMaterial.dispose();
      roofMaterial.dispose();
    },
  };
}
