import * as THREE from 'three';
import { ASPHALT_TEX_SIZE, ASPHALT_TILE_M, asphaltDetail, asphaltVertexChunk } from './road-surface-data.js';

// Aspal realistis (THREE): butiran kerikil, tambalan, retakan, noda oli, dan kekasaran yang bervariasi (noda oli lebih licin/mengilap).
// Tekstur dipetakan dengan koordinat dunia (XZ), jadi sama rapatnya di jalan sepanjang kilometer maupun di parkiran.
// Hanya tampilan: tidak mengubah geometri, tabrakan, atau fisika (vehicle.js tetap mengenali jalan dari data, bukan dari bahan).

const wrapDraw = (size, draw) => {
  for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) draw(ox, oy);
};

/** Tiga kanvas satu ubin: warna, kekasaran (di kanal hijau), dan bump (tinggi). Hanya dipanggil di peramban. */
export function asphaltCanvases(size = ASPHALT_TEX_SIZE, seed = 2027) {
  const d = asphaltDetail(seed);
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c;
  };
  const color = mk();
  const rough = mk();
  const bump = mk();
  const gc = color.getContext('2d');
  const gr = rough.getContext('2d');
  const gb = bump.getContext('2d');
  gc.fillStyle = '#4a4c52'; // dasar abu aspal (dikalikan warna bahan, jadi tetap gelap)
  gc.fillRect(0, 0, size, size);
  gr.fillStyle = 'rgb(0,230,0)'; // kekasaran dasar tinggi (≈0,9)
  gr.fillRect(0, 0, size, size);
  gb.fillStyle = '#808080';
  gb.fillRect(0, 0, size, size);

  // tambalan kecil berkontras rendah agar tidak tampak sebagai bercak besar dari jauh
  for (const p of d.patches) {
    wrapDraw(size, (ox, oy) => {
      const v = Math.round(255 * (0.29 + p.shade));
      gc.fillStyle = `rgb(${v},${v},${v + 4})`;
      gc.fillRect(p.x * size + ox, p.y * size + oy, p.w * size, p.h * size);
      gb.fillStyle = 'rgba(120,120,120,0.12)';
      gb.fillRect(p.x * size + ox, p.y * size + oy, p.w * size, p.h * size);
    });
  }
  // butiran kerikil: titik terang/gelap kecil, juga menjadi tinggi bump
  let s = seed * 7 + 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < d.grains * (size / 512) ** 2; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const l = rnd();
    const v = Math.round(62 + l * 42);
    gc.fillStyle = `rgba(${v},${v},${v + 3},0.22)`;
    gc.fillRect(x, y, 1 + (l > 0.9 ? 1 : 0), 1 + (l > 0.9 ? 1 : 0));
    gb.fillStyle = `rgba(${l > 0.5 ? 255 : 0},${l > 0.5 ? 255 : 0},${l > 0.5 ? 255 : 0},0.08)`;
    gb.fillRect(x, y, 1, 1);
  }
  // noda oli: elips gelap, lebih licin
  for (const t of d.stains) {
    wrapDraw(size, (ox, oy) => {
      gc.fillStyle = `rgba(18,18,22,${t.alpha})`;
      gc.beginPath();
      gc.ellipse(t.x * size + ox, t.y * size + oy, t.rx * size, t.ry * size, 0, 0, Math.PI * 2);
      gc.fill();
      gr.fillStyle = `rgba(0,120,0,${Math.min(1, t.alpha * 2)})`;
      gr.beginPath();
      gr.ellipse(t.x * size + ox, t.y * size + oy, t.rx * size, t.ry * size, 0, 0, Math.PI * 2);
      gr.fill();
    });
  }
  // retakan: garis gelap berkelok, lebih kasar, dan cekung di bump
  for (const c of d.cracks) {
    wrapDraw(size, (ox, oy) => {
      for (const [g, style, w] of [[gc, 'rgba(16,17,20,0.55)', c.width], [gr, 'rgb(0,255,0)', c.width + 1], [gb, '#000000', c.width + 0.8]]) {
        g.strokeStyle = style;
        g.lineWidth = w;
        g.lineJoin = 'round';
        g.beginPath();
        c.pts.forEach(([x, y], i) => (i ? g.lineTo(x * size + ox, y * size + oy) : g.moveTo(x * size + ox, y * size + oy)));
        g.stroke();
      }
    });
  }
  return { color, rough, bump };
}

/**
 * Bahan aspal dengan tekstur dunia. `color` = pengali warna (pertahankan abu gelap lama supaya suasana malam tidak berubah),
 * `roughness` = pengali kekasaran, `bumpScale` = kuatnya kerikil. Mengembalikan { material, textures } agar pemanggil bisa dispose.
 */
export function makeAsphaltMaterial({ color = 0x2c2e33, roughness = 1, bumpScale = 0.6, anisotropy = 8, seed = 2027, size = ASPHALT_TEX_SIZE } = {}) {
  const { color: cc, rough, bump } = asphaltCanvases(size, seed);
  const mkTex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
    return t;
  };
  const map = mkTex(cc, true);
  const roughnessMap = mkTex(rough, false);
  const bumpMap = mkTex(bump, false);
  const material = new THREE.MeshStandardMaterial({ color, map, roughnessMap, bumpMap, bumpScale, roughness, metalness: 0 });
  material.userData.asphaltTileM = ASPHALT_TILE_M;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n${asphaltVertexChunk()}`);
  };
  material.customProgramCacheKey = () => 'nikora-asphalt-world-uv';
  return { material, textures: [map, roughnessMap, bumpMap] };
}
