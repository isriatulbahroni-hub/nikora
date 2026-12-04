// Argumen baris perintah tools/find-hotel-site.mjs (murni, dites di nusantara-hotel-site-args.test.js).
// --center=lat,lon,Nama  (boleh diulang; Nama tanpa spasi)   --radius=meter (200..2000, bawaan 1200)
// Tanpa --center, yang dinilai hanya jangkar hotel sekarang.

const inIndonesia = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= -11.5 && lat <= 6.5 && lon >= 94.5 && lon <= 141.5;

/**
 * Mengembalikan { centers: [{ lat, lon, name }], radius, dataRadius }. dataRadius = radius + margin: seluruh hotel (sekitar 600 m dari titik acuan)
 * harus tetap berada di dalam data yang diambil. Melempar galat berpenjelasan untuk argumen yang salah.
 */
export function parseSiteArgs(argv, anchor, { searchRadius = 1200, margin = 1800 } = {}) {
  const centers = [];
  let radius = searchRadius;
  for (const arg of argv) {
    if (arg.startsWith('--center=')) {
      const [la, lo, ...rest] = arg.slice('--center='.length).split(',');
      const lat = Number(la);
      const lon = Number(lo);
      if (!inIndonesia(lat, lon)) throw new Error(`--center tidak valid: ${arg} (format: --center=lat,lon,Nama, di Indonesia)`);
      centers.push({ lat, lon, name: rest.join(',').trim() || `${la},${lo}` });
    } else if (arg.startsWith('--radius=')) {
      radius = Number(arg.slice('--radius='.length));
      if (!(radius >= 200 && radius <= 2000)) throw new Error('--radius harus antara 200 dan 2000 (meter)');
    } else {
      throw new Error(`Argumen tidak dikenal: ${arg}`);
    }
  }
  if (!centers.length) centers.push({ lat: anchor.lat, lon: anchor.lon, name: 'Jangkar-sekarang' });
  return { centers, radius, dataRadius: radius + margin };
}
