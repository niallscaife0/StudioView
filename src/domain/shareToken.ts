export function newShareToken():string {
 const bytes=crypto.getRandomValues(new Uint8Array(32));
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
export function isShareToken(token:string):boolean{return /^[a-f0-9]{64}$/.test(token);}
export async function hashShareToken(token:string):Promise<string>{
 if(!isShareToken(token))throw new Error('Lien invalide.');
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
