import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const headers = {'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
function response(body:unknown,status=200){return Response.json(body,{status,headers:{...headers,...cors}});}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function pick(obj:Record<string,unknown>,keys:string[]){return Object.fromEntries(keys.map(k=>[k,obj[k]]));}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return response({error:'Méthode non autorisée'},405);
 try{
  const raw=await req.text();if(raw.length>2048)return response({error:'Demande invalide'},400);
  const {token,assetId,which}=JSON.parse(raw);
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return response({error:'Lien indisponible'},404);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
  const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:pub,error:pe}=await sb.from('spatial_publications').select('archive_id,owner_id,expires_at,revoked_at').eq('token_hash',hash).maybeSingle();
  if(pe)return response({error:'Service indisponible'},503);
  if(!pub||pub.revoked_at||(pub.expires_at&&Date.parse(pub.expires_at)<=Date.now()))return response({error:'Lien indisponible'},404);
  const {data:archive,error:ae}=await sb.from('spatial_archives').select('snapshot').eq('id',pub.archive_id).eq('owner_id',pub.owner_id).maybeSingle();
  if(ae)return response({error:'Service indisponible'},503);
  if(!archive)return response({error:'Lien indisponible'},404);
  const a=archive.snapshot;
  if(!Array.isArray(a.assets)||!Array.isArray(a.artworks)||!Array.isArray(a.variant?.placements))return response({error:'Lien indisponible'},404);
  const {data:links,error:le}=await sb.from('archive_assets').select('asset_id').eq('archive_id',pub.archive_id).eq('owner_id',pub.owner_id);
  if(le)return response({error:'Service indisponible'},503);
  const permitted=new Set(links.map(l=>l.asset_id));
  const assets=a.assets.filter((m:Record<string,unknown>)=>permitted.has(m.id as string));
  const ids=new Set(assets.map((m:Record<string,unknown>)=>m.id));
  const placements=a.variant.placements.filter((p:Record<string,unknown>)=>ids.has(p.assetId));
  if(assetId!==undefined){
   if(typeof assetId!=='string'||!uuid.test(assetId)||!ids.has(assetId)||!placements.some((p:Record<string,unknown>)=>p.assetId===assetId)||!['original','thumbnail'].includes(which))return response({error:'Média indisponible'},404);
   const {data:m,error:me}=await sb.from('assets').select('storage_path,thumb_path,mime_type').eq('id',assetId).eq('owner_id',pub.owner_id).maybeSingle();
   if(me)return response({error:'Service indisponible'},503);
   if(!m)return response({error:'Média indisponible'},404);
   const path=which==='thumbnail'?m.thumb_path:m.storage_path;
   const {data:blob,error:be}=await sb.storage.from('media').download(path);
   if(be||!blob)return response({error:'Média indisponible'},404);
   return new Response(blob,{headers:{...headers,...cors,'Content-Type':blob.type||'application/octet-stream'}});
  }
  const workIds=new Set(placements.map((p:Record<string,unknown>)=>p.artworkId));
  return response({title:a.title,room:pick(a.room,['id','title','lengthCm','widthCm','heightCm','wallColor','floorColor','light','createdAt','updatedAt']),artworks:a.artworks.filter((w:Record<string,unknown>)=>workIds.has(w.id)).map((w:Record<string,unknown>)=>pick(w,['id','title','heightCm','createdAt','updatedAt'])),assets:assets.map((m:Record<string,unknown>)=>pick(m,['id','artworkId','kind','title','mimeType','bytes','width','height','transparency','createdAt'])),placements:placements.map((p:Record<string,unknown>)=>pick(p,['id','artworkId','assetId','xCm','zCm','rotationDeg','elevationCm','scale','rotationXDeg','rotationZDeg'])),lighting:a.variant.lighting??null,viewpoints:(a.variant.viewpoints??[]).filter((v:Record<string,unknown>)=>v.mode==='room'||v.mode==='orbit').map((v:Record<string,unknown>)=>pick(v,['id','name','roomId','mode','pose','orbit']))});
 }catch{return response({error:'Service indisponible'},503);}
});
