import { describe, it, expect } from 'vitest';
import { createSpatialArchive } from '../src/domain/archive';
import type { Artwork, Asset, Presentation, Room, Variant } from '../src/domain/types';
const time='2026-12-10T12:00:00Z';
function fixture(){
 const artwork:Artwork={id:'a',title:'Sculpture',heightCm:175,createdAt:time,updatedAt:time};
 const asset:Asset={id:'m',artworkId:'a',kind:'photo',mimeType:'image/png',bytes:100,width:100,height:200,transparency:true,title:'Photo',createdAt:time};
 const room:Room={id:'r',title:'Salle',lengthCm:800,widthCm:600,heightCm:350,wallColor:'#ffffff',floorColor:'#aaaaaa',light:'bright',createdAt:time,updatedAt:time};
 const presentation:Presentation={id:'p',mode:'room',artworkId:null,roomId:'r',title:'Présentation',createdAt:time,updatedAt:time};
 const variant:Variant={id:'v',presentationId:'p',name:'A',backgroundAssetId:null,items:[],placements:[{id:'x',artworkId:'a',assetId:null,xCm:100,zCm:200,rotationDeg:0,elevationCm:0}],note:null,createdAt:time,updatedAt:time};
 return {id:'archive',title:'Essai',createdAt:time,presentation,variant,room,artworks:[artwork],assets:[asset]};
}
describe('snapshot spatial',()=>{
 it('fige les métadonnées et résout les références implicites',()=>{const f=fixture();const a=createSpatialArchive(f);f.room.lengthCm=200;f.artworks[0].heightCm=90;f.variant.placements[0].xCm=50;expect(a.room.lengthCm).toBe(800);expect(a.artworks[0].heightCm).toBe(175);expect(a.variant.placements[0]).toMatchObject({assetId:'m',xCm:100});expect(a.assets).toHaveLength(1);});
 it('refuse une représentation manquante',()=>{const f=fixture();f.assets=[];expect(()=>createSpatialArchive(f)).toThrow();});
 it('refuse une salle incohérente',()=>{const f=fixture();f.room.id='autre';expect(()=>createSpatialArchive(f)).toThrow();});
});
