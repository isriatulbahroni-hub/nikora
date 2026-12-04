// Nusantara: dunia peta nyata (OpenStreetMap) untuk NIKORA. Langkah 1: area percobaan Sarinah–Thamrin.
// Peta: lm-three-geo-play (MIT). Belum ada multiplayer, cuaca nyata, atau ruang acara di sini.
import * as THREE from 'three';
import { ThreeGeoPlay } from 'lm-three-geo-play';
import { createBuildings } from './nusantara-buildings.js';
import { createLandmarks } from './nusantara-landmarks.js';
import { createPois } from './nusantara-pois.js';
import { createVegetation, ROAD_WIDTHS_METERS } from './nusantara-vegetation.js';
import { createRoadMarkings } from './nusantara-road-markings.js';
import { createStreetscape } from './nusantara-streetscape.js';
import { applyLandCoverColors, applyLandUseColors } from './nusantara-ground.js';
import { createWaterCollision } from './nusantara-water.js';
import { CATEGORIES } from './nusantara-pois-data.js';
import { makeAsphaltMaterial } from './road-surface.js';
import { createHotelNetwork, parseHotelParam } from './nusantara-hotel.js';
import { createHotelRoads, createRouteRibbon } from './nusantara-hotel-roads.js';
import { planRoute, routeGaps } from './nusantara-hotel-route.js';
import { createQualityGovernor, profileFromSearch, QUALITY_PROFILES, settingsForProfile } from './quality.js';

// Mode pesisir memakai titik Pantai Laguna dari OSM; mode utama tetap Sarinah–Thamrin.
const isCoastPreview = new URLSearchParams(location.search).get('area') === 'pesisir';
const START_AREA = isCoastPreview
  ? {
      name: 'Pantai Laguna, Ancol',
      description: 'Mode tinjau pesisir OSM · WASD/panah jalan · Shift lari · seret untuk memutar kamera',
      origin: { lat: -6.1224326, lon: 106.8414099 },
    }
  : {
      name: 'Jakarta Pusat, Indonesia',
      description: 'Jelajahi Sarinah–Thamrin · WASD/panah jalan · Shift lari · seret untuk memutar kamera',
      origin: { lat: -6.1877, lon: 106.823 },
    };
const ORIGIN = START_AREA.origin;
const TILE_URL = 'https://tiles.openfreemap.org/planet';
const WALK = 5; // m/detik
const RUN = 11; // m/detik
const RADIUS = 0.45; // jari-jari tubuh pemain untuk tabrakan (m)
const BODY_TOP = 2; // parts bangunan yang dasarnya di atas ini bisa dilewati di bawahnya
// Tingkat terendah pengatur kualitas adaptif: 2 = resolusi tidak jatuh di bawah 1x (tingkat 3 = 0,75x membuat fasad buram
// dan tepi jalan bergerigi, seperti di hotel).
const MAX_ADAPTIVE_TIER = 2;

const rootEl = document.getElementById('nusantara-root');
const statusEl = document.getElementById('status');
const positionEl = document.getElementById('position');
const nearbyNoteEl = document.getElementById('nearby-note');
const nearbyListEl = document.getElementById('nearby-list');
const loadingEl = document.getElementById('loading');
const qualitySelect = document.getElementById('quality-profile');
qualitySelect.value = profileFromSearch(location.search, qualitySelect.value);
const qualityGovernor = createQualityGovernor({
  deviceRatio: window.devicePixelRatio || 1,
  cap: QUALITY_PROFILES.WEB.cap,
  floor: QUALITY_PROFILES.WEB.tier,
  maxTier: MAX_ADAPTIVE_TIER,
});
let selectedQualityProfile = qualitySelect.value;
let activeQuality = settingsForProfile(selectedQualityProfile, window.devicePixelRatio || 1, qualityGovernor.tier);
let streetscape = null;
document.getElementById('area-name').textContent = START_AREA.name;
document.getElementById('area-description').textContent = START_AREA.description;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ec5e8);
const FOG_FAR_BY_TIER = [10000, 8000, 4500, 2200];
scene.fog = new THREE.Fog(0x9ec5e8, 600, FOG_FAR_BY_TIER[activeQuality.tier]);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 1, 20000);
const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true });
renderer.setPixelRatio(activeQuality.ratio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = activeQuality.shadows;
rootEl.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(200, 400, 150);
sun.castShadow = activeQuality.shadows;
scene.add(sun);

// Pemain: avatar sederhana (pengganti sementara; avatar NIKORA menyusul).
const player = new THREE.Group();
const body = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.35, 0.9, 4, 12),
  new THREE.MeshLambertMaterial({ color: 0xc9a24b }),
);
body.position.y = 0.8;
const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.25, 16, 12),
  new THREE.MeshLambertMaterial({ color: 0xf1d3b0 }),
);
head.position.y = 1.6;
player.add(body, head);
scene.add(player);

