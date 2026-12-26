import test from 'node:test';
import assert from 'node:assert/strict';
import {profileDisplayEnabled,readProfileDetails} from '../src/trakt-profile.mjs';
import {makeTraktSession} from '../src/trakt-session.mjs';

test('reads bio and photo from the authenticated Trakt profile response',async()=>{
 const session=makeTraktSession((path,opts)=>{
  assert.equal(path,'/users/me?extended=full');
  assert.deepEqual(opts,{method:'GET'});
  return {name:' Alex Example ',username:'watchfan',about:' TV fan. ',images:{avatar:{full:'https://images.example/avatar.jpg'}}};
 });
 assert.deepEqual(readProfileDetails(await session.profileDetails()),{name:'Alex Example',bio:'TV fan.',avatar:'https://images.example/avatar.jpg'});
});

test('missing profile data is safe and unsafe avatar URLs are ignored',()=>{
 assert.deepEqual(readProfileDetails(null),{name:'',bio:'',avatar:''});
 for(const full of ['http://example.com/','file:///tmp/avatar','https://name:password@example.com/','not-a-url']){
  assert.deepEqual(readProfileDetails({bio:'Fan',images:{avatar:{full}}}),{name:'',bio:'Fan',avatar:''});
 }
});

test('does not show the username if a real name has not been set',()=>{
 assert.equal(readProfileDetails({name:'  ',username:'watchfan'}).name,'');
});

test('profile photo and bio are enabled by default while stored opt-outs are respected',()=>{
 assert.equal(profileDisplayEnabled(null),true);
 assert.equal(profileDisplayEnabled(undefined),true);
 assert.equal(profileDisplayEnabled('on'),true);
 assert.equal(profileDisplayEnabled('off'),false);
 assert.equal(profileDisplayEnabled('invalid'),false);
});
