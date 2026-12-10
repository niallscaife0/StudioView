import * as THREE from 'three';
import { createProgressiveRenderer } from '../../src/features/hanging/progressiveRenderer';
const renderer = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(320,240);
document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color('#cccccc');
const camera=new THREE.PerspectiveCamera(45,320/240,.1,30);
camera.position.set(3,2,4);camera.lookAt(0,.5,0);
scene.add(new THREE.Mesh(new THREE.SphereGeometry(.7,24,16),new THREE.MeshStandardMaterial({color:'#bb5533',roughness:.5})));
const floor=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshStandardMaterial({color:'#dddddd'}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.7;scene.add(floor);
const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(3,5,2);scene.add(light,light.target);
try {
  const progressive=createProgressiveRenderer(renderer);
  progressive.prepare(scene,camera);
  let frames=0;
  const frame=()=>{
    try {
      progressive.sample();
      frames++;
      if(progressive.samples>=9) {
        const gl=renderer.getContext();
        const pixels=new Uint8Array(320*240*4);
        gl.readPixels(0,0,320,240,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        let min=255,max=0;
        for(let i=0;i<pixels.length;i+=4){min=Math.min(min,pixels[i]);max=Math.max(max,pixels[i]);}
        document.body.dataset.result=JSON.stringify({samples:progressive.samples,min,max,error:gl.getError()});
      } else if(frames<400) requestAnimationFrame(frame);
      else document.body.dataset.result=JSON.stringify({failure:'sample timeout'});
    }catch(error){document.body.dataset.result=JSON.stringify({failure:String(error)});}
  };
  requestAnimationFrame(frame);
}catch(error){document.body.dataset.result=JSON.stringify({failure:String(error)});}
