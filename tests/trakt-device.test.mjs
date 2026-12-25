import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeviceTrakt,deviceRedirect,readDeviceCallback} from '../src/trakt-device-core.mjs';

const valid='?code=testing&state=expected';
test('native callback must match the exact route and one matching state and code',()=>{
 assert.equal(readDeviceCallback(deviceRedirect+valid,'expected'),'testing');
 for(const url of [
  'https://trakt.tv/callback'+valid,deviceRedirect.replace('/callback','/other')+valid,
  deviceRedirect+valid+'&state=expected',deviceRedirect+valid+'&code=other',
  deviceRedirect+valid+'#extra','app.cueboard.preview://bad@trakt/callback'+valid,
 ])assert.throws(()=>readDeviceCallback(url,'expected'));
 assert.throws(()=>readDeviceCallback(deviceRedirect+'?error=access_denied&state=expected','expected'),/not approved/);
 assert.throws(()=>readDeviceCallback(deviceRedirect+valid,'wrong'),/match/);
});

function fixture({callback,born=100000,life=3600}={}){
 let entry=null,n=0,clock=born;
 const calls=[];
 const storage={get:async()=>entry,set:async v=>{entry=v;},remove:async()=>{entry=null;}};
 const device=createDeviceTrakt({
  storage,now:()=>clock,randomBytes:async size=>new Uint8Array(size).fill(++n),
  challenge:async v=>{assert.equal(v.length,64);return 'test-challenge';},
  openAuth:async(url,redirect)=>{
   const u=new URL(url);
   assert.equal(u.origin,'https://auth.trakt.tv');assert.equal(redirect,deviceRedirect);
   assert.equal(u.searchParams.get('redirect_uri'),redirect);assert.equal(u.searchParams.get('code_challenge_method'),'S256');
   const state=u.searchParams.get('state');assert.equal(state.length,64);
   return callback?callback({state,redirect}):{type:'success',url:redirect+'?code=mock-code&state='+state};
  },
  fetcher:async(url,opt)=>{
   const body=opt.body?JSON.parse(opt.body):undefined;calls.push({url,opt,body});
   if(url.endsWith('/oauth/token')){
    const refresh=body.grant_type==='refresh_token';
    assert.equal(body.client_id,'public-app');assert.equal(body.redirect_uri,deviceRedirect);assert.ok(!('client_secret' in body));
    return Response.json({access_token:refresh?'rotated-access':'mock-access',refresh_token:refresh?'rotated-refresh':'mock-refresh',expires_in:life});
   }
   if(url.endsWith('/oauth/revoke'))return new Response(null,{status:204});
   return Response.json(url.endsWith('/users/me')?{username:'example'}:[]);
  },
 });
 return {device,calls,storage,entry:()=>JSON.parse(entry),advance:ms=>{clock+=ms;}};
}

test('native PKCE exchanges once, restores, syncs both ways and disconnects',async()=>{
 const f=fixture(),session=await f.device.connect('public-app');
 assert.equal(f.calls[0].body.code,'mock-code');
 assert.equal(f.calls[0].body.code_verifier.length,64);
 assert.deepEqual(f.calls.map(call=>new URL(call.url).pathname),['/oauth/token']);
 assert.equal((await session.profile()).username,'example');
 assert.equal(f.calls.at(-1).opt.headers.Authorization,'Bearer mock-access');
 const show={kind:'show',ids:{trakt:42}},episode={ids:{trakt:101}},watchedAt='2026-12-15T04:00:00Z';
 await session.log(show,episode,watchedAt);
 assert.equal(new URL(f.calls.at(-1).url).pathname,'/sync/history');
 assert.deepEqual(f.calls.at(-1).body,{episodes:[{ids:{trakt:101},watched_at:watchedAt}]});
 // Restoring an older read-only session keeps the token without replaying local activity.
 await f.storage.set(JSON.stringify({...f.entry(),write:false}));
 const beforeRestore=f.calls.length;
 const restored=await f.device.restore('public-app');
 assert.equal(f.calls.length,beforeRestore);
 await restored.addWatchlist(show);
 assert.equal(new URL(f.calls.at(-1).url).pathname,'/sync/watchlist');
 await restored.rate(show,null,8);
 assert.deepEqual(f.calls.at(-1).body,{shows:[{ids:{trakt:42},rating:8}]});
 await restored.calendar(new Date('2026-12-13T12:00:00Z'));
 assert.match(f.calls.at(-1).url,/calendars\/my\/shows/);
 await restored.disconnect({revoke:true});
 assert.equal(await f.device.restore('public-app'),undefined);
 const callsAfterDisconnect=f.calls.length;
 await assert.rejects(restored.log(show,episode,watchedAt),e=>e.status===401);
 assert.equal(f.calls.length,callsAfterDisconnect);
});
test('concurrent sync requests share one refresh and persist the rotated token',async()=>{
 const f=fixture(),session=await f.device.connect('public-app');
 f.advance(3600*1000+1);
 await Promise.all([session.profile(),session.watchlist(),session.watchedShows()]);
 let refresh=f.calls.filter(c=>c.body?.grant_type==='refresh_token');
 assert.equal(refresh.length,1);assert.equal(refresh[0].body.refresh_token,'mock-refresh');
 assert.equal(f.entry().refresh,'rotated-refresh');
 assert.ok(f.calls.filter(c=>c.url.startsWith('https://api.')).every(c=>c.opt.headers.Authorization==='Bearer rotated-access'));
});
test('cancelled and mismatched sign-in never send an exchange or save credentials',async()=>{
 let f=fixture({callback:()=>({type:'cancel'})});
 assert.equal(await f.device.connect('public-app'),undefined);assert.equal(f.calls.length,0);
 f=fixture({callback:({redirect})=>({type:'success',url:redirect+'?code=unexpected&state=wrong'})});
 await assert.rejects(f.device.connect('public-app'),/match/);assert.equal(f.calls.length,0);
 assert.equal(await f.storage.get(),null);
});
