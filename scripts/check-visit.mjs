import assert from 'node:assert/strict';
const endpoint='https://tslwqdgpanyocalecnnn.supabase.co/functions/v1/visit';
async function check(method,body,status){
 const r=await fetch(endpoint,{method,headers:body===undefined?{}:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000),redirect:'error'});
 assert.equal(r.status,status,`${method}: expected ${status}, got ${r.status}`);
 assert.match(r.headers.get('cache-control')??'',/no-store/);
 console.log(method,status,'OK');
}
await check('GET',undefined,405);
await check('POST',{},404);
await check('POST',{token:'invalid'},404);
await check('POST',{token:'0'.repeat(64)},404);
await check('POST',{token:'0'.repeat(64),assetId:'00000000-0000-0000-0000-000000000000',which:'original'},404);
await check('POST',{token:'x'.repeat(3000)},400);
console.log('Negative public endpoint checks passed. Positive, revoked and expired fixtures still required.');
