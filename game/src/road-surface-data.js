// Data murni (tanpa THREE/kanvas) untuk tekstur aspal realistis: retakan, tambalan, noda oli, dan butiran kerikil.
// Semua koordinat 0..1 pada satu ubin yang bisa disambung (tileable); deterministik lewat seed supaya tes stabil.
export const ASPHALT_TILE_M = 16; // satu ulangan tekstur = 16 m di dunia (dipetakan lewat koordinat dunia, bukan UV kotak)
export const ASPHALT_TEX_SIZE = 512;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rincian satu ubin aspal: { cracks, patches, stains, grains }. Semua nilai posisi/ukuran dalam 0..1 (satuan ubin). */
export function asphaltDetail(seed = 2027) {
  const r = mulberry32(seed);
  const cracks = [];
  for (let i = 0; i < 4; i++) {
    let x = r();
    let y = r();
    let ang = r() * Math.PI * 2;
    const pts = [[x, y]];
    const steps = 4 + Math.floor(r() * 5);
    for (let k = 0; k < steps; k++) {
      ang += (r() - 0.5) * 0.9;
      const len = 0.008 + r() * 0.018;
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      pts.push([x, y]);
    }
    cracks.push(Object.freeze({ pts, width: 0.45 + r() * 0.65 })); // lebar dalam piksel kanvas
  }
  const patches = [];
  for (let i = 0; i < 3; i++) patches.push(Object.freeze({ x: r(), y: r(), w: 0.02 + r() * 0.05, h: 0.02 + r() * 0.05, shade: (r() - 0.5) * 0.06 }));
  const stains = [];
  for (let i = 0; i < 3; i++) stains.push(Object.freeze({ x: r(), y: r(), rx: 0.008 + r() * 0.012, ry: 0.008 + r() * 0.012, alpha: 0.06 + r() * 0.08 }));
  return Object.freeze({ cracks: Object.freeze(cracks), patches: Object.freeze(patches), stains: Object.freeze(stains), grains: 1800 });
}

/** Potongan GLSL: ubah UV peta (warna, kekasaran, bump) menjadi koordinat dunia XZ / ubin, supaya aspal tidak melar di kotak jalan yang panjang. */
export function asphaltVertexChunk(tileM = ASPHALT_TILE_M) {
  return `
  vec4 aWp = modelMatrix * vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    aWp = modelMatrix * instanceMatrix * vec4( transformed, 1.0 );
  #endif
  vec2 aUv = aWp.xz / ${tileM.toFixed(1)};
  #ifdef USE_MAP
    vMapUv = aUv;
  #endif
  #ifdef USE_ROUGHNESSMAP
    vRoughnessMapUv = aUv;
  #endif
  #ifdef USE_BUMPMAP
    vBumpMapUv = aUv;
  #endif
`;
}
