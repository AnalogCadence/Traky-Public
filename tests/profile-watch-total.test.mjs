import test from 'node:test';
import assert from 'node:assert/strict';
import {tvWatchTotal,tvWatchMinutes,localTvWatchMinutes,formatWatchTime} from '../src/history.mjs';
import {makeTraktSession} from '../src/trakt-session.mjs';

test('counts all TV episode plays, including rewatches but not movies', async()=>{
 const calls=[];
 const session=makeTraktSession(async(path,options)=>{
  calls.push([path,options]);
  return {episodes:{plays:841,watched:690},movies:{plays:55}};
 });
 assert.equal(tvWatchTotal(await session.userStats()),841);
 assert.deepEqual(calls,[['/users/me/stats',{method:'GET'}]]);
});
test('zero is a valid total, malformed and missing totals stay unavailable',()=>{
 assert.equal(tvWatchTotal({episodes:{plays:0}}),0);
 for(const value of [null,{}, {episodes:{watched:50}}, {episodes:{plays:'820'}}, {episodes:{plays:-1}}]){
  assert.equal(tvWatchTotal(value),null);
 }
});
test('TV watch time uses the account episode minutes and excludes movie minutes',()=>{
 assert.equal(tvWatchMinutes({episodes:{plays:841,minutes:54219},movies:{minutes:500}}),54219);
 assert.equal(tvWatchMinutes({episodes:{minutes:0}}),0);
 for(const minutes of [null,undefined,'45',-1,Infinity])assert.equal(tvWatchMinutes({episodes:{minutes}}),null);
});
test('local watch time counts rewatches and never presents partial runtimes as the total',()=>{
 const show={kind:'show'},movie={kind:'movie'};
 assert.equal(localTvWatchMinutes([{item:show,episode:{runtime:47}},{item:show,episode:{runtime:47}},{item:movie}]),94);
 assert.equal(localTvWatchMinutes([]),0);
 assert.equal(localTvWatchMinutes([{item:show,episode:{runtime:30}},{item:show,episode:{}}]),null);
});
test('duration display distinguishes unavailable time from zero and fits the compact tile',()=>{
 assert.equal(formatWatchTime(null),'—');
 assert.equal(formatWatchTime(0),'0m');
 assert.equal(formatWatchTime(94),'1H 34m');
 assert.equal(formatWatchTime(54219),'37d 15H');
});
