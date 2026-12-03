// Nusantara: model 3D low-poly prosedural landmark Jakarta, dipasang di koordinat aslinya.
// Ringan untuk HP: bahan dipakai bersama, segmen sedikit, tanpa bayangan, matriks dibekukan, disembunyikan bila jauh.
// Data posisi dan tabrakan ada di nusantara-landmarks-data.js (dites terpisah).
import * as THREE from 'three';
import { LANDMARKS, computePoses, createCollisionIndex } from './nusantara-landmarks-data.js';

const SHOW_DISTANCE = 2200; // m; sama dengan jarak kabut Nusantara

function makeMaterials() {
  const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  return {
    stone: lambert(0xd9d4c7),
    marble: lambert(0xf2efe8),
    cream: lambert(0xece4d3),
    white: lambert(0xf7f4ee),
    roofGrey: lambert(0x7b7f84),
    roofDark: lambert(0x6a6560),
    tan: lambert(0xd9c9a8),
    water: lambert(0x4f93b8),
    gold: lambert(0xe2b53a, { emissive: 0x6b4e08 }),
    dome: lambert(0xdedcd6),
    figure: lambert(0xb08a4a),
  };
}

// y0 = tinggi dasar kotak; x,z = pusat.
function box(g, mat, w, h, d, x, y0, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y0 + h / 2, z);
  g.add(m);
  return m;
}
function cyl(g, mat, rTop, rBottom, h, seg, x, y0, z, rotY = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat);
  m.position.set(x, y0 + h / 2, z);
  m.rotation.y = rotY;
  g.add(m);
  return m;
}
function cone(g, mat, r, h, seg, x, y0, z, rotY = 0) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.position.set(x, y0 + h / 2, z);
  m.rotation.y = rotY;
  g.add(m);
  return m;
}
// Segitiga (kuda-kuda/tympanum) di bidang XY, tebal dalam z, mulai dari z0.
function gable(g, mat, width, height, depth, x, y0, z0) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), mat);
  m.position.set(x, y0, z0);
  g.add(m);
  return m;
}

const BUILDERS = {
  // Obelisk 132 m: pelataran, cawan, tugu, pelataran puncak, lidah api emas.
  monas(g, m) {
    box(g, m.stone, 45, 6, 45, 0, 0, 0);
    box(g, m.stone, 32, 10, 32, 0, 6, 0);
    cyl(g, m.marble, 2.4, 6.5, 100, 4, 0, 16, 0, Math.PI / 4);
    box(g, m.stone, 11, 4, 11, 0, 100, 0);
    cone(g, m.gold, 2.6, 16, 8, 0, 116, 0);
  },

  // Tugu Selamat Datang: kolam bundar, tiang tinggi, sepasang patung dengan tangan terangkat (~30 m).
  'tugu-selamat-datang'(g, m) {
    cyl(g, m.stone, 21, 21, 0.9, 24, 0, 0, 0);
    cyl(g, m.water, 20, 20, 0.95, 24, 0, 0, 0);
    box(g, m.stone, 4, 22, 4, 0, 0.9, 0);
    box(g, m.stone, 5.2, 1, 5.2, 0, 22.9, 0);
    for (const s of [-1, 1]) {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 3.6, 3, 8), m.figure);
      body.position.set(s * 1.2, 23.9 + 2.7, 0);
      g.add(body);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.4, 0.4), m.figure);
      arm.position.set(s * 2.4, 23.9 + 5.6, 0);
      arm.rotation.z = -s * 0.55; // tangan terangkat menyambut
      g.add(arm);
    }
  },

  // Istana Merdeka: bangunan putih berpilar, serambi depan menghadap selatan (+z).
  'istana-merdeka'(g, m) {
    box(g, m.white, 64, 12, 77, 0, 0, 0);
    box(g, m.roofGrey, 66, 1, 79, 0, 12, 0);
    for (const x of [-20, -12, -4, 4, 12, 20]) cyl(g, m.white, 0.8, 0.8, 12, 8, x, 0, 38.5);
    box(g, m.white, 48, 1, 10, 0, 12, 42.5);
    gable(g, m.white, 48, 5, 1, 0, 13, 47.5);
  },

  // Masjid Istiqlal: blok marmer besar, kubah utama, satu menara 96 m di sudut tenggara.
  istiqlal(g, m) {
    box(g, m.marble, 120, 20, 90, 0, 0, 0);
    box(g, m.stone, 100, 6, 70, 0, 20, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(24, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.dome);
    dome.position.set(0, 26, 0);
    g.add(dome);
    cone(g, m.gold, 0.7, 6, 6, 0, 50, 0);
    box(g, m.marble, 7, 86, 7, 68, 0, 52);
    cone(g, m.stone, 5.2, 10, 4, 68, 86, 52, Math.PI / 4);
    cone(g, m.gold, 0.5, 4, 6, 68, 96, 52);
  },

  // Katedral: ruang utama beratap pelana, tiga menara runcing di muka (selatan).
  katedral(g, m) {
    box(g, m.cream, 28, 20, 58, 0, 0, 0);
    gable(g, m.roofDark, 28.6, 7, 58, 0, 20, -29);
    for (const [x, h, rc, rh] of [[-9, 34, 3.8, 16], [9, 34, 3.8, 16], [0, 30, 4.2, 22]]) {
      box(g, m.cream, 5, h, 5, x, 0, 29);
      cone(g, m.roofDark, rc, rh, 8, x, h, 29);
    }
  },

  // Stasiun Gambir: gedung utama, atap baja lebar ke arah peron, menara jam.
  gambir(g, m) {
    box(g, m.tan, 70, 14, 22, 0, 0, 0);
    box(g, m.roofGrey, 74, 1.2, 26, 0, 14, 0);
    box(g, m.roofGrey, 120, 0.8, 16, 0, 11, -19);
    for (const x of [-50, -25, 0, 25, 50]) cyl(g, m.stone, 0.4, 0.4, 11, 6, x, 0, -25);
    box(g, m.tan, 4, 24, 4, 0, 14, 8);
    cyl(g, m.white, 1.4, 1.4, 0.3, 12, 0, 33, 10.2).rotation.x = Math.PI / 2;
  },
};

// Pasang semua landmark. geo = ThreeGeoPlay (dipakai untuk latLonToWorld).
export function createLandmarks(scene, geo) {
  const mats = makeMaterials();
  const poses = computePoses(LANDMARKS, (lat, lon) => geo.latLonToWorld(lat, lon));
  const root = new THREE.Group();
  root.name = 'nusantara-landmarks';
  const groups = [];

  for (const pose of poses) {
    const g = new THREE.Group();
    g.name = `landmark:${pose.def.id}`;
    BUILDERS[pose.def.id](g, mats);
    g.position.set(pose.x, 0, pose.z);
    g.rotation.y = pose.yaw;
    g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); // statis: matriks dibekukan
    g.matrixAutoUpdate = false;
    g.updateMatrix();
    groups.push({ pose, g });
    root.add(g);
  }
  scene.add(root);

  const index = createCollisionIndex(poses);
  return {
    poses,
    blocks: (x, z, radius) => index.blocks(x, z, radius),
    // Sembunyikan landmark yang jauh dari pemain.
    update(px, pz) {
      for (const { pose, g } of groups) {
        const visible = Math.hypot(px - pose.x, pz - pose.z) < SHOW_DISTANCE + pose.reach;
        if (g.visible !== visible) g.visible = visible;
      }
    },
    dispose() {
      scene.remove(root);
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const mt of Object.values(mats)) mt.dispose();
    },
  };
}
