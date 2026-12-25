import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addHistoryPage,combineWatches,historyPath} from '../src/history.mjs';
import {fromTrakt} from '../src/trakt-web.mjs';
const through='2026-12-13T14:19:54.000Z';
const rows=(from,to)=>Array.from({length:to-from+1},(_,i)=>({id:from+i,watched_at:new Date(Date.UTC(2026,7,5,0,0,299-(from+i))).toISOString(),type:'movie',movie:{title:'Same movie',year:2024,ids:{trakt:7}}}));
test('loads past 50, retains each rewatch, and continues until the empty page',()=>{
 const head=rows(1,50), second=rows(50,99), third=rows(100,121);
 let archive={page:1,through,log:fromTrakt({history:head}).log,complete:false};
 archive=addHistoryPage(archive,second,fromTrakt({history:second}).log);
 archive=addHistoryPage(archive,third,fromTrakt({history:third}).log);
 assert.equal(archive.log.length,121);assert.equal(archive.page,3);assert.equal(archive.complete,false);
 archive=addHistoryPage(archive,[],[]);assert.equal(archive.complete,true);
 assert.equal(new Set(archive.log.map(row=>row.id)).size,121);
 assert.equal(archive.log[0].id,'trakt-log:1');assert.equal(archive.log.at(-1).id,'trakt-log:121');
 const q=new URL(historyPath(3,through),'https://api.trakt.tv').searchParams;
 assert.equal(q.get('page'),'3');assert.equal(q.get('end_at'),through);
 assert.equal(combineWatches(fromTrakt({history:rows(0,50)}).log,archive.log).length,122);
});
