// Peta navigasi jalan NIKORA (DOM + kanvas 2D, tanpa berkas CSS). Logika rute: hotel-navmap.js (data murni).
// Dipasang oleh hotel-nav-boot.js lewat window.__hotel (state, driving, cars), jadi hotel-main.js tidak diubah.
//   - Peta mini: menutupi peta mini lama (denah lantai dasar) selama pemain di luar menara: jalan, hotel, gerbang, rute, dan posisi pemain.
//   - Ketuk peta mini atau tombol Tujuan: peta layar penuh. Pilih tujuan lewat tombol atau ketuk penanda di peta; rute (garis biru) dan
//     daftar petunjuk belok muncul. Seret = geser, cubit atau scroll = zoom.
//   - Selama rute aktif, spanduk kecil menampilkan petunjuk berikutnya, jaraknya, sisa jarak, dan perkiraan waktu sesuai kecepatan sekarang.
//   - Rute dihitung ulang otomatis bila pemain keluar jalur; tiba = rute selesai.
import { HOTEL_BUILDING, HOTEL_FORECOURT, HOTEL_PARKING, HOTEL_SITE } from './hotel-layout.js';
import { HIGHWAY_HALF, HIGHWAY_SEGMENTS, HUB, MEDIAN_WIDTH, RING } from './highway.js';
import { ARRIVE_RADIUS, CAR_SPEED, DESTINATIONS, JOURNEY, OFF_ROUTE, WALK_SPEED, corridorPoints, formatDistance, formatDuration, locate, planRoute } from './hotel-navmap.js';

const TAU = Math.PI * 2;
const GOLD = '#c9a24b';
const INK = '#1a1306';
const CREAM = '#f1e9d6';
const GLASS = 'rgba(20,17,13,.92)';
const SAFE_TOP = 'max(10px,env(safe-area-inset-top))';
const SAFE_BOTTOM = 'max(10px,env(safe-area-inset-bottom))';
const LAND = '#e4e9d8';
const SITE_C = '#d9cfb8';
const BUILD_C = '#b7a688';
const PARK_C = '#c8cbd1';
const COURT_C = '#d2d5d9';
const ROAD_C = '#fbfbf8';
const CASE_C = '#9ca3ab';
const MED_C = '#a8cd92';
const ROUTE_C = '#2f7de1';
const GLYPH = Object.freeze({ lurus: '\u2191', kiri: '\u21b0', kanan: '\u21b1', balik: '\u21b6', tiba: '\u2691' });
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const el = (tag, css = '', text = '') => {
  const n = document.createElement(tag);
  if (css) n.style.cssText = css;
  if (text) n.textContent = text;
  return n;
};