const geo = new ThreeGeoPlay(scene, camera, renderer, {
  tileUrl: TILE_URL,
  originLatLon: ORIGIN,
  zoomLevel: 14,
  renderDistance: activeQuality.renderDistance,
  unitsPerMeter: 1, // 1 satuan dunia = 1 meter
  // Library menggambar "lantai tak terlihat" (bidang kedalaman) selebar (2·renderDistance+1) tile,
  // ±7 km di HP, hanya dari 2 segitiga. Kedalamannya dibulatkan GPU HP dengan galat lebih besar dari
  // offset yang disediakan library, sehingga lapisan jalan/rumput gagal uji kedalaman beberapa frame
  // dan hanya lapisan dasar abu-abu yang terlihat (tanah "berkedip" saat berjalan).
  // Kita tidak butuh lantai itu: tidak ada yang berada di bawah tanah, dan latar langit memakai scene.background.
  occludeBelowGround: false,
});
// Jarak muat peta hanya diubah bila memang berbeda: setiap perubahan memuat ulang kotak peta (jalan muncul/hilang di HP).
let appliedRenderDistance = activeQuality.renderDistance;
function applyQualityProfile(name, tier = qualityGovernor.tier) {
  const next = settingsForProfile(name, window.devicePixelRatio || 1, tier);
  const ratioChanged = next.ratio !== activeQuality.ratio;
  selectedQualityProfile = name;
  activeQuality = next;
  if (ratioChanged) {
    renderer.setPixelRatio(next.ratio);
    renderer.setSize(innerWidth, innerHeight);
  }
  renderer.shadowMap.enabled = next.shadows;
  sun.castShadow = next.shadows;
  scene.fog.far = FOG_FAR_BY_TIER[next.tier];
  if (next.renderDistance !== appliedRenderDistance) {
    appliedRenderDistance = next.renderDistance;
    geo.getMapConfig().set({ renderDistance: next.renderDistance });
  }
  if (streetscape) streetscape.setTier(next.tier);
}
qualitySelect.addEventListener('change', () => applyQualityProfile(qualitySelect.value));
const mapStyle = geo.getMapStyle();
mapStyle.backgroundLayer.material.color.setHex(0x918d7a);
mapStyle.buildingLayer.isVisible = false;
applyLandUseColors(mapStyle.landUseLayer);
applyLandCoverColors(mapStyle.landCoverLayer);
// Anisotropi tinggi menjaga tekstur aspal tetap tajam di jalan yang membentang jauh (tidak berubah jadi bercak buram).
const asphalt = makeAsphaltMaterial({
  color: 0xc2c4c6,
  bumpScale: 0.12,
  anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
});
const roadEdge = new THREE.MeshBasicMaterial({ color: 0x202326 });
for (const [name, width] of Object.entries(ROAD_WIDTHS_METERS)) {
  const road = mapStyle.transportationLayer.getTypeByName(name);
  if (!road) continue;
  road.material = asphalt.material;
  road.lineWidthMeters = width;
  road.outlineMaterial = roadEdge;
  road.outlineWidthMeters = 0.4;
}
const waterColors = {
  ocean: 0x347f91,
  river: 0x43899a,
  lake: 0x43899a,
  pond: 0x4b8993,
  dock: 0x3e7985,
  swimming_pool: 0x4b95a5,
};
for (const [name, color] of Object.entries(waterColors)) {
  const water = mapStyle.waterLayer.getTypeByName(name);
  if (water && water.material) water.material.color.setHex(color);
}
for (const name of ['river', 'stream', 'tidal_channel', 'flowline', 'canal', 'drain']) {
  const waterway = mapStyle.waterwayLayer.getTypeByName(name);
  if (waterway && waterway.material) waterway.material.color.setHex(0x43899a);
}
const buildings = createBuildings(geo);
const vegetation = createVegetation(geo);
createRoadMarkings(geo);
streetscape = createStreetscape(geo, activeQuality.tier);
const water = createWaterCollision(geo);
geo.setFollowTarget(player);
geo.addEventListener('sourceerror', (e) => {
  statusEl.textContent = e.willRetry ? 'Peta gagal dimuat, mencoba lagi…' : 'Peta gagal dimuat (cek koneksi).';
});
addEventListener('online', () => geo.retryDownloads());
geo.start();

