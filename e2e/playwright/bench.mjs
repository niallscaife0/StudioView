import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { readFileSync } from 'node:fs';
const outDir='node_modules/.cache/v3-bench';
const csp=readFileSync('public/_headers','utf8').split('Content-Security-Policy: ')[1].trim();
await build({build:{outDir,rollupOptions:{input:'e2e/playwright/bench.html'}}});
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',headers:{'Content-Security-Policy':csp}}});
try {
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']});
 try {
 const page=await browser.newPage();
 page.on('pageerror',console.error);
 page.on('console',msg=>{if(['warning','error'].includes(msg.type()))console.log(msg.text().slice(0,200))});
 await page.goto(server.resolvedUrls.local[0]+'e2e/playwright/bench.html?renderDiagnostics');
 console.log(await page.evaluate(async()=>{
 const {T,GLTFExporter,displayModel,addLevels,prepareDisplay,loadGlb}=window.benchmark;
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
}finally{server.httpServer.close()}