function sizeCanvas(canvas, w, h, dpr) {
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function strokeLine(ctx, pts, X, Z, width, color, dash = null) {
  if (pts.length < 2) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash ?? []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function halo(ctx, text, x, y, size = 11, color = '#2b2f36') {
  ctx.font = `600 ${size}px system-ui,sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(255,255,255,.92)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function marker(ctx, x, y, icon, active, r, label) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = active ? '#d33a3a' : GOLD;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.font = `${Math.round(r * 1.1)}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(icon, x, y + 1);
  if (label) halo(ctx, label, x, y + r + 9, 11);
}

function player(ctx, x, y, heading, k) {
  const s = Math.sin(heading);
  const c = Math.cos(heading);
  ctx.beginPath();
  ctx.arc(x, y, 9 * k, 0, TAU);
  ctx.fillStyle = 'rgba(47,125,225,.22)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + s * 13 * k, y + c * 13 * k);
  ctx.lineTo(x - s * 6 * k + c * 7 * k, y - c * 6 * k - s * 7 * k);
  ctx.lineTo(x - s * 3 * k, y - c * 3 * k);
  ctx.lineTo(x - s * 6 * k - c * 7 * k, y - c * 6 * k + s * 7 * k);
  ctx.closePath();
  ctx.fillStyle = ROUTE_C;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
}

/** Gambar peta dari data jalan. v = { cx, cz, scale (px per meter) }; st = { route, corridor, me, labels, small }. */
function drawMap(ctx, w, h, v, st) {
  const X = (x) => w / 2 + (x - v.cx) * v.scale;
  const Z = (z) => h / 2 + (z - v.cz) * v.scale;
  const rectPx = (r, color, grow = 0) => {
    ctx.fillStyle = color;
    ctx.fillRect(X(r[0]) - grow, Z(r[1]) - grow, (r[2] - r[0]) * v.scale + grow * 2, (r[3] - r[1]) * v.scale + grow * 2);
  };
  ctx.fillStyle = LAND;
  ctx.fillRect(0, 0, w, h);
  rectPx([HOTEL_SITE.minX, HOTEL_SITE.minZ, HOTEL_SITE.maxX, HOTEL_SITE.maxZ], SITE_C);
  rectPx(HOTEL_PARKING, PARK_C);
  rectPx(HOTEL_FORECOURT, COURT_C);
  rectPx(HOTEL_BUILDING, BUILD_C);
  const roadPx = HIGHWAY_HALF * 2 * v.scale;
  const grow = Math.max(0, (6 - roadPx) / 2);
  if (st.corridor && st.corridor.length > 1) {
    strokeLine(ctx, st.corridor, X, Z, Math.max(5, roadPx) + 3, CASE_C);
    strokeLine(ctx, st.corridor, X, Z, Math.max(5, roadPx), ROAD_C);
  }
  for (const s of HIGHWAY_SEGMENTS) rectPx(s.rect, CASE_C, grow + 1.5);
  for (const s of HIGHWAY_SEGMENTS) rectPx(s.rect, ROAD_C, grow);
  if (v.scale > 0.12) {
    const m = MEDIAN_WIDTH / 2;
    for (const s of HIGHWAY_SEGMENTS) {
      for (const [m0, m1] of s.marks) rectPx(s.axis === 'z' ? [s.c - m, m0, s.c + m, m1] : [m0, s.c - m, m1, s.c + m], MED_C);
    }
  }
  if (st.labels) {
    halo(ctx, 'Lingkar NIKORA', X(-100), Z(RING.minZ), 11, '#5a5f66');
    halo(ctx, 'NIKORA Grand Hotel', X(0), Z(HUB.z), 12, '#5a4a2a');
  }
  const route = st.route;
  if (route && route.pts.length > 1) {
    const main = route.approach ? route.pts.slice(1) : route.pts;
    if (route.approach) strokeLine(ctx, route.pts.slice(0, 2), X, Z, 4, ROUTE_C, [6, 6]);
    strokeLine(ctx, main, X, Z, 9, '#ffffff');
    strokeLine(ctx, main, X, Z, 5.5, ROUTE_C);
    if (st.corridor && st.corridor.length > 1) strokeLine(ctx, st.corridor, X, Z, 3, ROUTE_C, [8, 6]);
  }
  for (const d of DESTINATIONS) {
    const px = X(d.x);
    const py = Z(d.z);
    if (px < -20 || px > w + 20 || py < -20 || py > h + 20) continue;
    marker(ctx, px, py, d.icon, route?.dest.id === d.id, st.small ? 8 : 13, st.labels ? d.short : null);
  }
  if (st.me.ready) player(ctx, X(st.me.x), Z(st.me.z), st.me.heading, st.small ? 0.8 : 1);
}

export function mountNavMap(H) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const me = { x: 0, z: 0, level: 0, villa: null, heading: Math.PI, speed: 0, driving: false, ready: false };
  const view = { cx: 0, cz: 520, scale: 0.3 };
  const miniView = { cx: 0, cz: 0, scale: 0.4 };
  let route = null;
  let corridor = null;
  let open = false;
  let follow = false;
  let arrivedAt = 0;
  let offSince = 0;
  let last = performance.now();
  const oldMap = document.getElementById('minimap');

  // ---------- peta mini dan tombol Tujuan ----------
  const mini = el('canvas', 'position:fixed;z-index:7;display:none;border-radius:10px;border:1px solid rgba(231,199,106,.7);box-shadow:0 2px 10px rgba(0,0,0,.35);touch-action:manipulation;cursor:pointer');
  mini.setAttribute('aria-label', 'Peta jalan NIKORA, ketuk untuk memilih tujuan');
  document.body.appendChild(mini);
  const pill = el('button', `position:fixed;z-index:7;right:10px;display:none;padding:6px 12px;border-radius:999px;border:1px solid ${GOLD};background:${GLASS};color:${CREAM};font:700 12px system-ui,sans-serif;touch-action:manipulation`, '\u{1F9ED} Tujuan');
  pill.type = 'button';
  document.body.appendChild(pill);

  // ---------- spanduk petunjuk ----------
  const banner = el('button', `position:fixed;z-index:29;left:14px;top:calc(${SAFE_TOP} + 134px);display:none;align-items:center;gap:10px;max-width:min(270px,calc(100vw - 150px));text-align:left;padding:8px 12px;border-radius:12px;border:1px solid ${GOLD};background:${GLASS};color:#fff;font:600 13px system-ui,sans-serif;touch-action:manipulation`);
  banner.type = 'button';
  const bIcon = el('span', 'font-size:24px;line-height:1;color:#e7c76a;min-width:22px;text-align:center');
  const bBox = el('span', 'display:block;min-width:0');
  const bMain = el('span', 'display:block;line-height:1.25');
  const bSub = el('span', 'display:block;font-weight:500;font-size:11px;opacity:.85;margin-top:2px');
  bBox.append(bMain, bSub);
  banner.append(bIcon, bBox);
  document.body.appendChild(banner);

  // ---------- peta layar penuh ----------
  const overlay = el('div', 'position:fixed;inset:0;z-index:22;display:none;background:#e4e9d8;touch-action:none;user-select:none;-webkit-user-select:none');
  const big = el('canvas', 'position:absolute;inset:0;width:100%;height:100%;touch-action:none');
  const bar = el('div', `position:absolute;left:0;right:0;top:0;display:flex;align-items:center;justify-content:space-between;padding:${SAFE_TOP} 12px 8px;background:${GLASS};color:${CREAM};font:700 14px system-ui,sans-serif`);
  const barTitle = el('span', '', '\u{1F5FA} Navigasi NIKORA');
  const closeBtn = el('button', `background:none;border:0;color:#fff;font-size:20px;min-width:44px;min-height:36px`, '\u2715');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Tutup peta');
  bar.append(barTitle, closeBtn);
  const tools = el('div', `position:absolute;right:10px;top:calc(${SAFE_TOP} + 52px);display:flex;flex-direction:column;gap:8px`);
  const toolBtn = (label, aria) => {
    const b = el('button', `width:44px;height:44px;border-radius:12px;border:1px solid ${GOLD};background:${GLASS};color:${CREAM};font:700 20px system-ui,sans-serif;padding:0;touch-action:manipulation`, label);
    b.type = 'button';
    b.setAttribute('aria-label', aria);
    tools.appendChild(b);
    return b;
  };
  const zoomIn = toolBtn('+', 'Perbesar');
  const zoomOut = toolBtn('\u2212', 'Perkecil');
  const locateBtn = toolBtn('\u25ce', 'Ke posisiku');
  const sheet = el('div', `position:absolute;left:0;right:0;bottom:0;max-height:52vh;overflow:auto;padding:10px 12px calc(${SAFE_BOTTOM} + 4px);border-radius:16px 16px 0 0;background:${GLASS};color:#fff;font:500 13px system-ui,sans-serif`);
  const chips = el('div', 'display:flex;gap:8px;overflow-x:auto;padding-bottom:8px');
  const summary = el('div', '');
  sheet.append(chips, summary);
  overlay.append(big, bar, tools, sheet);
  document.body.appendChild(overlay);
  const chipBtns = new Map();
  for (const d of DESTINATIONS) {
    const b = el('button', `flex:0 0 auto;padding:8px 12px;border-radius:999px;border:1px solid ${GOLD};background:rgba(255,255,255,.1);color:${CREAM};font:700 13px system-ui,sans-serif;white-space:nowrap;touch-action:manipulation`, `${d.icon} ${d.short}`);
    b.type = 'button';
    b.addEventListener('click', () => selectDestination(d.id));
    chips.appendChild(b);
    chipBtns.set(d.id, b);
  }

  // ---------- keadaan dan rute ----------
  const speedNow = () => (me.driving ? (me.speed > 3 ? me.speed : CAR_SPEED) : WALK_SPEED);
  const state = () => ({ route, corridor, me, labels: view.scale > 0.2, small: false });

  function fitBounds(minX, maxX, minZ, maxZ) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const availH = Math.max(120, h - 52 - sheet.offsetHeight - 24);
    const sc = Math.min((w - 40) / Math.max(40, maxX - minX), availH / Math.max(40, maxZ - minZ));
    view.scale = clamp(sc, 0.06, 2.5);
    focus((minX + maxX) / 2, (minZ + maxZ) / 2);
  }
  function visCenterY() {
    return (52 + window.innerHeight - sheet.offsetHeight) / 2;
  }
  function focus(x, z) {
    view.cx = x;
    view.cz = z - (visCenterY() - window.innerHeight / 2) / view.scale;
  }
  function fitRoute() {
    if (!route) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of route.pts) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    const pad = 60;
    fitBounds(minX - pad, maxX + pad, minZ - pad, maxZ + pad);
  }
  function fitAll() {
    fitBounds(-620, 620, 60, 960);
  }

  function renderSheet() {
    for (const [id, b] of chipBtns) {
      const on = route?.dest.id === id;
      b.style.background = on ? GOLD : 'rgba(255,255,255,.1)';
      b.style.color = on ? INK : CREAM;
    }
    summary.replaceChildren();
    if (!route) {
      summary.appendChild(el('div', 'opacity:.8;padding:4px 2px 2px;font-size:12px', 'Pilih tujuan di atas, atau ketuk penanda di peta. Rute dan arah jalan akan muncul di sini.'));
      return;
    }
    const d = route.dest;
    summary.appendChild(el('div', 'font:700 15px system-ui,sans-serif;margin:2px 0 4px', `${d.icon} ${d.label}`));
    summary.appendChild(el('div', 'font-size:12px;opacity:.92;margin-bottom:6px', `${formatDistance(route.total)} \u00b7 \u{1F697} ${formatDuration(route.total / CAR_SPEED)} \u00b7 \u{1F6B6} ${formatDuration(route.total / WALK_SPEED)}`));
    if (d.gate) summary.appendChild(el('div', 'font-size:12px;opacity:.85;margin-bottom:6px', `Setelah gerbang: ${formatDistance(JOURNEY.length)} jalan perjalanan (\u00b1 ${Math.round(JOURNEY.minutes)} menit dengan mobil), garis biru putus-putus di peta.`));
    const list = el('div', 'display:flex;flex-direction:column;gap:2px;margin-bottom:8px');
    for (const st of route.steps) {
      const row = el('div', 'display:flex;align-items:center;gap:10px;padding:6px 4px;border-top:1px solid rgba(255,255,255,.1)');
      row.appendChild(el('span', 'font-size:20px;color:#e7c76a;min-width:24px;text-align:center', GLYPH[st.icon] ?? '\u2191'));
      row.appendChild(el('span', 'flex:1;min-width:0', st.text));
      if (st.length > 0) row.appendChild(el('span', 'font-size:11px;opacity:.75;white-space:nowrap', formatDistance(st.length)));
      list.appendChild(row);
    }
    summary.appendChild(list);
    const btns = el('div', 'display:flex;gap:8px');
    const go = el('button', `flex:1;padding:11px;border-radius:12px;border:0;background:${GOLD};color:${INK};font:800 14px system-ui,sans-serif;touch-action:manipulation`, 'Mulai navigasi');
    go.type = 'button';
    go.addEventListener('click', () => setOpen(false));
    const cancel = el('button', `padding:11px 16px;border-radius:12px;border:1px solid ${GOLD};background:none;color:${CREAM};font:700 14px system-ui,sans-serif;touch-action:manipulation`, 'Batal');
    cancel.type = 'button';
    cancel.addEventListener('click', clearRoute);
    btns.append(go, cancel);
    summary.appendChild(btns);
  }

  function selectDestination(id) {
    route = planRoute({ x: me.x, z: me.z }, id);
    arrivedAt = 0;
    offSince = 0;
    corridor = null;
    if (route?.dest.gate) {
      try {
        corridor = corridorPoints(id);
      } catch (error) {
        console.warn('[navigasi] lorong perjalanan tidak digambar', error);
      }
    }
    renderSheet();
    follow = false;
    if (open) {
      fitRoute();
      drawBig();
    }
    tickGuidance(performance.now());
  }
  function clearRoute() {
    route = null;
    corridor = null;
    arrivedAt = 0;
    banner.style.display = 'none';
    renderSheet();
    drawBig();
  }

  function showBanner(icon, main, sub) {
    banner.style.display = 'flex';
    if (bIcon.textContent !== (GLYPH[icon] ?? '\u2191')) bIcon.textContent = GLYPH[icon] ?? '\u2191';
    if (bMain.textContent !== main) bMain.textContent = main;
    if (bSub.textContent !== sub) bSub.textContent = sub;
  }

  function tickGuidance(now) {
    if (!route) {
      banner.style.display = 'none';
      return;
    }
    const d = route.dest;
    if (arrivedAt) {
      if (now - arrivedAt > 6000) clearRoute();
      return;
    }
    const loc = locate(route, me.x, me.z);
    if (loc.remaining < ARRIVE_RADIUS || Math.hypot(me.x - d.x, me.z - d.z) < ARRIVE_RADIUS) {
      arrivedAt = now;
      showBanner('tiba', `Tiba di ${d.short}`, d.gate ? 'Lanjut lewat gerbang ke jalan perjalanan' : 'Rute selesai');
      return;
    }
    if (loc.off > OFF_ROUTE) {
      if (!offSince) offSince = now;
      showBanner('lurus', 'Keluar jalur, menghitung ulang rute\u2026', `tujuan: ${d.short}`);
      if (now - offSince > 2500) {
        const again = planRoute({ x: me.x, z: me.z }, d.id);
        if (again) route = again;
        offSince = 0;
        renderSheet();
      }
      return;
    }
    offSince = 0;
    const next = route.steps[Math.min(loc.step + 1, route.steps.length - 1)];
    const toNext = Math.max(0, next.at - loc.s);
    showBanner(next.icon, next.text, `dalam ${formatDistance(toNext)} \u00b7 sisa ${formatDistance(loc.remaining)} \u00b7 \u00b1 ${formatDuration(loc.remaining / speedNow())}`);
  }

  // ---------- gambar ----------
  function drawBig() {
    if (!open) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const ctx = sizeCanvas(big, w, h, dpr);
    if (follow && me.ready) focus(me.x, me.z);
    drawMap(ctx, w, h, view, state());
  }
  function drawMini() {
    const levelOk = me.ready && me.level === 0 && !me.villa;
    const oldHidden = !oldMap || oldMap.hidden;
    const r = oldMap ? oldMap.getBoundingClientRect() : null;
    const show = levelOk && !oldHidden && r && r.width > 20;
    mini.style.display = show ? 'block' : 'none';
    pill.style.display = levelOk ? 'block' : 'none';
    if (!levelOk) return;
    if (show) {
      Object.assign(mini.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      const ctx = sizeCanvas(mini, r.width, r.height, dpr);
      miniView.cx = me.x;
      miniView.cz = me.z;
      miniView.scale = r.width / 420;
      drawMap(ctx, r.width, r.height, miniView, { route, corridor, me, labels: false, small: true });
      pill.style.top = `${r.bottom + 6}px`;
    } else {
      pill.style.top = `calc(${SAFE_TOP} + 66px)`;
    }
  }

  // ---------- pembaruan berkala (sekitar 12 kali per detik) ----------
  function refresh(dt, now) {
    let s;
    try {
      s = H.state();
    } catch {
      return;
    }
    const dx = s.x - me.x;
    const dz = s.z - me.z;
    const moved = Math.hypot(dx, dz);
    const drv = H.driving?.() ?? null;
    if (me.ready && dt > 0) {
      me.speed += (moved / dt - me.speed) * 0.4;
      if (moved > 0.15 && !drv) me.heading = Math.atan2(dx, dz);
    }
    if (drv) {
      me.speed = Math.abs(drv.speed ?? 0);
      let best = null;
      for (const c of H.cars?.() ?? []) {
        const d = Math.hypot(c.x - s.x, c.z - s.z);
        if (d < 8 && (!best || d < best.d)) best = { d, heading: c.heading };
      }
      if (best) me.heading = best.heading;
    }
    me.x = s.x;
    me.z = s.z;
    me.level = s.level;
    me.villa = s.villa;
    me.driving = !!drv;
    me.ready = true;
    tickGuidance(now);
    drawMini();
    if (open) drawBig();
  }
  function loop(now) {
    requestAnimationFrame(loop);
    if (now - last < 80) return;
    const dt = (now - last) / 1000;
    last = now;
    refresh(dt, now);
  }
  requestAnimationFrame(loop);

  // ---------- membuka dan menutup ----------
  function setOpen(on) {
    open = on;
    overlay.style.display = on ? 'block' : 'none';
    if (!on) return;
    renderSheet();
    if (route) fitRoute();
    else {
      follow = true;
      view.scale = 0.9;
      focus(me.x, me.z);
    }
    drawBig();
  }
  mini.addEventListener('click', () => setOpen(true));
  pill.addEventListener('click', () => setOpen(true));
  banner.addEventListener('click', () => setOpen(true));
  closeBtn.addEventListener('click', () => setOpen(false));
  addEventListener('keydown', (e) => {
    if (open && e.key === 'Escape') setOpen(false);
  });
  addEventListener('resize', drawBig);
  const zoomBy = (k) => {
    view.scale = clamp(view.scale * k, 0.06, 4);
    drawBig();
  };
  zoomIn.addEventListener('click', () => zoomBy(1.4));
  zoomOut.addEventListener('click', () => zoomBy(1 / 1.4));
  locateBtn.addEventListener('click', () => {
    follow = true;
    view.scale = Math.max(view.scale, 0.9);
    drawBig();
  });

  // seret = geser, cubit atau scroll = zoom, ketuk penanda = pilih tujuan
  const ptrs = new Map();
  let pinch = null;
  let moved = 0;
  const pinchDist = () => {
    const [a, b] = [...ptrs.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  big.addEventListener('pointerdown', (e) => {
    big.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = 0;
    pinch = ptrs.size === 2 ? pinchDist() : null;
  });
  big.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 1) {
      follow = false;
      view.cx -= dx / view.scale;
      view.cz -= dy / view.scale;
    } else if (ptrs.size === 2 && pinch) {
      const now = pinchDist();
      if (now > 1 && pinch > 1) view.scale = clamp(view.scale * (now / pinch), 0.06, 4);
      pinch = now;
    }
    drawBig();
  });
  const release = (e) => {
    const wasTap = ptrs.size === 1 && moved < 8 && e.type === 'pointerup';
    ptrs.delete(e.pointerId);
    pinch = ptrs.size === 2 ? pinchDist() : null;
    if (!wasTap) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    let hit = null;
    for (const d of DESTINATIONS) {
      const px = w / 2 + (d.x - view.cx) * view.scale;
      const py = h / 2 + (d.z - view.cz) * view.scale;
      const dd = Math.hypot(e.clientX - px, e.clientY - py);
      if (dd < 28 && (!hit || dd < hit.dd)) hit = { id: d.id, dd };
    }
    if (hit) selectDestination(hit.id);
  };
  big.addEventListener('pointerup', release);
  big.addEventListener('pointercancel', release);
  big.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomBy(e.deltaY > 0 ? 1 / 1.15 : 1.15);
  }, { passive: false });

  renderSheet();
  return {
    open: () => setOpen(true),
    select: selectDestination,
    clear: clearRoute,
    route: () => route,
    dispose() {
      for (const n of [mini, pill, banner, overlay]) n.remove();
    },
  };
}