// Landmark Jakarta (Monas, Bundaran HI, Istana Merdeka, Istiqlal, Katedral, Gambir) di koordinat aslinya.
const landmarks = createLandmarks(scene, geo);

// Hotel NIKORA di peta: Lingkar + empat lengan jalan dari peta hotel, dipasang di jangkar lat/lon (nusantara-hotel.js; geser lewat ?hotel=lat,lon,arah).
// Tiang merah = ujung jalan hotel yang belum tersambung ke jalan OSM (jalan terpotong). Rute: ?tujuan=hotel|villa|hall|royal|masjid (garis biru dari posisi pemain).
const hotel = createHotelNetwork((lat, lon) => geo.latLonToWorld(lat, lon), parseHotelParam(location.search));
const hotelRoads = createHotelRoads(scene, hotel);
const routeRibbon = createRouteRibbon(scene);
const routeTarget = new URLSearchParams(location.search).get('tujuan');
const APPROACH_MAX = 400; // m: lebih jauh dari ini dari jalan hotel, rute tidak digambar
const fmtMeters = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
const hotelNote = hotel.deadEnds.length
  ? `hotel: ${hotel.deadEnds.length} gerbang belum tersambung ke jalan OSM`
  : 'hotel: semua gerbang tersambung';
let routeNote = '';
let routeTimer = 99;
function updateRoute() {
  if (!routeTarget) return '';
  const node = hotel.nodeFor(routeTarget);
  if (!node) {
    routeRibbon.clear();
    return `tujuan "${routeTarget}" tidak dikenal (hotel, villa, hall, royal, masjid)`;
  }
  const r = planRoute(hotel.network, { x: player.position.x, z: player.position.z }, node);
  if (!r) {
    routeRibbon.clear();
    return `rute ke ${routeTarget} terputus: jalan belum tersambung`;
  }
  if (r.approach && r.legs[0].len > APPROACH_MAX) {
    routeRibbon.clear();
    return `jalan hotel ${fmtMeters(r.legs[0].len)} dari Anda, rute tidak digambar`;
  }
  routeRibbon.set(r.pts);
  return `rute ke ${routeTarget}: ${fmtMeters(r.total)}${routeGaps(r) ? ' (ada sambungan putus!)' : ''}`;
}

// Tempat nyata Jakarta (Alfamart, Indomaret, SPBU, halte, lampu lalu lintas, dll) dari data OSM hasil GitHub Actions.
let pois = null;
let poiNote = 'Memuat data tempat…';
createPois(scene, geo, { url: `${import.meta.env.BASE_URL}data/jakarta-pois.json` })
  .then((p) => {
    pois = p;
    poiNote = `${p.stats.total.toLocaleString('id-ID')} tempat nyata (OSM)`;
    const snapshot = p.stats.meta.osmBase
      ? new Date(p.stats.meta.osmBase).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      : 'tanggal tidak tersedia';
    const coverage = isCoastPreview ? 'cakupan POI Jakarta Pusat' : `data ${snapshot}`;
    nearbyNoteEl.textContent = `${p.stats.total.toLocaleString('id-ID')} tempat OSM · ${coverage}`;
  })
  .catch((e) => {
    poiNote = 'Data tempat belum tersedia';
    nearbyNoteEl.textContent = 'Data tempat belum tersedia';
    console.warn('[nusantara] POI:', e.message);
  });

