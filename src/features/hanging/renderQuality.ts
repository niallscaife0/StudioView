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
