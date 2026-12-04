import test from 'node:test';
import assert from 'node:assert/strict';
import { BBOX, buildMapUrl, normalizeScene, parseOsmXml } from './fetch_scene_data.mjs';

test('OSM API URL limits geometry to the documented Jakarta sample area', () => {
  const url = new URL(buildMapUrl());
  assert.equal(url.hostname, 'api.openstreetmap.org');
  assert.equal(url.searchParams.get('bbox'), `${BBOX.west},${BBOX.south},${BBOX.east},${BBOX.north}`);
});

test('OSM XML parser resolves way node references and preserves tags', () => {
  const xml = `<osm>
    <node id="10" lat="-6.1877" lon="106.823"/>
    <node id="11" lat="-6.1877" lon="106.8231"/>
    <node id="12" lat="-6.1878" lon="106.8231"/>
    <node id="13" lat="-6.1877" lon="106.823"/>
    <node id="14" lat="-6.1876" lon="106.8229"><tag k="shop" v="convenience"/><tag k="brand" v="Indomaret &amp; Point"/></node>
    <node id="15" lat="-6.1875" lon="106.8228"><tag k="natural" v="tree"/><tag k="species" v="Tamarindus indica"/></node>
    <way id="20"><nd ref="10"/><nd ref="11"/><nd ref="12"/><nd ref="13"/><tag k="building" v="yes"/></way>
  </osm>`;
  const elements = parseOsmXml(xml);

  assert.equal(elements.length, 3);
  assert.equal(elements.find((element) => element.id === '14').tags.brand, 'Indomaret & Point');
  const tree = elements.find((element) => element.id === '15');
  assert.equal(tree.tags.natural, 'tree');
  const building = elements.find((element) => element.id === '20');
  assert.equal(building.geometry.length, 4);
  assert.equal(building.geometry[1].lon, 106.8231);
});

test('OSM features become local metre coordinates and branded store POIs', () => {
  const scene = normalizeScene([
    {
      type: 'way',
      id: 1,
      tags: { building: 'yes', 'building:levels': '4' },
      geometry: [
        { lat: -6.1877, lon: 106.823 },
        { lat: -6.1877, lon: 106.8231 },
        { lat: -6.1878, lon: 106.8231 },
        { lat: -6.1877, lon: 106.823 },
      ],
    },
    {
      type: 'way',
      id: 2,
      tags: { highway: 'primary', lanes: '4' },
      geometry: [{ lat: -6.1877, lon: 106.823 }, { lat: -6.1878, lon: 106.823 }],
    },
    {
      type: 'node',
      id: 3,
      lat: -6.1877,
      lon: 106.823,
      tags: { shop: 'convenience', brand: 'Indomaret', name: 'Indomaret Sarinah' },
    },
    {
      type: 'node',
      id: 4,
      lat: -6.1875,
      lon: 106.8228,
      tags: { natural: 'tree', species: 'Tamarindus indica' },
    },
  ]);

  assert.equal(scene.meta.counts.buildings, 1);
  assert.equal(scene.meta.counts.roads, 1);
  assert.equal(scene.meta.counts.shops, 1);
  assert.equal(scene.meta.counts.trees, 1);
  assert.equal(scene.buildings[0].geometry[0][0], 0);
  assert.ok(scene.buildings[0].geometry[1][0] > 0);
  assert.equal(scene.shops[0].category, 'indomaret');
  assert.equal(scene.shops[0].name, 'Indomaret Sarinah');
  assert.equal(scene.trees.length, 1);
});

test('normalizer ignores unclosed polygons and store features without coordinates', () => {
  const scene = normalizeScene([
    {
      type: 'way',
      id: 1,
      tags: { building: 'yes' },
      geometry: [{ lat: -6.1877, lon: 106.823 }, { lat: -6.1878, lon: 106.8231 }, { lat: -6.1879, lon: 106.823 }],
    },
    { type: 'node', id: 2, tags: { shop: 'convenience', brand: 'Indomaret' } },
  ]);

  assert.equal(scene.meta.counts.buildings, 0);
  assert.equal(scene.meta.counts.shops, 0);
});

test('normalizer keeps mapped crossings and street objects at their OSM positions', () => {
  const scene = normalizeScene([
    {
      type: 'way',
      id: 21,
      tags: { highway: 'footway', footway: 'crossing', 'crossing:markings': 'yes' },
      geometry: [
        { lat: -6.1877, lon: 106.823 },
        { lat: -6.1877, lon: 106.8231 },
      ],
    },
    {
      type: 'way',
      id: 23,
      tags: { highway: 'footway', footway: 'crossing' },
      geometry: [
        { lat: -6.1876, lon: 106.823 },
        { lat: -6.1876, lon: 106.8231 },
      ],
    },
    {
      type: 'node',
      id: 22,
      lat: -6.1877,
      lon: 106.823,
      tags: { highway: 'street_lamp', name: 'Lampu Jalan' },
    },
  ]);

  assert.equal(scene.crossings.length, 1);
  assert.equal(scene.meta.counts.crossings, 1);
  assert.equal(scene.crossings[0].id, 'w21');
  assert.equal(scene.meta.counts.streetFeatures, 1);
  assert.deepEqual(scene.streetFeatures, [
    {
      id: 'n22',
      kind: 'street_lamp',
      name: 'Lampu Jalan',
      tags: { highway: 'street_lamp', name: 'Lampu Jalan' },
      position: [0, 0],
    },
  ]);
});
