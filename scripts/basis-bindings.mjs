// Runs in a disposable build process. Capture only the fixed Embind wrappers
// produced by the version of Basis locked in package-lock.json.
import { encodeToKTX2 } from 'ktx2-encoder';
import {runInThisContext} from 'node:vm';
import {readFileSync,writeFileSync} from 'node:fs';
const path='./node_modules/three/examples/jsm/libs/basis/basis_transcoder.js';
const transcoder=process.argv.includes('--transcoder');
const wrappers=new Map();
const Native=globalThis.Function;
globalThis.Function=new Proxy(Native,{
  apply(target,context,args){
    const wrapper=Reflect.apply(target,context,args);
    wrappers.set(args.join('|'),wrapper.toString());
    return wrapper;
  },
  construct(target,args){
    const wrapper=Reflect.construct(target,args);
    wrappers.set(args.join('|'),wrapper.toString());
    return wrapper;
  }
});
console.log=()=>{};
const sample=await encodeToKTX2(new Uint8Array(64),{
  imageDecoder:async data=>({data,width:4,height:4}),
  isUASTC:true,generateMipmap:true,isSetKTX2SRGBTransferFunc:true
});
if(transcoder)wrappers.clear();
if(transcoder){
  const init=runInThisContext('(function(process){'+readFileSync(path,'utf8')+';return BASIS;})()');
  const mod=await init({wasmBinary:readFileSync(path.replace('.js','.wasm'))});
  mod.initializeBasis();
  const texture=new mod.KTX2File(sample);
  texture.startTranscoding();
  texture.getImageLevelInfo(0,0,0);
  texture.transcodeImage(new Uint8Array(64),0,0,0,13,0,-1,-1);
  texture.close();
  texture.delete();
}
if(!wrappers.size)throw Error('Missing Basis bindings');
const output='const bindings=new Map(['+[...wrappers].map(([key,fn])=>'['+JSON.stringify(key)+','+fn+']').join(',')+']);';
if(transcoder){
  const code=readFileSync(path,'utf8').replaceAll('newFunc(Function,','lookupBinding(');
  writeFileSync('public/basis/basis_transcoder.js',output+'\nfunction lookupBinding(args){const fn=bindings.get(args.join("|"));if(!fn)throw Error("Unknown Basis binding");return fn;}\n'+code);
}else process.stdout.write(output);
