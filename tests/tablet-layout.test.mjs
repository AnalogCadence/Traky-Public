import test from 'node:test';
import assert from 'node:assert/strict';
import {tabletLayout} from '../src/tablet-layout.mjs';

test('phones, split-screen and unaffected platforms keep their compact layout', () => {
  for (const [platform, width] of [['android',393],['android',599],['ios',1024],['web',1280]]) {
    assert.deepEqual(tabletLayout(platform,width), {tablet:false,twoPane:false,posterColumns:0});
  }
});

test('Android tablet layout adapts to portrait, landscape and resized windows', () => {
  assert.deepEqual(tabletLayout('android',600), {tablet:true,twoPane:false,posterColumns:4});
  assert.deepEqual(tabletLayout('android',768), {tablet:true,twoPane:true,posterColumns:4});
  assert.deepEqual(tabletLayout('android',900), {tablet:true,twoPane:true,posterColumns:5});
  assert.deepEqual(tabletLayout('android',1280), {tablet:true,twoPane:true,posterColumns:6});
});
