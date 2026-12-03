// HUD Nusantara: panel info dan "Sekitar kamu" berupa pil ringkas yang dibuka dengan ketukan,
// lalu memudar otomatis saat pemain berjalan agar pandangan ke jalan tidak tertutup.
// Modul ini hanya membaca DOM yang diisi nusantara-main.js, jadi tidak mengubah logika dunia/gerak.

const DIM_AFTER_MS = 4000; // berjalan terus selama ini, panel memudar
const MOVE_GAP_MS = 900; // tidak ada perubahan posisi selama ini, dianggap berhenti (panel muncul lagi)
const WAKE_MS = 3000; // tempat terdekat berganti, panel muncul sebentar
const TICK_MS = 250;

const panels = [...document.querySelectorAll('#hud-top .panel')];
const positionEl = document.getElementById('position');
const nearbyListEl = document.getElementById('nearby-list');

function setOpen(panel, open) {
  panel.classList.toggle('open', open);
  panel.setAttribute('aria-expanded', String(open));
}

for (const panel of panels) {
  const toggle = () => setOpen(panel, !panel.classList.contains('open'));
  panel.addEventListener('click', toggle);
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    toggle();
  });
}

// Sentuh di luar panel (kamera atau joystick) menutup panel yang terbuka.
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest && e.target.closest('.panel')) return;
  for (const panel of panels) setOpen(panel, false);
});

let lastPos = '';
let lastMoveAt = -Infinity;
let moveStartAt = 0;
let wakeUntil = 0;
let lastNearest = '';

// Posisi di #position hanya berubah kalau pemain bergerak (teks diisi ulang tiap 0,5 detik).
if (positionEl) {
  new MutationObserver(() => {
    const text = positionEl.textContent;
    if (text === lastPos) return;
    lastPos = text;
    const t = performance.now();
    if (t - lastMoveAt > MOVE_GAP_MS) moveStartAt = t;
    lastMoveAt = t;
  }).observe(positionEl, { childList: true, characterData: true, subtree: true });
}

// Tempat terdekat berganti: panel muncul sebentar walau pemain sedang berjalan.
if (nearbyListEl) {
  new MutationObserver(() => {
    const first = nearbyListEl.firstElementChild;
    const nameEl = first && first.querySelector('.nearby-name');
    const name = nameEl ? nameEl.textContent : '';
    if (name && name !== lastNearest) {
      if (lastNearest) wakeUntil = performance.now() + WAKE_MS;
      lastNearest = name;
    }
  }).observe(nearbyListEl, { childList: true });
}

setInterval(() => {
  const t = performance.now();
  const moving = t - lastMoveAt < MOVE_GAP_MS;
  const anyOpen = panels.some((p) => p.classList.contains('open'));
  const dim = moving && t - moveStartAt > DIM_AFTER_MS && !anyOpen && t > wakeUntil;
  document.body.classList.toggle('hud-dim', dim);
}, TICK_MS);
