import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLandCoverColors,
  applyLandUseColors,
  LAND_COVER_COLORS,
  LAND_USE_COLORS,
} from './nusantara-ground.js';

test('land-use palette recolors available types and ignores missing types', () => {
  const colors = new Map();
  const layer = {
    getTypeByName(name) {
      if (name === 'residential' || name === 'industrial') {
        return { material: { color: { setHex: (hex) => colors.set(name, hex) } } };
      }
      return null;
    },
  };

  applyLandUseColors(layer);

  assert.deepEqual([...colors], [
    ['residential', LAND_USE_COLORS.residential],
    ['industrial', LAND_USE_COLORS.industrial],
  ]);
});

test('land-cover palette varies agricultural, natural, and built green areas', () => {
  const colors = new Map();
  const layer = {
    getTypeByName(name) {
      if (['farmland', 'forest', 'beach'].includes(name)) {
        return { material: { color: { setHex: (hex) => colors.set(name, hex) } } };
      }
      return null;
    },
  };

  applyLandCoverColors(layer);

  assert.deepEqual([...colors], [
    ['farmland', LAND_COVER_COLORS.farmland],
    ['beach', LAND_COVER_COLORS.beach],
    ['forest', LAND_COVER_COLORS.forest],
  ]);
  assert.equal(new Set(colors.values()).size, 3);
});
