// Kualitas grafis adaptif: bila bingkai per detik turun (HP berat, apalagi saat video diputar), resolusi render
// diturunkan bertahap sampai lancar; naik lagi pelan-pelan bila perangkat sanggup.
const FAST_MS = 14.5; // < ~69 fps: boleh naik
const SLOW_MS = 24; // > ~41 fps: turun
export const TIER_COUNT = 4;

export const QUALITY_PROFILES = Object.freeze({
  ULTRA: Object.freeze({ tier: 0, cap: 2, renderDistance: 5 }),
  HIGH: Object.freeze({ tier: 1, cap: 1.75, renderDistance: 4 }),
  MEDIUM: Object.freeze({ tier: 2, cap: 1, renderDistance: 3 }),
  LOW: Object.freeze({ tier: 3, cap: 0.75, renderDistance: 2 }),
  WEB: Object.freeze({ tier: 1, cap: 1.25, adaptive: true }),
});
const RENDER_DISTANCE_BY_TIER = [5, 4, 3, 2];

export function profileFromSearch(search, fallback = 'WEB') {
  const requested = new URLSearchParams(search).get('profil')?.toUpperCase();
  return requested && Object.prototype.hasOwnProperty.call(QUALITY_PROFILES, requested)
    ? requested
    : fallback;
}

export function settingsFor(tier, deviceRatio, cap) {
  const base = Math.min(deviceRatio || 1, cap);
  const device = deviceRatio || 1;
  const lowestRatio = device >= 1 ? 1 : device;
  const ratio = [base, Math.min(base, 1.25), Math.min(base, 1), lowestRatio][tier];
  return { tier, ratio, shadows: tier < 3 };
}

export function settingsForProfile(name, deviceRatio = 1, tierOverride) {
  const profile = QUALITY_PROFILES[name];
  if (!profile) throw new RangeError(`Unknown graphics profile: ${name}`);
  const tier = profile.adaptive
    ? Math.max(profile.tier, Math.min(TIER_COUNT - 1, tierOverride ?? profile.tier))
    : profile.tier;
  return {
    ...settingsFor(tier, deviceRatio, profile.cap),
    profile: name,
    renderDistance: profile.adaptive ? RENDER_DISTANCE_BY_TIER[tier] : profile.renderDistance,
  };
}

/** maxTier: tingkat terendah yang boleh dipakai (bawaan: semua tingkat). Hotel memakai 2 supaya resolusi tidak jatuh di bawah 1x dan fasad tidak jadi buram atau bergerigi. */
export function createQualityGovernor({ deviceRatio = 1, cap = 1.75, floor = 0, maxTier = TIER_COUNT - 1 } = {}) {
  const worst = Math.max(floor, Math.min(TIER_COUNT - 1, maxTier | 0));
  let tier = floor;
  let minTier = floor;
  let ema = 16.7;
  let last = null;
  let frames = 0;
  let lastChange = -Infinity;
  let goodChecks = 0;
  const result = () => settingsFor(tier, deviceRatio, cap);
  return {
    get tier() { return tier; },
    settings: result,
    /** Batas bawah kualitas (mis. naik ke 1 saat video diputar). Mengembalikan pengaturan baru bila tier berubah. */
    setFloor(n) {
      minTier = Math.max(0, Math.min(worst, n | 0));
      if (tier < minTier) { tier = minTier; return result(); }
      return null;
    },
    /** Panggil sekali per bingkai dengan waktu (ms). Mengembalikan pengaturan baru bila perlu diubah, selain itu null. */
    tick(nowMs) {
      if (last === null) { last = nowMs; return null; }
      const dt = nowMs - last;
      last = nowMs;
      if (dt <= 0 || dt > 250) return null; // tab tersembunyi / hentakan sesaat: abaikan
      ema = ema * 0.94 + dt * 0.06;
      if (++frames % 30 !== 0) return null;
      if (ema > SLOW_MS && tier < worst && nowMs - lastChange > 2000) {
        tier += 1; lastChange = nowMs; goodChecks = 0;
        return result();
      }
      if (ema < FAST_MS && tier > minTier) {
        goodChecks += 1;
        if (goodChecks >= 8 && nowMs - lastChange > 10000) { tier -= 1; lastChange = nowMs; goodChecks = 0; return result(); }
      } else goodChecks = 0;
      return null;
    },
  };
}
