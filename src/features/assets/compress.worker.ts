import { compress } from './compress';
self.onmessage = async ({data})=>{
  try {
    const result = await compress(data);
    self.postMessage(result,{transfer:[result]});
  } catch { self.postMessage(null); }
};
