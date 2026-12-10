import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { fitRoomShadow, prepareModelShadows, improveTextureSampling, updateBounceLighting } from '../src/features/hanging/renderQuality';

describe('V3.1 render quality', () => {
  it('covers the entire room with a directional shadow camera', () => {
    const light = new THREE.DirectionalLight();
    fitRoomShadow(light, 8, 6, 3.5, Math.PI/4, Math.PI/4);
    expect(light.target.position.toArray()).toEqual([4,1.75,3]);
    const camera=light.shadow.camera;
    expect(camera.right).toBeGreaterThan(5);
    expect(camera.left).toBe(-camera.right);
    expect(camera.near).toBeGreaterThan(0);
    expect(camera.far).toBeGreaterThan(camera.near);
    expect(light.shadow.needsUpdate).toBe(true);
    light.shadow.dispose();
  });
  it('preserves imported materials and textures while enabling mesh shadows', () => {
    const texture=new THREE.Texture();
    const material=new THREE.MeshStandardMaterial({map:texture,roughness:0.73,metalness:0.21});
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);
    const root=new THREE.Group();root.add(mesh);
    prepareModelShadows(root);
    expect(mesh.castShadow).toBe(true);
    expect(mesh.receiveShadow).toBe(true);
    expect(mesh.material).toBe(material);
    expect(material.map).toBe(texture);
    expect(material.roughness).toBe(0.73);
    expect(material.metalness).toBe(0.21);
    mesh.geometry.dispose();material.dispose();texture.dispose();
  });
});

it('improves oblique texture sampling without replacing maps or changing color space', () => {
  const texture = new THREE.Texture(); texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({map:texture});
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(),mat);
  improveTextureSampling(mesh,16);
  expect(texture.anisotropy).toBe(8); expect(mat.map).toBe(texture); expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
  mesh.geometry.dispose(); mat.dispose(); texture.dispose();
});
it('bounds indirect diffuse approximation and respects zero illumination',()=>{
  const light = new THREE.HemisphereLight();
  updateBounceLighting(light,'#ffffff','#aabbcc',0,0); expect(light.intensity).toBe(0);
  updateBounceLighting(light,'#ffffff','#aabbcc',3,5); expect(light.intensity).toBeLessThanOrEqual(0.35);
  expect(light.groundColor.getHexString()).toBe('aabbcc');
});
