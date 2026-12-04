// Nusantara: gambar jalan hotel NIKORA di dunia peta + garis rute. Data dan hitungan: nusantara-hotel.js dan nusantara-hotel-route.js.
// Ringan untuk HP: satu mesh untuk seluruh aspal, satu mesh untuk rute, disembunyikan bila jauh.
import * as THREE from 'three';
import { HIGHWAY_SEGMENTS } from './highway.js';

const ROAD_Y = 0.08;
const CONNECTOR_WIDTH = 20; // m: lebar jalan penghubung gerbang -> jalan OSM
const SHOW_DISTANCE = 2200 + 700; // jarak kabut Nusantara + setengah panjang jaringan hotel

/**
 * Aspal Lingkar dan keempat lengan (persegi panjang dari HIGHWAY_SEGMENTS, diputar ke bingkai hotel), jalan penghubung gerbang -> jalan OSM,
 * plus tiang merah di tiap gerbang yang masih jalan buntu.
 */
export function createHotelRoads(scene, hotel) {
  const root = new THREE.Group();
  root.name = 'nusantara-hotel-roads';
  const mat = new THREE.MeshLambertMaterial({
    color: 0x484b4f, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const positions = [];
  const quad = (c) => { for (const i of [0, 1, 2, 0, 2, 3]) positions.push(c[i].x, ROAD_Y, c[i].z); };
  for (const seg of HIGHWAY_SEGMENTS) {
    const [x0, z0, x1, z1] = seg.rect;
    quad([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => hotel.toWorld(x, z)));
  }
  // Jalan penghubung: pita lurus dari ujung gerbang ke titik di jalan OSM, ujungnya diperpanjang setengah lebar supaya menutup sambungan.
  const half = CONNECTOR_WIDTH / 2;
  for (const { a, b } of hotel.connectors) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ux = dx / len;
    const uz = dz / len;
    const ax = a.x - ux * half;
    const az = a.z - uz * half;
    const bx = b.x + ux * half;
    const bz = b.z + uz * half;
    const nx = -uz * half;
    const nz = ux * half;
    quad([{ x: ax + nx, z: az + nz }, { x: ax - nx, z: az - nz }, { x: bx - nx, z: bz - nz }, { x: bx + nx, z: bz + nz }]);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const asphalt = new THREE.Mesh(geom, mat);
  asphalt.frustumCulled = false;
  root.add(asphalt);

  // Jalan buntu = jalan terpotong: beri tiang merah supaya terlihat di peta sampai disambung ke jalan OSM.
  const postMat = new THREE.MeshBasicMaterial({ color: 0xd22d2d });
  const postGeom = new THREE.CylinderGeometry(1.5, 1.5, 8, 8);
  for (const id of hotel.deadEnds) {
    const p = hotel.network.nodes[id];
    const post = new THREE.Mesh(postGeom, postMat);
    post.position.set(p.x, 4, p.z);
    root.add(post);
  }
  scene.add(root);

  return {
    update(px, pz) {
      const visible = Math.hypot(px - hotel.center.x, pz - hotel.center.z) < SHOW_DISTANCE;
      if (root.visible !== visible) root.visible = visible;
    },
    dispose() {
      scene.remove(root);
      geom.dispose();
      postGeom.dispose();
      mat.dispose();
      postMat.dispose();
    },
  };
}

/** Garis rute (pita lebar `width` m) di atas peta. set(pts) menerima pts dari planRoute; ujung tiap ruas diperpanjang setengah lebar supaya tikungan tidak berlubang. */
export function createRouteRibbon(scene, { width = 3, y = 0.4, color = 0x2f9bff } = {}) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthTest: false });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const half = width / 2;
  return {
    set(pts) {
      const pos = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const dx = pts[i + 1].x - pts[i].x;
        const dz = pts[i + 1].z - pts[i].z;
        const len = Math.hypot(dx, dz);
        if (len < 0.01) continue;
        const ux = dx / len;
        const uz = dz / len;
        const ax = pts[i].x - ux * half;
        const az = pts[i].z - uz * half;
        const bx = pts[i + 1].x + ux * half;
        const bz = pts[i + 1].z + uz * half;
        const nx = -uz * half;
        const nz = ux * half;
        pos.push(ax + nx, y, az + nz, ax - nx, y, az - nz, bx + nx, y, bz + nz, bx + nx, y, bz + nz, ax - nx, y, az - nz, bx - nx, y, bz - nz);
      }
      mesh.geometry.dispose();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      mesh.geometry = g;
      mesh.visible = pos.length > 0;
    },
    clear() {
      mesh.visible = false;
    },
    dispose() {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mat.dispose();
    },
  };
}
