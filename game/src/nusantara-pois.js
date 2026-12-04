// Nusantara: tempat nyata Jakarta (Alfamart, Indomaret, SPBU, halte, lampu lalu lintas, dll) dari data OpenStreetMap.
// Posisi dan nama dari data/jakarta-pois.json (diambil GitHub Actions); model low-poly ringan dan dipakai bersama
// lewat InstancedMesh. Toko dan bank ditandai papan di tiang karena gedungnya sudah digambar peta OSM.
import * as THREE from 'three';
import { CATEGORIES, parsePois, computePoiPoses, createPoiIndex, countByCategory, signalState } from './nusantara-pois-data.js';

const LABEL_RADIUS = 70; // m; nama tempat muncul bila pemain sedekat ini
const LABEL_COUNT = 8;
const SIGNAL_UPDATE = 0.5; // detik

const SIGNAL_COLOR = { green: new THREE.Color(0x27e06a), yellow: new THREE.Color(0xffd23a), red: new THREE.Color(0xff3b30) };

// Bagian model per jenis: geometri + bahan + posisi lokal tiap salinan (x, y, z dari titik data).
function partsFor(kind, color, mats) {
  const accent = new THREE.MeshLambertMaterial({ color });
  const parts = [];
  const add = (geometry, material, offsets) => parts.push({ geometry, material, offsets });
  if (kind === 'pin') {
    add(new THREE.CylinderGeometry(0.1, 0.14, 3.4, 6), mats.pole, [[0, 1.7, 0]]);
    add(new THREE.BoxGeometry(3.8, 1.25, 0.4), mats.white, [[0, 3.05, 0]]);
    add(new THREE.BoxGeometry(3.35, 0.85, 0.12), accent, [[0, 3.05, 0.25]]);
  } else if (kind === 'spbu') {
    add(new THREE.BoxGeometry(8, 3.5, 6), mats.white, [[0, 1.75, 0]]);
    add(new THREE.BoxGeometry(22, 0.7, 14), accent, [[0, 5.6, 9]]);
    add(new THREE.CylinderGeometry(0.3, 0.3, 5.4, 8), mats.pole, [[-8, 2.7, 4], [8, 2.7, 4], [-8, 2.7, 14], [8, 2.7, 14]]);
  } else if (kind === 'halte') {
    add(new THREE.BoxGeometry(5.1, 0.16, 2), new THREE.MeshLambertMaterial({ color: 0x9b9b94 }), [[0, 0.08, 0]]);
    add(new THREE.BoxGeometry(5.2, 0.25, 2.2), accent, [[0, 2.7, 0]]);
    add(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), mats.pole, [[-2.4, 1.3, 0.9], [2.4, 1.3, 0.9]]);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), mats.pole, [[-1.6, 0.25, 0.5], [1.6, 0.25, 0.5]]);
    add(new THREE.BoxGeometry(4.6, 0.12, 0.5), mats.pole, [[0, 0.5, 0.5]]);
  } else if (kind === 'lampu') {
    add(new THREE.CylinderGeometry(0.1, 0.1, 6.5, 6), mats.pole, [[0, 3.25, 0]]);
    add(new THREE.BoxGeometry(0.45, 1.2, 0.45), mats.dark, [[0, 6.3, 0]]);
  }
  return parts;
}

