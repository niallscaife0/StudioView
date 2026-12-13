import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { loadGlb } from './glbLoader';
import { validateGlb } from './glbValidation';

const cache = new Map<string,Promise<ArrayBuffer|null>>();
let queue = Promise.resolve();
function derive(buffer:ArrayBuffer) {
  return new Promise<ArrayBuffer|null>((resolve)=>{
    const worker=new Worker(new URL('./compress.worker.ts',import.meta.url),{type:'module'});
    const timer=setTimeout(()=>finish(null),30000);
    function finish(data:ArrayBuffer|null){
      clearTimeout(timer);
      worker.terminate();
      resolve(data && data.byteLength < buffer.byteLength ? data : null);
    }
    worker.onmessage=e=>finish(e.data);
    worker.onerror=()=>finish(null);
    worker.postMessage(buffer);
  });
}

export async function addLevels(group:THREE.Group){
  await MeshoptSimplifier.ready;
  const meshes:THREE.Mesh[]=[];
  group.traverse(o=>{if(o instanceof THREE.Mesh && o.constructor===THREE.Mesh) meshes.push(o);});
  for(const mesh of meshes){
    const g=mesh.geometry, p=g.getAttribute('position'), i=g.index;
    if(mesh.children.length || !i || i.count<6000 || i.count>1500000 || g.groups.length || mesh.morphTargetInfluences ||
      !(p instanceof THREE.BufferAttribute) || !(p.array instanceof Float32Array) || p.itemSize!==3) continue;
    const [indices]=MeshoptSimplifier.simplify(new Uint32Array(i.array),p.array,3,Math.floor(i.count/6)*3,0.002,['LockBorder']);
    if(!indices.length || indices.length>=i.count*0.9) continue;
    g.computeBoundingSphere();
    const sphere=g.boundingSphere!;
    const far=mesh.clone(false);
    far.geometry=g.clone().setIndex(new THREE.BufferAttribute(indices,1));
    const lod=new THREE.LOD();
    const host=new THREE.Group();
    host.position.copy(mesh.position); host.quaternion.copy(mesh.quaternion); host.scale.copy(mesh.scale);
    mesh.parent!.add(host);
    lod.position.copy(sphere.center);
    host.add(lod);
    for(const level of [mesh,far]){
      level.position.copy(sphere.center).negate(); level.quaternion.identity(); level.scale.setScalar(1);
    }
    host.updateWorldMatrix(true,false);
    lod.addLevel(mesh,0).addLevel(far,12*sphere.radius*host.matrixWorld.getMaxScaleOnAxis(),0.1);
    far.visible=false;
  }
}

export async function prepareDisplay(bytes:ArrayBuffer, wait=true){
  validateGlb(bytes);
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const key=Array.from(new Uint8Array(digest)).join('.');
  const cached=cache.get(key);
  if(cached) return cached;
  const job=queue.then(()=>derive(bytes)).catch(()=>null);
  cache.set(key,job);
  if(cache.size>3) cache.delete(cache.keys().next().value!);
  queue=job.then(()=>undefined);
  return wait ? job : null;
}

export async function displayModel(blob:Blob,renderer:THREE.WebGLRenderer){
  const bytes=await blob.arrayBuffer();
  validateGlb(bytes);
  if(new URLSearchParams(location.search).has('originalModels')) return loadGlb(bytes);
  const smaller=await prepareDisplay(bytes,false).catch(()=>null);
  const model=smaller && await loadGlb(smaller,renderer).catch(()=>null);
  if(new URLSearchParams(location.search).has('renderDiagnostics')){
    renderer.domElement.dataset.sourceBytes=String(bytes.byteLength);
    renderer.domElement.dataset.displayBytes=String(model && smaller ? smaller.byteLength : bytes.byteLength);
  }
  return model || loadGlb(bytes);
}
