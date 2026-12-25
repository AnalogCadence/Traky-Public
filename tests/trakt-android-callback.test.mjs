import test from 'node:test';
import assert from 'node:assert/strict';
import {androidDeviceRedirect,deviceRedirect,createDeviceTrakt,readDeviceCallback} from '../src/trakt-device-core.mjs';

test('Android callback requires exact HTTPS link and one matching state/code',()=>{
 assert.equal(readDeviceCallback(androidDeviceRedirect+'?state=a&code=b','a',androidDeviceRedirect),'b');
 for(const url of [deviceRedirect+'?state=a&code=b',androidDeviceRedirect+'-extra?state=a&code=b',androidDeviceRedirect+'?state=x&code=b',androidDeviceRedirect+'?state=a&code=b&code=c',androidDeviceRedirect+'?state=a&state=a&code=b',androidDeviceRedirect+'?state=a&code=b#fragment'])
  assert.throws(()=>readDeviceCallback(url,'a',androidDeviceRedirect));
});

test('Android uses the same verified redirect for authorize, exchange and refresh',async()=>{
 let saved; const calls=[]; const storage={set:v=>{saved=v},get:()=>saved};
 const device=createDeviceTrakt({storage,callbackUri:androidDeviceRedirect,randomBytes:async n=>new Uint8Array(n).fill(1),challenge:async()=> 'hash',
  openAuth:async (url,callback)=>{const p=new URL(url).searchParams;assert.equal(p.get('redirect_uri'),androidDeviceRedirect);assert.equal(callback,androidDeviceRedirect);assert.equal(p.get('code_challenge_method'),'S256');return {type:'success',url:callback+'?state='+p.get('state')+'&code=demo'}},
  fetcher:async (url,opt)=>{if(url.endsWith('/oauth/token')){calls.push(JSON.parse(opt.body));return Response.json({access_token:'access',refresh_token:'refresh',expires_in:30})}return Response.json({username:'demo'})}});
 await device.connect('public-test-id');
 assert.equal(JSON.parse(saved).redirect,androidDeviceRedirect);
 await (await device.restore('public-test-id')).profile();
 assert.equal(calls.length,2);
 assert.equal(calls[0].redirect_uri,androidDeviceRedirect);
 assert.equal(calls[0].code_verifier.length,64);
 assert.equal(calls[1].redirect_uri,androidDeviceRedirect);
 assert.ok(calls.every(c=>!('client_secret' in c)));
});