function labelTexture(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.beginPath();
  g.roundRect(2, 2, 252, 60, 14);
  g.fill();
  g.fillStyle = '#fff';
  g.font = 'bold 26px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let t = text;
  while (g.measureText(t).width > 236 && t.length > 4) t = `${t.slice(0, -2)}…`;
  g.fillText(t, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function setLabelTexture(material, texture) {
  if (material.map === texture) return;
  const needsProgramUpdate = material.map === null;
  material.map = texture;
  if (needsProgramUpdate) material.needsUpdate = true;
}

// url = alamat jakarta-pois.json. Melempar galat bila data tidak ada/tidak valid (dunia tetap jalan tanpa tempat).
export async function createPois(scene, geo, { url }) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Data tempat belum ada (${res.status})`);
  const { pois, meta } = parsePois(await res.json());
  const poses = computePoiPoses(pois, (lat, lon) => geo.latLonToWorld(lat, lon));
  const index = createPoiIndex(poses);

  const mats = {
    pole: new THREE.MeshLambertMaterial({ color: 0x8d949b }),
    dark: new THREE.MeshLambertMaterial({ color: 0x23272b }),
    white: new THREE.MeshLambertMaterial({ color: 0xf2f2ee }),
  };
  const root = new THREE.Group();
  root.name = 'nusantara-pois';
  const m4 = new THREE.Matrix4();
  const owned = [];

  // Satu set InstancedMesh per kategori.
  const byCat = new Map();
  for (const pose of poses) {
    const list = byCat.get(pose.poi.cat);
    if (list) list.push(pose);
    else byCat.set(pose.poi.cat, [pose]);
  }
  for (const [cat, list] of byCat) {
    const def = CATEGORIES[cat];
    for (const part of partsFor(def.kind, def.color, mats)) {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length * part.offsets.length);
      let i = 0;
      for (const pose of list) {
        for (const [ox, oy, oz] of part.offsets) mesh.setMatrixAt(i++, m4.makeTranslation(pose.x + ox, oy, pose.z + oz));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false; // bola pembatas instance sangat besar; kabut yang menyembunyikan yang jauh
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
      owned.push(part.geometry);
      if (part.material !== mats.pole && part.material !== mats.dark && part.material !== mats.white) owned.push(part.material);
    }
  }

  // Lampu lalu lintas: bola lampu yang warnanya berganti (siklus simulasi, posisi dari OSM).
  const signals = byCat.get('lampu') || [];
  let signalMesh = null;
  if (signals.length) {
    const lamp = new THREE.SphereGeometry(0.3, 8, 6);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    signalMesh = new THREE.InstancedMesh(lamp, lampMat, signals.length);
    signals.forEach((pose, i) => {
      signalMesh.setMatrixAt(i, m4.makeTranslation(pose.x, 6.5, pose.z));
      signalMesh.setColorAt(i, SIGNAL_COLOR.green);
    });
    signalMesh.frustumCulled = false;
    root.add(signalMesh);
    owned.push(lamp, lampMat);
  }
  scene.add(root);

  // Papan nama untuk tempat terdekat (kolam sprite kecil).
  const labelable = (pose) => CATEGORIES[pose.poi.cat].kind !== 'lampu';
  const texCache = new Map();
  const getTex = (text) => {
    let t = texCache.get(text);
    if (!t) {
      if (texCache.size >= 64) {
        const [oldKey, oldTex] = texCache.entries().next().value;
        oldTex.dispose();
        texCache.delete(oldKey);
      }
      t = labelTexture(text);
      texCache.set(text, t);
    }
    return t;
  };
  const sprites = [];
  for (let i = 0; i < LABEL_COUNT; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    s.scale.set(3.4, 0.85, 1);
    s.visible = false;
    root.add(s);
    sprites.push(s);
  }

  let labelTimer = 0;
  let signalTimer = SIGNAL_UPDATE;
  return {
    stats: { total: poses.length, counts: countByCategory(pois), meta },
    blocks: (x, z, radius) => index.blocks(x, z, radius),
    nearest: (x, z, max, count) => index.nearest(x, z, max, count),
    // dt = detik sejak frame lalu, tSec = waktu berjalan (detik).
    update(px, pz, dt, tSec) {
      labelTimer += dt;
      if (labelTimer >= 0.25) {
        labelTimer = 0;
        const near = index.nearest(px, pz, LABEL_RADIUS, LABEL_COUNT, labelable);
        sprites.forEach((s, i) => {
          const hit = near[i];
          if (!hit) { s.visible = false; return; }
          const { poi } = hit.pose;
          setLabelTexture(s.material, getTex(poi.name || CATEGORIES[poi.cat].label));
          const isPin = CATEGORIES[poi.cat].kind === 'pin';
          s.position.set(hit.pose.x, isPin ? 3.05 : 8, hit.pose.z);
          s.scale.set(isPin ? 3.4 : 8, isPin ? 0.85 : 2, 1);
          s.visible = true;
        });
      }
      signalTimer += dt;
      if (signalMesh && signalTimer >= SIGNAL_UPDATE) {
        signalTimer = 0;
        signals.forEach((pose, i) => signalMesh.setColorAt(i, SIGNAL_COLOR[signalState(pose.poi.id, tSec)]));
        signalMesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      scene.remove(root);
      for (const o of owned) o.dispose();
      for (const m of Object.values(mats)) m.dispose();
      for (const t of texCache.values()) t.dispose();
      for (const s of sprites) s.material.dispose();
    },
  };
}
