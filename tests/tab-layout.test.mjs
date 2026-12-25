import test from 'node:test';
import assert from 'node:assert/strict';
import {dockAfterScroll,initialDockScroll,exploreGenres,explorePosterColumns,glassDockInsets,minimalIosChrome,nativeIosTabs,selectExploreGenre,tabLabel} from '../src/tab-layout.mjs';

test('Calendar is a mobile display label; the Watchlist route key stays stable', () => {
  assert.equal(tabLabel('ios','Watchlist'), 'Calendar');
  assert.equal(tabLabel('android','Watchlist'),'Calendar');
  assert.equal(tabLabel('web','Watchlist'),'Watchlist');
  assert.equal(tabLabel('ios','Profile'), 'Profile');
});

test('Only iOS 26 or later delegates the bottom safe area to native tabs', () => {
  assert.equal(nativeIosTabs('ios','26.2.0'),true);
  assert.equal(nativeIosTabs('ios','18.7.0'),false);
  assert.equal(nativeIosTabs('android',36),false);
});

test('reserves iPhone safe area and measured tab height only at the end of scroll content', () => {
  assert.deepEqual(glassDockInsets(34,64),{bottom:40,contentBottom:120});
  assert.deepEqual(glassDockInsets(0,80),{bottom:6,contentBottom:102});
});

test('iOS Explore wraps rows of three while Android keeps responsive columns', () => {
  assert.equal(explorePosterColumns('ios',0),3);
  assert.equal(explorePosterColumns('android',5),5);
  assert.equal(explorePosterColumns('android',0),3);
  assert.equal(explorePosterColumns('web',0),0);
});
test('iOS hides the Any genre chip but lets the active genre be cleared', () => {
  assert.deepEqual(exploreGenres('ios'),['Drama','Sci-fi','Thriller','Comedy','Romance']);
  assert.deepEqual(exploreGenres('android'),exploreGenres('ios'));
  assert.equal(selectExploreGenre('ios','Any genre','Drama'),'Drama');
  assert.equal(selectExploreGenre('ios','Drama','Drama'),'Any genre');
  assert.equal(selectExploreGenre('ios','Drama','Comedy'),'Comedy');
  assert.equal(selectExploreGenre('android','Drama','Drama'),'Any genre');
});

test('the compact Home and header apply on mobile', () => {
 assert.equal(minimalIosChrome('ios'),true);
 assert.equal(minimalIosChrome('android'),true);
 assert.equal(minimalIosChrome('web'),false);
});

test('dock hides after a meaningful downward scroll and returns on reversal',()=>{
 let state=initialDockScroll;
 for(const y of [4,11,21,20,24]) state=dockAfterScroll(state,y,500);
 assert.equal(state.hidden,false);
 state=dockAfterScroll(state,32,500);
 assert.equal(state.hidden,true);
 for(const y of [44,62,60,57,50]) state=dockAfterScroll(state,y,500);
 assert.equal(state.hidden,true);
 assert.equal(dockAfterScroll(state,48,500).hidden,false);
});
test('dock remains reachable at the top and ignores overscroll and short views',()=>{
 let state=dockAfterScroll(initialDockScroll,40,200);
 state=dockAfterScroll(state,245,200);
 assert.deepEqual(state,{hidden:true,anchor:200});
 assert.equal(dockAfterScroll(state,200,200).hidden,true);
 assert.equal(dockAfterScroll(state,-15,200).hidden,false);
 assert.equal(dockAfterScroll(initialDockScroll,35,15).hidden,false);
 assert.equal(dockAfterScroll(initialDockScroll,NaN,100),initialDockScroll);
});
