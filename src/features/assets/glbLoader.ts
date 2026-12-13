import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { validateGlb } from './glbValidation';

export function disposeModel(object: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  object.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(mat);
      for (const val of Object.values(mat)) if (val instanceof THREE.Texture) textures.add(val);
    }
  });
  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}
/** Chaque appel possède ses ressources ; aucun chargement réseau hors blob/data générés par le loader. */
export async function loadGlb(buffer: ArrayBuffer, renderer?: THREE.WebGLRenderer): Promise<THREE.Group> {
  validateGlb(buffer, !!renderer);
  const manager = new THREE.LoadingManager();
  let failed=false;
  manager.onError=()=>{failed=true;};
  manager.setURLModifier((url) => {
    if (!url.startsWith('blob:') && !url.startsWith('data:')) throw new Error('Ressource externe GLB interdite.');
    return url;
  });
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  const ktx = renderer ? new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer) : null;
  if (ktx) loader.setKTX2Loader(ktx);
  const result = await loader.parseAsync(buffer, '').finally(()=>ktx?.dispose());
  const scene = result.scene;
  if(failed){ disposeModel(scene); throw Error('Texture GLB illisible.'); }
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  if (![size.x, size.y, size.z].every(Number.isFinite) || size.y <= 0) {
    disposeModel(scene);
    throw new Error('Le volume doit avoir une hauteur mesurable.');
  }
  return scene;
}
/** Centre horizontal et base au sol, à la hauteur déclarée, en mètres. */
export function fitModelToHeight(model: THREE.Object3D, heightMeters: number): THREE.Group {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0 || !Number.isFinite(heightMeters) || heightMeters <= 0) throw new Error('Hauteur invalide.');
  const center = box.getCenter(new THREE.Vector3());
  const offset = new THREE.Group();
  offset.add(model);
  offset.position.set(-center.x, -box.min.y, -center.z);
  const root = new THREE.Group();
  root.add(offset);
  root.scale.setScalar(heightMeters / size.y);
  return root;
}
