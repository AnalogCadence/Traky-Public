import test from 'node:test';
import assert from 'node:assert/strict';
import {menuLabel,menuStyle,menuColors} from '../src/menu-style.mjs';
import {palettes} from '../src/theme.mjs';

test('compact menu controls still have at least a 44 pt target',()=>{
 assert.ok(menuStyle.tileHeight===44);
 assert.equal(menuStyle.tileWidth,116);
 assert.equal(menuStyle.triggerSize,44);
 assert.ok(menuStyle.iconSize<22);
});

test('both appearances use the theme accent for menu tints and selection',()=>{
 for(const {accent} of Object.values(palettes)){
  const {wash,selectedWash,edge,selectedEdge}=menuColors({accent});
  for(const color of [...wash,...selectedWash,edge,selectedEdge])assert.ok(color.startsWith(accent));
  assert.ok(parseInt(selectedEdge.slice(-2),16)>parseInt(edge.slice(-2),16));
 }
});

test('menu casing preserves symbols and does not change the source label',()=>{
 const label='Rate again · 8/10';
 assert.equal(menuLabel(label),'RATE AGAIN · 8/10');
 assert.equal(label,'Rate again · 8/10');
 assert.equal(menuLabel('✓'),'✓');
 assert.equal(menuLabel('Sci-fi'),'SCI-FI');
});
