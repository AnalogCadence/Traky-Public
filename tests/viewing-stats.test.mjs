import test from 'node:test';
import assert from 'node:assert/strict';
import {accountViewing,collectViewingPages,historyRowId,rankedTraktShows,statsLog,statsWindow,summarizeViewing,viewingSeries,watchedShowRowId} from '../src/viewing-stats.mjs';
import {makeTraktSession} from '../src/trakt-session.mjs';

const episode = (id,track,day,number=1,runtime=42)=>({id,day,item:{key:track,title:track,kind:'show'},episode:{season:1,number,runtime}});

test('TV totals, repeat watches and local calendar days are counted without movies',()=>{
 const rows=[episode('1','Show A','2026-12-01'),episode('2','Show A','2026-12-02'),episode('3','Show A','2026-12-02',2),
  episode('4','Show B','2026-11-30'),{...episode('5','Movie','2026-12-01'),item:{kind:'movie'}},
  episode('6','Show C','2026-12-20')];
 const totals=summarizeViewing(rows,{start:'2026-12-01',end:'2026-12-15'});
 assert.deepEqual([totals.plays,totals.shows,totals.unique,totals.repeats,totals.minutes,totals.activeDays],[3,1,2,1,126,2]);
 assert.equal(totals.top[0].item.title,'Show A');
 assert.deepEqual(viewingSeries(totals,'2026-12-01','2026-12-04').map(d=>d.count),[1,2,0,0]);
});
test('whole-month coverage and missing runtime are not fabricated',()=>{
 const now=new Date(2026,11,31,12);
 const w=statsWindow(now);
 assert.equal(w.month,'2026-12-01');
 assert.equal(w.recent,'2026-12-02');
 assert.equal(w.startAt,new Date(2026,11,1).toISOString());
 const row=episode('1','A','2026-12-31',1,null);
 assert.equal(summarizeViewing([row]).minutes,null);
});
test('account totals distinguish watched episodes, shows, rewatches, and TV ratings',()=>{
 assert.deepEqual(accountViewing({movies:{plays:99,minutes:100},shows:{watched:3,ratings:2},seasons:{ratings:1},episodes:{plays:70,watched:60,minutes:3000,ratings:6}}),
  {plays:70,unique:60,minutes:3000,shows:3,repeats:10,ratings:[2,1,6]});
 assert.equal(accountViewing({}).plays,null);
});
test('Trakt pages are followed past page one without duplicates or false partial totals',async()=>{
 const row={id:1,show:{title:'A',ids:{trakt:11}},episode:{season:1,number:2,runtime:41},watched_at:'2026-12-10T22:00:00Z'};
 const pages=[[row],[row,{...row,id:2}],[]];
 const all=await collectViewingPages(p=>pages[p-1],historyRowId);
 assert.equal(all.length,2);
 assert.equal(summarizeViewing(statsLog(all)).minutes,82);
 await assert.rejects(collectViewingPages(()=>[row],historyRowId),/Repeated/);
 assert.equal(await collectViewingPages(()=>{throw Error('not called');},historyRowId,()=>true),null);
});
test('Trakt stats request a bounded history and independently paginated lifetime rankings',async()=>{
 const calls=[];const session=makeTraktSession((path,opts)=>{calls.push([path,opts.method]);return [];});
 await session.viewingHistory(2,'2026-11-30T18:30:00.000Z','2026-12-15T10:00:00.000Z');
 await session.viewingShows(3);
 assert.match(calls[0][0],/^\/sync\/history\/episodes\?page=2&limit=100&start_at=/);
 assert.ok(calls[0][0].includes('extended=full'));
 assert.equal(calls[1][0],'/sync/watched/shows?page=3&limit=100');
 const A={plays:7,show:{title:'A',ids:{trakt:9}}},B={plays:9,show:{title:'B',ids:{trakt:3}}};
 assert.equal(watchedShowRowId(B),3);
 assert.deepEqual(rankedTraktShows([A,B]).map(r=>r.item.title),['B','A']);
});
