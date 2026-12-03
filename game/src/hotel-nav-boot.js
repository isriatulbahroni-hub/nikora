// Memasang peta navigasi (hotel-navmap-ui.js) setelah dunia hotel siap: hotel-main.js mengisi window.__hotel di akhir start().
// Bila gagal, hotel tetap berjalan dengan peta mini lama.
import { mountNavMap } from './hotel-navmap-ui.js';

let tries = 0;
const timer = setInterval(() => {
  tries += 1;
  if (window.__hotel?.state) {
    clearInterval(timer);
    try {
      window.__nav = mountNavMap(window.__hotel);
    } catch (error) {
      console.warn('[navigasi] peta navigasi dilewati', error);
    }
  } else if (tries > 480) clearInterval(timer);
}, 250);
