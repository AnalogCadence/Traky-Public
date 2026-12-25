import {test} from 'node:test';
import assert from 'node:assert/strict';
import {followedForUpNext,traktNextEpisode,upNextRows} from '../src/up-next.mjs';
import {makeState} from '../src/model.mjs';
import {makeTraktSession} from '../src/trakt-session.mjs';

const item={kind:'show',key:'trakt:show:42',title:'Series',year:2024,ids:{trakt:42}};
const pilot={season:1,number:1,name:'Pilot',airdate:'2026-01-01'};
const second={season:1,number:2,name:'Second',airdate:'2026-01-08'};
const third={season:1,number:3,name:'Third',airdate:'2026-01-15'};
const future={season:1,number:4,name:'Future',airdate:'2027-01-01'};
const now='2026-12-13';
test('a Trakt show appears in Up Next when not saved and with no recent history row',()=>{
 const watched=[{item,lastWatched:'2026-12-10',episodes:{'1/1':1}}];
 const state={...makeState(),cloudWatched:watched};
 const queue=followedForUpNext({},watched,[]);
 assert.equal(queue.length,1);
 assert.equal(upNextRows(queue,state,()=>[pilot,second,third],{},now)[0].episode.name,'Second');
 assert.equal(upNextRows(queue,{...state,cloudWatched:[{...watched[0],episodes:{'1/1':1,'1/2':2}}]},()=>[pilot,second,third],{},now)[0].episode.name,'Third');
});
test('Trakt next episode can fill a missing guide; never show watched, specials or known future episodes',()=>{
 const watched=[{item,episodes:{'1/1':1}}], state={...makeState(),cloudWatched:watched};
 const queue=followedForUpNext({},watched,[]);
 const hint=traktNextEpisode({next_episode:{season:1,number:2,title:'Second',first_aired:'2026-01-08T00:00:00Z'}});
 assert.equal(upNextRows(queue,state,()=>[],{[item.key]:hint},now)[0].episode.name,'Second');
 assert.equal(traktNextEpisode({next_episode:{season:0,number:1}}),null);
 assert.equal(upNextRows(queue,state,()=>[pilot,future],{[item.key]:{...future,airdate:undefined}},now).length,0);
 assert.equal(upNextRows(queue,state,()=>[pilot],{[item.key]:pilot},now).length,0);
});
test('saved and Trakt versions of the same show result in one card',()=>{
 const alternative={...item,key:'tv:13',id:13,ids:undefined};
 const q=followedForUpNext({'tv:13':{item:alternative}},[{item,lastWatched:'2026-12-01'}],[]);
 assert.equal(q.length,1);assert.equal(q[0].item.ids.trakt,42);
});
test('progress adapter requests next episode for the intended show',async()=>{
 let path;const s=makeTraktSession(async p=>{path=p;return {next_episode:{season:1,number:2}}});
 assert.equal(traktNextEpisode(await s.showProgress(42)).number,2);
 assert.equal(path,'/shows/42/progress/watched?hidden=false&specials=false');
});

test('connected Up Next obeys Trakt instead of filling gaps or guessing on failures',async()=>{
 const {traktQueue,traktUpNextRows}=await import('../src/up-next.mjs');
 const hidden={...item,key:'trakt:show:43',ids:{trakt:43}};
 const noProgress={...item,key:'trakt:show:44',ids:{trakt:44}};
 const q=traktQueue([{item,episodes:{'1/1':1}},{item:hidden,episodes:{'1/1':1}},{item:noProgress,episodes:{}}],[43]);
 assert.deepEqual(q.map(x=>x.item.ids.trakt),[42,44]);
 assert.deepEqual(traktUpNextRows(q,{},now),[]);
 assert.deepEqual(traktUpNextRows(q,{[item.key]:{episode:null,completed:3,aired:3}},now),[]);
 assert.deepEqual(traktUpNextRows(q,{[item.key]:{episode:future,completed:3,aired:4}},now),[]);
 assert.equal(traktUpNextRows(q,{[item.key]:{episode:third,completed:2,aired:3}},now)[0].episode.number,3);
});

test('reads the global Trakt queue directly even with an empty watched-show summary',async()=>{
 const {readTraktUpNext,traktQueue}=await import('../src/up-next.mjs');
 const show={title:'Series',year:2024,ids:{trakt:42}};
 const direct=[{show,next_episode:{season:1,number:2,title:'Second',first_aired:'2026-01-08T00:00:00Z'},progress:{completed:1,aired:2}}];
 const rows=readTraktUpNext(direct,[],now);
 assert.equal(rows[0].item.key,'trakt:show:42');assert.equal(rows[0].episode.name,'Second');assert.equal(rows[0].computed.watched,1);
 assert.deepEqual(readTraktUpNext(direct,[42],now),[]);
 assert.deepEqual(readTraktUpNext([{show,next_episode:{season:1,number:3,first_aired:'2027-01-01'}}],[],now),[]);
 assert.equal(traktQueue([],[],[{item,episode:pilot,day:'2026-12-11'}])[0].item.key,item.key);
 let path;const s=makeTraktSession(async p=>{path=p;return direct});
 await s.upNext(1,20);assert.match(path,/^\/sync\/progress\/up_next\?page=1&limit=20/);
});
 
test('the direct queue starts immediately while hidden shows are still loading',async()=>{
 const {loadDirectUpNext}=await import('../src/up-next.mjs');
 const show={title:'Series',year:2024,ids:{trakt:42}};
 const direct=[{show,next_episode:{season:1,number:2,title:'Second',first_aired:'2026-01-08T00:00:00Z'},progress:{completed:1,aired:2}}];
 let releaseHidden,requested=false;
 const hidden=new Promise(resolve=>{releaseHidden=resolve;});
 const session={upNext:async(page,limit)=>{requested=true;assert.equal(page,1);assert.equal(limit,20);return direct;}};
 const pending=loadDirectUpNext(session,20,hidden,now);
 assert.equal(requested,true);
 releaseHidden([]);
 const result=await pending;
 assert.equal(result.rows[0].episode.name,'Second');
 assert.equal(result.hasMore,false);
 assert.deepEqual((await loadDirectUpNext(session,20,Promise.resolve([42]),now)).rows,[]);
});

test('direct Up Next handles empty feeds and propagates API failures for the retry/fallback path',async()=>{
 const {loadDirectUpNext}=await import('../src/up-next.mjs');
 assert.deepEqual(await loadDirectUpNext({upNext:async()=>[]},20,Promise.resolve([]),now),{rows:[],hasMore:false});
 const error=Object.assign(new Error('rate limit'),{status:429});
 await assert.rejects(loadDirectUpNext({upNext:async()=>{throw error;}},20,Promise.resolve([]),now),e=>e===error);
});
