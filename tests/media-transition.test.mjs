import test from 'node:test';
import assert from 'node:assert/strict';
import {segmentGeometry,segmentIndex,segmentGap,segmentInset,segmentBorder} from '../src/media-transition.mjs';
import {recentMediaWatches} from '../src/history.mjs';
test('sliding highlight aligns to every option at two and three segment widths',()=>{
 for(const count of [2,3])for(const outer of [320,390,768]){
  const g=segmentGeometry(outer,count);
  assert.equal(g.step,g.width+segmentGap);
  assert.ok(Math.abs(2*(segmentInset+segmentBorder)+(count-1)*g.step+g.width-outer)<1e-9);
 }
 assert.deepEqual(segmentGeometry(0,2),{width:0,step:3});
 assert.equal(segmentIndex(['ALL','TV','MOVIES'],'MOVIES'),2);
 assert.equal(segmentIndex(['TV SHOWS','MOVIES'],'TV SHOWS'),0);
});
test('recently watched TV keeps actual episode events, sorted and deduplicated across mixed and supplemental history',()=>{
 const t=(id,day)=>({id,item:{kind:'show',key:'show:1'},episode:{season:1,number:2},day});
 const m={id:'m',item:{kind:'movie',key:'movie:1'},day:'2026-12-26'};
 const one=t('t1','2026-12-24'),two=t('t2','2026-12-25'),three=t('t3','2026-12-23');
 assert.deepEqual(recentMediaWatches('show',2,[m,one],[two,one,three]).map(r=>r.id),['t2','t1']);
 assert.deepEqual(recentMediaWatches('movie',8,[m,one],[two,one]).map(r=>r.id),['m']);
 assert.deepEqual(recentMediaWatches('show',8,[{id:'bad',item:{kind:'show'}}]),[]);
});
