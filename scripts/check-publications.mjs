import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {randomBytes,createHash,randomUUID} from 'node:crypto';
const url='https://tslwqdgpanyocalecnnn.supabase.co';
const env=process.env;
for(const k of ['SUPABASE_ANON_KEY','TEST_A_EMAIL','TEST_A_PASSWORD','TEST_B_EMAIL','TEST_B_PASSWORD'])assert.ok(env[k], 'Missing '+k);
const client=()=>createClient(url,env.SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function login(email,password){const c=client();const {data,error}=await c.auth.signInWithPassword({email,password});if(error)throw new Error('Test login failed');return {c,id:data.user.id};}
async function result(p){const {data,error}=await p;if(error)throw new Error(error.message);return data;}
const A=await login(env.TEST_A_EMAIL,env.TEST_A_PASSWORD),B=await login(env.TEST_B_EMAIL,env.TEST_B_PASSWORD);assert.notEqual(A.id,B.id);
const archiveId=randomUUID(), assetId=randomUUID(), otherId=randomUUID(), workId=randomUUID();
const cleanup=[];
// Ne jamais afficher les identifiants, mots de passe ou jetons de publication.
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==','base64');
const stamp=new Date().toISOString();
async function asset(id){
 const path=A.id+'/'+id+'/original.png',thumb=A.id+'/'+id+'/thumb.png';
 for(const key of [path,thumb]){await result(A.c.storage.from('media').upload(key,png,{contentType:'image/png'}));cleanup.push(()=>A.c.storage.from('media').remove([key]));}
 await result(A.c.from('assets').insert({id,artwork_id:workId,kind:'cutout',storage_path:path,thumb_path:thumb,mime_type:'image/png',bytes:png.length,width:1,height:1,transparency:true,title:'Fixture recette'}));
 cleanup.push(()=>A.c.from('assets').delete().eq('id',id));
 return {id,artworkId:workId,kind:'cutout',title:'Fixture recette',mimeType:'image/png',bytes:png.length,width:1,height:1,transparency:true,createdAt:stamp};
}
async function publish(expires_at=null){
 const token=randomBytes(32).toString('hex'),token_hash=createHash('sha256').update(token).digest('hex');
 const row=await result(A.c.from('spatial_publications').insert({archive_id:archiveId,token_hash,expires_at}).select('id').single());
 return {id:row.id,token};
}
async function visit(token,extra={},status=200){
 const r=await fetch(url+'/functions/v1/visit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,...extra}),signal:AbortSignal.timeout(20000)});
 assert.equal(r.status,status);assert.match(r.headers.get('cache-control')??'',/no-store/);return r;
}
try{
 await result(A.c.from('artworks').insert({id:workId,title:'Fixture publication',height_cm:10}));cleanup.push(()=>A.c.from('artworks').delete().eq('id',workId));
 const media=await asset(assetId);await asset(otherId);
 const roomId=randomUUID(),presentationId=randomUUID(),variantId=randomUUID();
 const snapshot={schemaVersion:1,id:archiveId,title:'Fixture publication',createdAt:stamp,room:{id:roomId,title:'Salle recette',lengthCm:800,widthCm:600,heightCm:350,wallColor:'#ffffff',floorColor:'#cccccc',light:'day',createdAt:stamp,updatedAt:stamp},presentation:{id:presentationId,mode:'room',roomId,artworkId:null,title:'Fixture',createdAt:stamp,updatedAt:stamp},variant:{id:variantId,presentationId,roomId,name:'A',backgroundAssetId:null,items:[],placements:[{id:randomUUID(),assetId,artworkId:workId,xCm:100,zCm:100,elevationCm:0,rotationDeg:0}],note:'PRIVATE_SENTINEL',createdAt:stamp,updatedAt:stamp},artworks:[{id:workId,title:'Fixture',heightCm:10,createdAt:stamp,updatedAt:stamp}],assets:[media]};
 await result(A.c.from('spatial_archives').insert({id:archiveId,snapshot}));cleanup.push(()=>A.c.from('spatial_archives').delete().eq('id',archiveId));
 const pub=await publish();
 const scene=await (await visit(pub.token)).json();assert.equal(scene.title,snapshot.title);assert.equal(scene.assets.length,1);assert.equal(scene.assets[0].id,assetId);assert.ok(!JSON.stringify(scene).includes('PRIVATE_SENTINEL'));assert.ok(!JSON.stringify(scene).includes(A.id));
 const bytes=Buffer.from(await (await visit(pub.token,{assetId,which:'original'})).arrayBuffer());assert.deepEqual(bytes,png);
 await visit(pub.token,{assetId:otherId,which:'original'},404);
 if(env.HOSTED_V3==='true')await (await import('../e2e/playwright/hosted.mjs')).checkHosted(pub.token,false);
 const cross=await B.c.from('spatial_publications').select('id').eq('id',pub.id);assert.equal(cross.error,null);assert.equal(cross.data.length,0);
 const update=await B.c.from('spatial_publications').update({revoked_at:new Date().toISOString()}).eq('id',pub.id).select('id');assert.equal(update.error,null);assert.equal(update.data.length,0);
 const hijack=await B.c.from('spatial_publications').insert({archive_id:archiveId,token_hash:randomBytes(32).toString('hex')});assert.ok(hijack.error);
 await result(A.c.from('spatial_publications').update({revoked_at:new Date().toISOString()}).eq('id',pub.id).select('id').single());
 await visit(pub.token,{},404);await visit(pub.token,{assetId,which:'original'},404);
 if(env.HOSTED_V3==='true')await (await import('../e2e/playwright/hosted.mjs')).checkHosted(pub.token,true);
 // Fixture expirée : insertion avec date de création passée et expiration passée mais postérieure à la création.
 const expired=randomBytes(32).toString('hex');
 await result(A.c.from('spatial_publications').insert({archive_id:archiveId,token_hash:createHash('sha256').update(expired).digest('hex'),created_at:'2025-01-01T00:00:00Z',expires_at:'2025-01-02T00:00:00Z'}));
 await visit(expired,{},404);
 console.log('Authenticated publication checks passed');
}finally{
 for(const remove of cleanup.reverse()){try{const {error}=await remove();if(error)throw error;}catch{console.error('Fixture cleanup failed');process.exitCode=1;}}
}
