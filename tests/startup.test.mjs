import test from 'node:test';
import assert from 'node:assert/strict';
import {startupContentReady,queuePresentation} from '../src/startup.mjs';
test('the content waits for both storage and account restoration, not network refresh',()=>{
 for(const [local,session] of [[false,false],[true,false],[false,true]])assert.equal(startupContentReady(local,session),false);
 assert.equal(startupContentReady(true,true),true);
});
test('first queue fetch is silent, without false empty-account message',()=>{
 assert.equal(queuePresentation({rowCount:0,loading:true,failed:false,connected:true,followedCount:2}),'silent');
 assert.equal(queuePresentation({rowCount:0,loading:true,failed:false,connected:false,followedCount:0}),'silent');
});
test('already loaded queue stays visible during background refresh',()=>{
 assert.equal(queuePresentation({rowCount:3,loading:true,failed:false,connected:true,followedCount:0}),'rows');
});
test('first-run connect prompt, actual empty and retry states appear when settled',()=>{
 const base={rowCount:0,loading:false,failed:false,connected:false,followedCount:0};
 assert.equal(queuePresentation(base),'connect');
 assert.equal(queuePresentation({...base,connected:true}),'account-empty');
 assert.equal(queuePresentation({...base,followedCount:2}),'caught-up');
 assert.equal(queuePresentation({...base,failed:true}),'retry');
});
