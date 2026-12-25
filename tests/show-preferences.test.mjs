import test from 'node:test';
import assert from 'node:assert/strict';
import {makeState,reduce,sanitizeState} from '../src/model.mjs';
import {showPreference,showVisible} from '../src/show-preferences.mjs';

const show={kind:'show',key:'tv:100',title:'Arcane',year:2021,ids:{imdb:'tt11126994'}};
const same={kind:'show',key:'trakt:show:200',title:'Arcane',year:2021,ids:{trakt:200,imdb:'tt11126994'}};
const other={kind:'show',key:'trakt:show:300',title:'Arcane',year:2021,ids:{trakt:300,imdb:'tt9999999'}};

test('drop pauses tracking, keeps discovery and history, and resumes without deleting watches',()=>{
 const before={...makeState(),log:[{id:'watch',item:show,day:'2026-12-12',episode:{season:1,number:1}}]};
 const after=reduce(before,{type:'showPreference',item:show,status:'dropped'});
 assert.equal(showPreference(after.showPreferences,same),'dropped');
 assert.equal(showVisible(after.showPreferences,same,'tracking'),false);
 assert.equal(showVisible(after.showPreferences,same,'discovery'),true);
 assert.equal(showVisible(after.showPreferences,same,'history'),true);
 assert.strictEqual(after.log,before.log);
 assert.deepEqual(reduce(after,{type:'showPreference',item:same,status:null}).showPreferences,[]);
});
test('hide also conceals discovery and persists across launches without touching other shows',()=>{
 let state=reduce(makeState(),{type:'showPreference',item:show,status:'hidden'});
 state=sanitizeState(JSON.parse(JSON.stringify(state)));
 assert.equal(showVisible(state.showPreferences,same,'discovery'),false);
 assert.equal(showVisible(state.showPreferences,other,'discovery'),true);
 assert.equal(showVisible(state.showPreferences,same,'history'),true);
 assert.deepEqual(sanitizeState({}).showPreferences,[]);
});
