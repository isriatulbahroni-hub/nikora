import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setLabelTexture } from './nusantara-pois.js';

test('label texture changes do not recompile an already textured sprite material', () => {
  const material = new THREE.SpriteMaterial();
  const first = new THREE.Texture();
  const second = new THREE.Texture();

  setLabelTexture(material, first);
  const texturedVersion = material.version;
  setLabelTexture(material, first);
  setLabelTexture(material, second);

  assert.equal(material.map, second);
  assert.equal(texturedVersion, 1);
  assert.equal(material.version, texturedVersion);
  material.dispose();
  first.dispose();
  second.dispose();
});
