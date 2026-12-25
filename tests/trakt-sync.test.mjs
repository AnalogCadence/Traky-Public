import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeState,progress} from '../src/model.mjs';
import {parseWatched,watchCount,constructSyncState,sameTitle,resolveTitle,resolveEpisode,assertWrite} from '../src/trakt-sync.mjs';
import {makeTraktSession} from '../src/trakt-session.mjs';

test('Trakt watched history beyond the latest 50 advances the episode list and Up Next',()=>{
 const item={kind:'show',key:'tv:44933',title:'Severance',year:2022,imdb:'tt11280740'};
 const traktShow={title:'Severance',year:2022,ids:{trakt:42,imdb:'tt11280740'}};
 const episodes=[{season:1,number:1,name:'First'},{season:1,number:2,name:'Second'}];
 const local=makeState(),cloud={saved:{},log:[],ratings:{},watched:parseWatched([{show:traktShow,seasons:[{number:1,episodes:[{number:1,plays:2}]}]}],'show')};
 const merged=constructSyncState(local,cloud);
 assert.equal(merged.log.length,0);assert.equal(watchCount(merged,item,episodes[0]),2);assert.equal(watchCount(merged,item,episodes[1]),0);
 assert.equal(progress(merged,item,episodes).watched,1);assert.equal(progress(merged,item,episodes).next.number,2);
 assert.equal(progress(constructSyncState(local,{...cloud,watched:[]}),item,episodes).next.number,1);
 assert.deepEqual(local,makeState());
});
test('same-name shows with conflicting IDs never borrow watched status',()=>{
 assert.equal(sameTitle({kind:'show',title:'Example',year:2026,ids:{trakt:1}},{kind:'show',title:'Example',year:2026,ids:{trakt:2}}),false);
});
test('cloud writes require an exact match and check Trakt’s write response',async()=>{
 const s={findTitle:async()=>[{show:{title:'Example',year:2025,ids:{trakt:1}}},{show:{title:'Example',year:2026,ids:{trakt:2}}}],episode:async()=>({ids:{trakt:7},season:1,number:2})};
 assert.equal(await resolveTitle(s,{kind:'show',key:'tv:1',title:'Example',year:2024}),null);
 const t=await resolveTitle(s,{kind:'show',key:'tv:1',title:'Example',year:2026});
 assert.equal(t.ids.trakt,2);assert.equal((await resolveEpisode(s,t,{season:1,number:2})).ids.trakt,7);
 assert.equal(await resolveEpisode(s,t,{season:1,number:1}),null);
 assert.throws(()=>assertWrite({added:{episodes:0},not_found:{episodes:[{}]}},'history'));
 assert.throws(()=>assertWrite({added:{episodes:0}},'history'));
 assert.doesNotThrow(()=>assertWrite({added:{episodes:1},not_found:{episodes:[]}},'history'));
});
test('outbound endpoints edit the intended items, not the rest of the account',async()=>{
 const calls=[],s=makeTraktSession(async(path,opt)=>{calls.push([path,opt]);return {}});
 const item={kind:'show',ids:{trakt:12}},ep={ids:{trakt:7}};
 await s.watchedShows();await s.log(item,ep,'2026-12-13T14:00:00Z');await s.addWatchlist(item);await s.removeWatchlist(item);
 await s.rate(item,ep,8);await s.rate(item,null,0,{ids:{trakt:3}});await s.removeWatch(100);
 assert.deepEqual(calls.map(([p,opt])=>[p,opt.body]),[
  ['/sync/watched/shows',undefined],['/sync/history',{episodes:[{ids:{trakt:7},watched_at:'2026-12-13T14:00:00Z'}]}],
  ['/sync/watchlist',{shows:[{ids:{trakt:12}}]}],['/sync/watchlist/remove',{shows:[{ids:{trakt:12}}]}],
  ['/sync/ratings',{episodes:[{ids:{trakt:7},rating:8}]}],['/sync/ratings/remove',{seasons:[{ids:{trakt:3}}]}],['/sync/history/remove',{ids:[100]}],
 ]);
});
