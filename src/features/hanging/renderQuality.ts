import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Neutral procedural studio lighting, not a measured HDR photograph. */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer) {
  const generator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  try { return generator.fromScene(room, 0.04); }
  finally { room.dispose(); generator.dispose(); }
}

export function configureRenderer(renderer: THREE.WebGLRenderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

export function fitRoomShadow(light: THREE.DirectionalLight, length: number, width: number, height: number, azimuth: number, elevation: number) {
  const center = new THREE.Vector3(length / 2, height / 2, width / 2);
  const radius = Math.max(1, Math.hypot(length, width, height) / 2);
  const distance = radius * 2 + 2;
  light.target.position.copy(center);
  light.target.updateMatrixWorld(true);
  light.position.copy(center).add(new THREE.Vector3(Math.sin(azimuth)*Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth)*Math.cos(elevation)).multiplyScalar(distance));
  const camera = light.shadow.camera;
  camera.left = camera.bottom = -radius;
  camera.right = camera.top = radius;
  camera.near = Math.max(0.01, distance - radius - 1);
  camera.far = distance + radius + 1;
  camera.updateProjectionMatrix();
  light.shadow.bias = -0.00015;
  light.shadow.normalBias = 0.015;
  light.shadow.needsUpdate = true;
}
export function prepareModelShadows(root: THREE.Object3D) {
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = true;
    object.receiveShadow = true;
    // Preserve original GLTF materials, maps and color-space metadata.
  });
}

/** Preserve maps and authored filters; improve oblique sampling for mipmapped textures only. */
export function improveTextureSampling(root: THREE.Object3D, maxAnisotropy: number) {
  const seen = new Set<THREE.Texture>();
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      for (const value of Object.values(material)) {
        if (!(value instanceof THREE.Texture) || seen.has(value)) continue;
        seen.add(value);
        if (value.minFilter === THREE.NearestFilter || value.minFilter === THREE.LinearFilter || value.magFilter === THREE.NearestFilter) continue;
        const anisotropy = Math.max(value.anisotropy, Math.min(8, Math.max(1, maxAnisotropy)));
        if (anisotropy !== value.anisotropy) { value.anisotropy = anisotropy; value.needsUpdate = true; }
      }
    }
  });
}
/** Low-cost diffuse bounce approximation, tinted by the room surfaces. Not global illumination. */
export function updateBounceLighting(light: THREE.HemisphereLight, wall: string, floor: string, ambient: number, direct: number) {
  light.color.set(wall);
  light.groundColor.set(floor);
  light.intensity = Math.min(0.35, Math.max(0, ambient * 0.08 + direct * 0.045));
}
