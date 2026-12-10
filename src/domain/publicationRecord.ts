export interface Publication { id:string;archive_id:string;created_at:string;expires_at:string|null;revoked_at:string|null }
export interface PublicationService {
 list():Promise<Publication[]>;
 create(archiveId:string,expiresAt:string|null):Promise<{publication:Publication;token:string}>;
 revoke(id:string):Promise<void>;
}
export function publicationStatus(p:Publication,now=Date.now()):'Révoqué'|'Expiré'|'Actif' {
 return p.revoked_at?'Révoqué':p.expires_at&&Date.parse(p.expires_at)<=now?'Expiré':'Actif';
}
export function visitLink(origin:string,token:string):string {return origin+'/visite#'+token;}