// --- Kamera orbit (seret untuk memutar, roda untuk zoom) ---
// Pitch awal lebih tinggi dan batas bawahnya dinaikkan: kamera tidak lagi menyapu rata di atas jalan, jadi
// jalan terlihat dari atas dan tepi aspal yang jauh tidak berubah jadi garis bergerigi.
const PITCH_MIN = 0.2;
const PITCH_MAX = 1.4;
let yaw = 0;
let pitch = 0.62;
let dist = 14;
let dragId = null;
let lastX = 0;
let lastY = 0;
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => {
  if (dragId !== null) return;
  dragId = e.pointerId;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== dragId) return;
  yaw -= (e.clientX - lastX) * 0.006;
  pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * 0.005, PITCH_MIN, PITCH_MAX);
  lastX = e.clientX;
  lastY = e.clientY;
});
const endDrag = (e) => { if (e.pointerId === dragId) dragId = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => {
  dist = THREE.MathUtils.clamp(dist * (1 + Math.sign(e.deltaY) * 0.08), 4, 60);
}, { passive: true });

// --- Masukan: keyboard + joystick layar ---
const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.target === qualitySelect) return;
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const stick = document.getElementById('stick');
const knob = document.getElementById('knob');
const runBtn = document.getElementById('run');
let stickId = null;
let jx = 0; // kanan +
let jy = 0; // maju +
let runHeld = false;
function setStick(e) {
  const r = stick.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const max = r.width / 2;
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
  jx = dx / max;
  jy = -dy / max;
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
}
stick.addEventListener('pointerdown', (e) => {
  stickId = e.pointerId;
  stick.setPointerCapture(e.pointerId);
  setStick(e);
  e.stopPropagation();
});
stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) setStick(e); });
const endStick = (e) => {
  if (e.pointerId !== stickId) return;
  stickId = null;
  jx = 0;
  jy = 0;
  knob.style.transform = '';
};
stick.addEventListener('pointerup', endStick);
stick.addEventListener('pointercancel', endStick);
runBtn.addEventListener('pointerdown', (e) => { runHeld = true; runBtn.setPointerCapture(e.pointerId); e.stopPropagation(); });
runBtn.addEventListener('pointerup', () => { runHeld = false; });
runBtn.addEventListener('pointercancel', () => { runHeld = false; });

// --- Gerak dengan tabrakan bangunan ---
// getHeightAt = puncak bangunan di titik itu (0 di tanah terbuka / tile belum termuat).
// Titik dianggap tembok kalau ada bagian bangunan yang tingginya > 0,5 m di bawah BODY_TOP.
// Landmark buatan sendiri punya tabrakan terpisah (landmarks.blocks), karena tidak ada di indeks bangunan peta.
const PROBES = [[0, 0], [RADIUS, 0], [-RADIUS, 0], [0, RADIUS], [0, -RADIUS]];
function blocked(x, z) {
  if (landmarks.blocks(x, z, RADIUS)) return true;
  if (pois && pois.blocks(x, z, RADIUS)) return true;
  if (water.blocks(x, z)) return true;
  if (vegetation.blocks(x, z, RADIUS)) return true;
  for (const [ox, oz] of PROBES) {
    const mapHeight = geo.getHeightAt(x + ox, z + oz, BODY_TOP);
    const facadeHeight = buildings.getHeightAt(x + ox, z + oz, BODY_TOP);
    if (Math.max(mapHeight, facadeHeight) > 0.5) return true;
  }
  return false;
}
function tryMove(dx, dz) {
  const nx = player.position.x + dx;
  const nz = player.position.z + dz;
  if (!blocked(nx, nz)) { player.position.x = nx; player.position.z = nz; return; }
  // geser menyusuri tembok: coba satu sumbu saja
  if (dx !== 0 && !blocked(player.position.x + dx, player.position.z)) player.position.x += dx;
  else if (dz !== 0 && !blocked(player.position.x, player.position.z + dz)) player.position.z += dz;
}

