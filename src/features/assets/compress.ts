import { WebIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';

export async function compress(bytes: ArrayBuffer) {
  const view = new DataView(bytes);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,view.getUint32(12,true))));
  if (json.extensionsUsed?.length || json.skins?.length) throw Error('Unsupported input');
  await MeshoptEncoder.ready;
  const io = new WebIO().registerExtensions([EXTMeshoptCompression,KHRTextureBasisu])
    .registerDependencies({'meshopt.encoder':MeshoptEncoder});
  const doc = await io.readBinary(new Uint8Array(bytes));
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
  const materials = doc.getRoot().listMaterials();
  for (const t of doc.getRoot().listTextures()) {
    const image = t.getImage();
    if (!image || !materials.some(m=>m.getBaseColorTexture()===t || m.getEmissiveTexture()===t)
      || materials.some(m=>[m.getNormalTexture(),m.getOcclusionTexture(),m.getMetallicRoughnessTexture()].includes(t))) continue;
    const data = await encodeToKTX2(image,{isUASTC:true,generateMipmap:true,isSetKTX2SRGBTransferFunc:true,
      imageDecoder: async input=>{
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(input)]),{premultiplyAlpha:'none'});
        try {
          const {width,height}=bitmap;
          if(width*height>4194304 || width%4 || height%4) throw Error('Texture size');
          const ctx=new OffscreenCanvas(width,height).getContext('2d')!;
          ctx.drawImage(bitmap,0,0);
          return {width,height,data:new Uint8Array(ctx.getImageData(0,0,width,height).data.buffer)};
        } finally { bitmap.close(); }
      }});
    doc.createExtension(KHRTextureBasisu).setRequired(true);
    t.setImage(data).setMimeType('image/ktx2');
  }
  return new Uint8Array(await io.writeBinary(doc)).buffer;
}
