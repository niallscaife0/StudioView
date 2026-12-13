import { describe, expect, it } from 'vitest';
import { validateGlb } from '../src/features/assets/glbValidation';
function glb(json: object): ArrayBuffer {
  const raw = new TextEncoder().encode(JSON.stringify(json));
  const len = Math.ceil(raw.length / 4) * 4;
  const b = new ArrayBuffer(20 + len);
  const d = new DataView(b);
  d.setUint32(0, 0x46546c67, true); d.setUint32(4, 2, true); d.setUint32(8, b.byteLength, true);
  d.setUint32(12, len, true); d.setUint32(16, 0x4e4f534a, true);
  const body = new Uint8Array(b, 20); body.fill(32); body.set(raw);
  return b;
}
const base = { asset: { version: '2.0' }, meshes: [{}] };
describe('validation structurelle GLB', () => {
  it('accepte un en-tête autonome', () => expect(() => validateGlb(glb(base))).not.toThrow());
  it('refuse un fichier tronqué', () => expect(() => validateGlb(new ArrayBuffer(10))).toThrow());
  it('refuse les URI externes', () => expect(() => validateGlb(glb({ ...base, images: [{ uri: 'https://example.com/a.png' }] }))).toThrow());
  it('accepte Meshopt autonome', () => expect(() => validateGlb(glb({ ...base, extensionsRequired: ['EXT_meshopt_compression'] }))).not.toThrow());
  it('refuse Meshopt associé à une extension non supportée', () => expect(() => validateGlb(glb({ ...base, extensionsRequired: ['EXT_meshopt_compression', 'KHR_texture_basisu'] }))).toThrow());
  it('refuse les extensions obligatoires non supportées', () => expect(() => validateGlb(glb({ ...base, extensionsRequired: ['KHR_draco_mesh_compression'] }))).toThrow());
});
