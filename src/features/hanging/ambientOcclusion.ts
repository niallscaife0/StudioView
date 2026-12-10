import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/** Screen-space contact shading. Never modifies source meshes or materials. */
export function createAmbientOcclusion(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.updateGtaoMaterial({ radius: 0.18, distanceExponent: 1, thickness: 0.08, scale: 1, samples: 8, distanceFallOff: 1 });
  ao.blendIntensity = 0.5;
  const output = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(ao);
  composer.addPass(output);
  return {
    resize(width: number, height: number) {
      composer.setPixelRatio(1);
      composer.setSize(width, height);
    },
    render(activeCamera: THREE.Camera) {
      renderPass.camera = activeCamera;
      ao.camera = activeCamera;
      composer.render();
    },
    dispose() {
      ao.dispose(); output.dispose(); composer.dispose();
    }
  };
}