const clock = new THREE.Clock();
let facing = 0;
let statusTimer = 0;
const camTarget = new THREE.Vector3();

function updateNearby() {
  if (!pois) return;
  const nearby = pois.nearest(player.position.x, player.position.z, 500, 4);
  if (!nearby.length) {
    nearbyListEl.replaceChildren();
    const empty = document.createElement('li');
    empty.textContent = 'Belum ada tempat dalam radius 500 m';
    nearbyListEl.append(empty);
    return;
  }
  const rows = nearby.map(({ pose, d }) => {
    const item = document.createElement('li');
    item.className = 'nearby-row';
    const dot = document.createElement('span');
    dot.className = 'nearby-dot';
    const category = CATEGORIES[pose.poi.cat];
    dot.style.setProperty('--poi-color', `#${category.color.toString(16).padStart(6, '0')}`);
    const name = document.createElement('span');
    name.className = 'nearby-name';
    name.textContent = pose.poi.name || category.label;
    const distance = document.createElement('span');
    distance.className = 'nearby-distance';
    distance.textContent = d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`;
    item.append(dot, name, distance);
    return item;
  });
  nearbyListEl.replaceChildren(...rows);
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (selectedQualityProfile === 'WEB') {
    const changed = qualityGovernor.tick(performance.now());
    if (changed) applyQualityProfile('WEB', qualityGovernor.tier);
  }

  let fwd = jy;
  let right = jx;
  if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) right += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) right -= 1;
  const mag = Math.hypot(fwd, right);
  if (mag > 0.05) {
    const n = Math.min(mag, 1) / mag;
    fwd *= n;
    right *= n;
    // arah maju = dari kamera menuju pemain
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const mx = fx * fwd + rx * right;
    const mz = fz * fwd + rz * right;
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') || runHeld ? RUN : WALK;
    tryMove(mx * speed * dt, mz * speed * dt);
    facing = Math.atan2(mx, mz);
  }
  // putar badan perlahan ke arah jalan
  let d = facing - player.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  player.rotation.y += d * Math.min(1, dt * 12);

  camTarget.set(player.position.x, player.position.y + 1.4, player.position.z);
  camera.position.set(
    camTarget.x + Math.sin(yaw) * Math.cos(pitch) * dist,
    camTarget.y + Math.sin(pitch) * dist,
    camTarget.z + Math.cos(yaw) * Math.cos(pitch) * dist,
  );
  camera.lookAt(camTarget);

  landmarks.update(player.position.x, player.position.z);
  hotelRoads.update(player.position.x, player.position.z);
  routeTimer += dt;
  if (routeTimer > 1) {
    routeTimer = 0;
    routeNote = updateRoute();
  }
  if (pois) pois.update(player.position.x, player.position.z, dt, clock.elapsedTime);
  geo.onFrameUpdate();
  renderer.render(scene, camera);

  statusTimer += dt;
  if (statusTimer > 0.5) {
    statusTimer = 0;
    const s = geo.getTileStats();
    statusEl.textContent = `${s.loading > 0 ? `Memuat peta… ${s.ready}/${s.total} kotak` : 'Peta siap'} · ${poiNote} · ${buildings.getCount().toLocaleString('id-ID')} bangunan · ${vegetation.getCount().toLocaleString('id-ID')} pohon (area hijau OSM) · ${hotelNote}${routeNote ? ` · ${routeNote}` : ''}`;
    const { lat, lon } = geo.worldToLatLon(player.position.x, player.position.z);
    positionEl.textContent = `${lat.toFixed(5)}°, ${lon.toFixed(5)}° · data peta OpenStreetMap`;
    updateNearby();
    if (s.ready > 0 && loadingEl) loadingEl.hidden = true;
  }
}
renderer.setAnimationLoop(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
