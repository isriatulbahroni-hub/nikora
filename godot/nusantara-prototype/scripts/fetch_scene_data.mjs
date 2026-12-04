import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { classify } from '../../../tools/fetch-jakarta-pois.mjs';

export const ORIGIN = { lat: -6.1877, lon: 106.823 };
export const BBOX = { south: -6.1932, west: 106.8168, north: -6.1822, east: 106.8292 };
const UA = 'nikora-godot-prototype/1.0 (+https://github.com/isriatulbahroni-hub/nikora)';

export function buildMapUrl(bbox = BBOX) {
  const bounds = `${bbox.west},${bbox.south},${bbox.east},${bbox.north}`;
  return `https://api.openstreetmap.org/api/0.6/map?bbox=${bounds}`;
}

function decodeXml(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function xmlAttribute(attributes, name) {
  const match = attributes.match(new RegExp(`\\b${name}="([^"]*)"`));
  return match ? decodeXml(match[1]) : null;
}

function xmlTags(body) {
  const tags = {};
  for (const match of body.matchAll(/<tag\b([^>]*)\/>/g)) {
    const key = xmlAttribute(match[1], 'k');
    const value = xmlAttribute(match[1], 'v');
    if (key !== null && value !== null) tags[key] = value;
  }
  return tags;
}

export function parseOsmXml(xml) {
  const nodes = new Map();
  const nodeElements = [];
  const nodePattern = /<node\b([^>]*?)(?:\/>|>([\s\S]*?)<\/node>)/g;
  for (const match of xml.matchAll(nodePattern)) {
    const id = xmlAttribute(match[1], 'id');
    const lat = Number(xmlAttribute(match[1], 'lat'));
    const lon = Number(xmlAttribute(match[1], 'lon'));
    if (!id || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const node = { id, lat, lon, tags: xmlTags(match[2] || '') };
    nodes.set(id, node);
    if (Object.keys(node.tags).length) nodeElements.push({ type: 'node', ...node });
  }

  const ways = [];
  const wayPattern = /<way\b([^>]*?)(?:\/>|>([\s\S]*?)<\/way>)/g;
  for (const match of xml.matchAll(wayPattern)) {
    const id = xmlAttribute(match[1], 'id');
    if (!id) continue;
    const body = match[2] || '';
    const geometry = [];
    for (const ref of body.matchAll(/<nd\b([^>]*)\/>/g)) {
      const node = nodes.get(xmlAttribute(ref[1], 'ref'));
      if (node) geometry.push({ lat: node.lat, lon: node.lon });
    }
    ways.push({
      type: 'way',
      id,
      tags: xmlTags(body),
      geometry,
    });
  }

  return [...nodeElements, ...ways];
}

function project(lat, lon, origin = ORIGIN) {
  const metersPerDegree = 111320;
  return [
    (lon - origin.lon) * metersPerDegree * Math.cos(origin.lat * Math.PI / 180),
    (origin.lat - lat) * metersPerDegree,
  ];
}

function isClosed(element) {
  const geometry = element.geometry;
  if (!Array.isArray(geometry) || geometry.length < 4) return false;
  const first = geometry[0];
  const last = geometry[geometry.length - 1];
  return first.lat === last.lat && first.lon === last.lon;
}

function projectGeometry(element, closed = false) {
  const geometry = Array.isArray(element.geometry) ? element.geometry : [];
  if (geometry.length < (closed ? 4 : 2)) return null;
  const points = geometry.map((point) => project(point.lat, point.lon));
  if (points.some((point) => point.some((coordinate) => !Number.isFinite(coordinate)))) return null;
  return points;
}

function feature(element, geometry) {
  return {
    id: `${element.type[0]}${element.id}`,
    tags: element.tags || {},
    geometry,
  };
}

export function normalizeScene(elements) {
  const buildings = [];
  const roads = [];
  const land = [];
  const water = [];
  const shops = [];
  const trees = [];
  const crossings = [];
  const streetFeatures = [];

  for (const element of elements) {
    const tags = element.tags || {};
    if (tags.building && element.type === 'way' && isClosed(element)) {
      const geometry = projectGeometry(element, true);
      if (geometry) buildings.push(feature(element, geometry));
    }

    if (tags.highway && element.type === 'way') {
      const geometry = projectGeometry(element);
      if (geometry) roads.push(feature(element, geometry));
    }

    if ((tags.natural === 'water' || tags.landuse === 'reservoir') && element.type === 'way' && isClosed(element)) {
      const geometry = projectGeometry(element, true);
      if (geometry) water.push(feature(element, geometry));
    } else if (
      ['grass', 'forest', 'orchard', 'retail', 'commercial', 'residential'].includes(tags.landuse) ||
      ['wood', 'scrub'].includes(tags.natural)
    ) {
      if (element.type === 'way' && isClosed(element)) {
        const geometry = projectGeometry(element, true);
        if (geometry) land.push(feature(element, geometry));
      }
    }

    if (tags.natural === 'tree' && element.type === 'node') {
      const lat = element.lat;
      const lon = element.lon;
      if (Number.isFinite(lat) && Number.isFinite(lon) &&
          lat >= BBOX.south && lat <= BBOX.north && lon >= BBOX.west && lon <= BBOX.east) {
        trees.push({
          id: `${element.type[0]}${element.id}`,
          position: project(lat, lon),
          species: tags.species || tags.leaf_type || '',
        });
      }
    }

    if (
      element.type === 'way' &&
      tags.footway === 'crossing' &&
      (tags['crossing:markings'] === 'yes' || tags.crossing === 'marked')
    ) {
      const geometry = projectGeometry(element);
      if (geometry) crossings.push(feature(element, geometry));
    }

    if (element.type === 'node') {
      const featureKind = {
        street_lamp: tags.highway === 'street_lamp',
        traffic_signal: tags.highway === 'traffic_signals',
        bus_stop: tags.highway === 'bus_stop' || tags.public_transport === 'platform',
        bench: tags.amenity === 'bench',
      };
      const kind = Object.keys(featureKind).find((key) => featureKind[key]);
      if (kind && Number.isFinite(element.lat) && Number.isFinite(element.lon)) {
        streetFeatures.push({
          id: `${element.type[0]}${element.id}`,
          kind,
          name: (tags.name || '').trim(),
          tags,
          position: project(element.lat, element.lon),
        });
      }
    }

    const category = classify(tags);
    if (!category || !['alfamart', 'indomaret', 'alfamidi', 'minimarket', 'supermarket'].includes(category)) continue;
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    shops.push({
      id: `${element.type[0]}${element.id}`,
      category,
      name: (tags.name || tags.brand || tags.operator || category).trim(),
      brand: (tags.brand || '').trim(),
      position: project(lat, lon),
    });
  }

  return {
    meta: {
      source: 'OpenStreetMap API',
      attribution: '© OpenStreetMap contributors (ODbL, https://www.openstreetmap.org/copyright)',
      origin: ORIGIN,
      bbox: BBOX,
      counts: {
        buildings: buildings.length,
        roads: roads.length,
        land: land.length,
        water: water.length,
        shops: shops.length,
        trees: trees.length,
        crossings: crossings.length,
        streetFeatures: streetFeatures.length,
      },
    },
    buildings,
    roads,
    land,
    water,
    trees,
    crossings,
    streetFeatures,
    shops,
  };
}

async function fetchFromOsmApi() {
  const url = buildMapUrl();
  const response = await fetch(url, {
    headers: {
      'user-agent': UA,
      accept: 'application/xml',
    },
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300).replace(/\s+/g, ' ');
    throw new Error(`OpenStreetMap API HTTP ${response.status}: ${detail}`);
  }
  return response.text();
}

async function main() {
  console.log('Fetching Sarinah–Thamrin geometry from OpenStreetMap…');
  const xml = await fetchFromOsmApi();
  const elements = parseOsmXml(xml);
  const scene = normalizeScene(elements);
  scene.meta.fetchedAt = new Date().toISOString();
  if (!scene.roads.length || !scene.buildings.length) {
    throw new Error(
      `OSM response did not contain enough road and building geometry (${JSON.stringify(scene.meta.counts)}; ${elements.length} parsed elements); no file written.`,
    );
  }

  const output = new URL('../data/jakarta-sarinah.json', import.meta.url);
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await writeFile(output, `${JSON.stringify(scene)}\n`);
  console.log(`Wrote ${fileURLToPath(output)}`);
  console.log(scene.meta.counts);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
