import type { SpatialArchive } from './archive';
import type { Artwork, Asset, NamedViewpoint, Placement, Room, SceneLighting } from './types';
/** Contrat de lecture visiteur : aucune note privée, aucune liste de travail, aucun chemin Storage. */
export interface VisitorScene {
 title:string;room:Pick<Room,'id'|'title'|'lengthCm'|'widthCm'|'heightCm'|'wallColor'|'floorColor'|'light'|'createdAt'|'updatedAt'>;
 artworks:Artwork[];assets:Asset[];placements:Placement[];lighting:SceneLighting|null;viewpoints:NamedViewpoint[];
}
export function visitorScene(a:SpatialArchive):VisitorScene {
 const assets=a.assets.map(m=>({id:m.id,artworkId:m.artworkId,kind:m.kind,title:m.title,mimeType:m.mimeType,width:m.width,height:m.height,bytes:m.bytes,transparency:m.transparency,createdAt:m.createdAt}));
 const ids=new Set(assets.map(m=>m.id));
 return structuredClone({title:a.title,room:{id:a.room.id,title:a.room.title,lengthCm:a.room.lengthCm,widthCm:a.room.widthCm,heightCm:a.room.heightCm,wallColor:a.room.wallColor,floorColor:a.room.floorColor,light:a.room.light,createdAt:a.room.createdAt,updatedAt:a.room.updatedAt},artworks:a.artworks.map(w=>({id:w.id,title:w.title,heightCm:w.heightCm,createdAt:w.createdAt,updatedAt:w.updatedAt})),assets,placements:a.variant.placements.filter(p=>p.assetId&&ids.has(p.assetId)).map(p=>({id:p.id,artworkId:p.artworkId,assetId:p.assetId,xCm:p.xCm,zCm:p.zCm,rotationDeg:p.rotationDeg,elevationCm:p.elevationCm,scale:p.scale,rotationXDeg:p.rotationXDeg,rotationZDeg:p.rotationZDeg})),lighting:a.variant.lighting??null,viewpoints:(a.variant.viewpoints??[]).filter(v=>v.mode==='room'||v.mode==='orbit')});
}
