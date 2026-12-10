import * as THREE from 'three';
import { WebGLPathTracer, GradientEquirectTexture } from 'three-gpu-pathtracer';

/** Isolated progressive renderer. Never mutates the original sculpture materials. */
export function createProgressiveRenderer(renderer: THREE.WebGLRenderer, quality: 'interactive' | 'export' = 'interactive') {
  const tracer = new WebGLPathTracer(renderer);
  tracer.bounces = quality === 'export' ? 8 : 5;
  tracer.transmissiveBounces = 4;
  tracer.renderScale = quality === 'export' ? 1 : 0.65;
  tracer.minSamples = quality === 'export' ? 1 : 8;
  tracer.renderDelay = 0;
  tracer.fadeDuration = quality === 'export' ? 0 : 350;
  tracer.tiles.set(2, 2);
  const sky = new GradientEquirectTexture(256);
  sky.topColor.set('#ffffff');
  sky.bottomColor.set('#cccccc');
  sky.update();
  let copy: THREE.Scene | null = null;
  let owned: THREE.Material[] = [];
  function release() { owned.forEach(m => m.dispose()); owned = []; copy = null; }
  return {
    prepare(scene: THREE.Scene, camera: THREE.Camera) {
      release();
      scene.updateMatrixWorld(true);
      copy = new THREE.Scene();
      // Path tracer needs an equirectangular map, not the rasterizer PMREM atlas.
      copy.environment = sky;
      copy.environmentIntensity = scene.environmentIntensity;
      copy.background = scene.background instanceof THREE.Color ? scene.background.clone() : new THREE.Color('#eaeaea');
      scene.traverseVisible(node => {
        if (node instanceof THREE.Mesh) {
          const source = Array.isArray(node.material) ? node.material : [node.material];
          const mats = source.map(m => {
            const c = m.clone();
            // The interior room shell must be visible from inside.
            c.side = THREE.DoubleSide;
            owned.push(c);
            return c;
          });
          const mesh = new THREE.Mesh(node.geometry, Array.isArray(node.material) ? mats : mats[0]);
          mesh.matrixAutoUpdate = false;
          mesh.matrix.copy(node.matrixWorld);
          copy!.add(mesh);
        } else if (node instanceof THREE.DirectionalLight) {
          const light = new THREE.DirectionalLight(node.color, node.intensity);
          light.position.setFromMatrixPosition(node.matrixWorld);
          light.target.position.setFromMatrixPosition(node.target.matrixWorld);
          copy!.add(light, light.target);
        }
      });
      camera.updateMatrixWorld(true);
      tracer.setScene(copy, camera);
    },
    sample() { tracer.renderSample(); },
    get samples() { return tracer.samples; },
    dispose() { tracer.dispose(); release(); sky.dispose(); },
  };
}

/** Bounded high-resolution capture. Falls back to the original raster image if unsupported. */
export function renderExportFrame(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, eligible: boolean): boolean {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (!eligible || !renderer.extensions.has('EXT_color_buffer_float') || size.x * size.y > 4194304) {
    renderer.render(scene, camera);
    return false;
  }
  let progressive: ReturnType<typeof createProgressiveRenderer> | null = null;
  try {
    const start = performance.now();
    progressive = createProgressiveRenderer(renderer, 'export');
    progressive.prepare(scene, camera);
    for (let step = 0; step < 96 && progressive.samples < 24 && performance.now() - start < 1800; step++) {
      progressive.sample();
      renderer.getContext().finish();
    }
    if (progressive.samples >= 8 && renderer.getContext().getError() === 0) return true;
  } catch { /* Preserve the existing export path on unsupported hardware. */ }
  finally { progressive?.dispose(); renderer.setRenderTarget(null); }
  renderer.render(scene, camera);
  return false;
}
