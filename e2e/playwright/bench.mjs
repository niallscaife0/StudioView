import { chromium } from 'playwright';
import { createServer } from 'vite';
const server=await createServer({server:{host:'127.0.0.1'}});
await server.listen();
try {
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']});
 try {
 const page=await browser.newPage();
 page.on('pageerror',console.error);
 page.on('console',msg=>{if(['warning','error'].includes(msg.type()))console.log(msg.text().slice(0,200))});
 await page.goto(server.resolvedUrls.local[0]+'?renderDiagnostics');
 console.log(await page.evaluate(async()=>{
 const T=await import('/node_modules/three/build/three.module.js');
 const {GLTFExporter}=await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
 const {displayModel,addLevels,prepareDisplay}=await import('/src/features/assets/displayModel.ts');
 const {loadGlb}=await import('/src/features/assets/glbLoader.ts');
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d');
 for(let i=0;i<256;i++){ctx.fillStyle='rgb('+i+',120,210)';ctx.fillRect(i,0,1,256)}
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 const bytes=await new GLTFExporter().parseAsync(new T.Mesh(new T.SphereGeometry(1,160,96),new T.MeshStandardMaterial({map:tex})),{binary:true});
 const r=new T.WebGLRenderer();r.setSize(256,256);
 const cam=new T.PerspectiveCamera(45,1,.1,100);
 const scene=new T.Scene();scene.add(new T.HemisphereLight(0xffffff,0x444444,3));
 const gl=r.getContext();
 function render(model,z){
 scene.add(model);cam.position.z=z;
 const pixels=new Uint8Array(256*256*4);
 const frame=()=>{r.render(scene,cam);gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)};
 frame();const t=performance.now();for(let i=0;i<10;i++)frame();
 const ms=(performance.now()-t)/10;
 scene.remove(model);return {pixels,ms,triangles:r.info.render.triangles};
 }
 const start=performance.now(),a=await loadGlb(bytes),mid=performance.now();await prepareDisplay(bytes);const ready=performance.now(),b=await displayModel(new Blob([bytes]),r);
 await addLevels(b);
 const result={...r.domElement.dataset,originalLoad:mid-start,compression:ready-mid,warmLoad:performance.now()-ready};
 b.traverse(n=>{if(n.isMesh)result.ktx=!!n.material.map?.isCompressedTexture});
 for(const z of [3,16]){
 const x=render(a,z),y=render(b,z);
 const mae=x.pixels.reduce((s,v,i)=>s+(i%4===3?0:Math.abs(v-y.pixels[i])),0)/(256*256*3);
 result[z]=[x.triangles,y.triangles,x.ms,y.ms,mae];
 }
 if(!result.ktx || result[16][1]>=result[16][0] || result[3][4]>3)throw Error(JSON.stringify(result));
 return result;
 }));
 }finally{await browser.close()}
}finally{await server.close()}
