import test from 'node:test';
import assert from 'node:assert/strict';
import { makeState, reduce, progress, validDay, sanitizeState, epKey } from '../src/model.mjs';
import { featured, matchLocal, merge } from '../src/catalog.mjs';
import { makeTraktSession } from '../src/trakt-session.mjs';
const show=featured[0],movie=featured.find(x=>x.kind==='movie'),episode=show.starter[0];
test('watchlist membership toggles without deleting log history',()=>{
 let s=makeState();s=reduce(s,{type:'save',item:show,at:'2026-12-13'});assert.equal(s.saved[show.key].item.title,show.title);
 s=reduce(s,{type:'log',item:show,episode,date:'2026-12-13',id:'a'});s=reduce(s,{type:'save',item:show});
 assert.equal(s.saved[show.key],undefined);assert.equal(s.log.length,1);
});
test('rewatches are separate logs, and count once in progress',()=>{
 let s=makeState();for(const id of ['a','b','b'])s=reduce(s,{type:'log',item:show,episode,date:'2026-12-13',id});
 const future={season:2,number:1,airdate:'2027-01-02'};
 const p=progress(s,show,[...show.starter,future],'2026-12-13');assert.equal(p.watched,1);assert.equal(p.next.number,2);assert.equal(p.upcoming,future);assert.equal(s.log.length,2);
});
test('dates validate leap years, invalid history is ignored',()=>{
 assert(validDay('2024-02-29'));assert(!validDay('2026-02-29'));assert(!validDay('2026-02-31'));
 assert.equal(reduce(makeState(),{type:'log',item:movie,date:'n/a',id:'a'}).log.length,0);
 assert.deepEqual(sanitizeState({log:[{},null]}),makeState());
});
test('saved rating, spoilers, custom lists and local check-in',()=>{
 let s=makeState();s=reduce(s,{type:'rate',item:show,value:8,episode});
 s=reduce(s,{type:'makeList',name:' Weekend ',id:'w'});
 s=reduce(s,{type:'makeList',name:'weekend',id:'duplicate'});assert.equal(s.lists.length,1);
 s=reduce(s,{type:'listItem',item:movie,id:'w'});assert.equal(s.lists[0].entries[0],movie);
 s=reduce(s,{type:'note',item:show,episode,text:'  Note  ',spoiler:true});assert.deepEqual(s.reviews[epKey(show,episode)],{text:'Note',spoiler:true});
 s=reduce(s,{type:'checkIn',item:show,episode});assert.ok(s.checkIn);
 s=reduce(s,{type:'log',item:show,episode,date:'2026-12-13',id:'z'});assert.equal(s.checkIn,null);
});
test('local search is accent-insensitive and search data can deduplicate',()=>{
 assert.equal(matchLocal('shogun')[0].title,'Shōgun');assert.equal(merge([movie,movie]).length,1);
});
test('Trakt adapter generates correct history and rejects unmapped IDs',async()=>{
 const calls=[];const a=makeTraktSession(async (p,o)=>calls.push([p,o]));
 await a.log({...movie,ids:{trakt:7}},null,'2026-12-13T12:00:00Z');
 assert.deepEqual(calls[0],['/sync/history',{method:'POST',body:{movies:[{ids:{trakt:7},watched_at:'2026-12-13T12:00:00Z'}]}}]);
 assert.throws(()=>a.addWatchlist(movie),/Match the title/);
});
