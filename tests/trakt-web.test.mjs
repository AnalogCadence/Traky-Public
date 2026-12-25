import {test} from 'node:test';
import assert from 'node:assert/strict';
import {authorize,openSession,fromTrakt,redirectUri} from '../src/trakt-web.mjs';
const origin=new URL(redirectUri).origin;
function browser(){
 const data=new Map(),w={crypto:globalThis.crypto,btoa,location:{origin,href:redirectUri,assign:u=>w.target=new URL(u)},history:{replaceState:(_,__,p)=>w.location.href=origin+p},
 sessionStorage:{setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)||null,removeItem:k=>data.delete(k)}};
 return w;
}
test('PKCE is S256 and callback exchanges the code once without a secret',async()=>{
 const w=browser();await authorize(w,'public-id');
 const p=w.target.searchParams;assert.equal(w.target.origin,'https://auth.trakt.tv');assert.equal(p.get('code_challenge_method'),'S256');assert.equal(p.get('redirect_uri'),redirectUri);
 w.location.href=redirectUri+'?code=temp&state='+p.get('state');
 let exchanges=0;
 const fetcher=async(url,opt)=>{
  if(url.endsWith('/oauth/token')){
   exchanges++;const payload=JSON.parse(opt.body);assert.equal(payload.code,'temp');assert.equal(payload.client_secret,undefined);
   const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload.code_verifier))).toString('base64url');assert.equal(hash,p.get('code_challenge'));
   return Response.json({access_token:'mock-access',expires_in:3600});
  }
  assert.equal(opt.headers.Authorization,'Bearer mock-access');return Response.json({username:'sample'});
 };
 const session=await openSession(w,'public-id',fetcher);assert.equal(w.location.href,redirectUri);assert.equal((await session.profile()).username,'sample');
 await openSession(w,'public-id',fetcher);assert.equal(exchanges,1);
 session.disconnect();assert.equal(await openSession(w,'public-id',fetcher),undefined);
});
test('Mismatched state never exchanges a code',async()=>{
 const w=browser();await authorize(w,'public-id');w.location.href=redirectUri+'?code=temp&state=wrong';
 await assert.rejects(openSession(w,'public-id',()=>assert.fail('Must not fetch')),/did not match/);assert.equal(w.location.href,redirectUri);
});
test('Cloud records stay identifiable and preserve rewatch rows',()=>{
 const show={title:'Test show',ids:{trakt:42}},episode={title:'Pilot',season:1,number:1};
 const m=fromTrakt({watchlist:[{type:'show',show}],history:[{type:'episode',show,episode,id:1,watched_at:'2026-12-12T12:00Z'},{type:'episode',show,episode,id:2,watched_at:'2026-12-13T12:00Z'}],ratings:[{type:'episode',show,episode,rating:8}]});
 assert.equal(m.log.length,2);assert.equal(m.saved['trakt:show:42'].item.title,'Test show');assert.equal(m.ratings['trakt:show:42/1/1'],8);
});
