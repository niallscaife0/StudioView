export interface ArtworkCollection { id:string; title:string; artworkIds:string[]; createdAt:string; }
export function collectionMembers(ids:readonly string[],available:readonly string[]):string[] {
 const allowed=new Set(available); return [...new Set(ids)].filter(id=>allowed.has(id));
}
