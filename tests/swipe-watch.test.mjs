import test from 'node:test';
import assert from 'node:assert/strict';
import {exactWatchEventId,shouldStartWatchSwipe,watchSwipeOffset,settleWatchSwipe,swipeActionWidth} from '../src/swipe-watch.mjs';
test('only deliberate horizontal swipes activate the action',()=>{
 assert.equal(shouldStartWatchSwipe(-8,0),false);
 assert.equal(shouldStartWatchSwipe(-35,45),false);
 assert.equal(shouldStartWatchSwipe(-60,10),true);
 assert.equal(watchSwipeOffset(0,-300),-swipeActionWidth);
 assert.equal(watchSwipeOffset(-swipeActionWidth,200),0);
 assert.equal(settleWatchSwipe(-15,0),0);
 assert.equal(settleWatchSwipe(-70,0),-swipeActionWidth);
 assert.equal(settleWatchSwipe(-20,-0.7),-swipeActionWidth);
});
test('undo identifies only one exact history event, never an episode id or another watch',()=>{
 const time='2026-12-25T17:31:00.000Z',row=(id,episode,timestamp=time)=>({id,episode:{ids:{trakt:episode}},watched_at:timestamp});
 assert.equal(exactWatchEventId([row(7,8),row(99,8,'2026-12-24T17:31:00.000Z'),row(9,4)],8,time),7);
 assert.equal(exactWatchEventId([row(7,8),row(9,8)],8,time),null);
 assert.equal(exactWatchEventId([row(9,4)],8,time),null);
 assert.equal(exactWatchEventId(null,8,time),null);
});
