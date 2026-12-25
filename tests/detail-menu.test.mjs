import test from 'node:test';
import assert from 'node:assert/strict';
import {detailMenuGroups} from '../src/detail-menu.mjs';
const actions=options=>detailMenuGroups(options).flat();
test('show menu keeps watchlist, personal, links, season, cast and preference actions',()=>{
 const list=actions({saved:true,rating:8,preference:'hidden',hasSeason:true,castVisible:true,hasSource:true});
 assert.deepEqual(list.map(({id})=>id),['watchlist','list','rating','review','share','seasonRating','where','trakt','cast','source','drop','hide']);
 for(const label of ['Remove from Watchlist','Rate again · 8/10','Hide cast','Unhide show'])assert.ok(list.some(x=>x.label===label));
 assert.ok(actions({preference:'dropped'}).some(x=>x.label==='Resume show'));
});
test('episode menu preserves watch controls, excludes show-only items and does not enable upcoming episode watches',()=>{
 assert.deepEqual(actions({episode:true}).map(x=>x.id),['log','checkIn','rating','review','share']);
 assert.deepEqual(actions({episode:true,notReleased:true}).map(x=>x.id),['rating','review','share']);
});
