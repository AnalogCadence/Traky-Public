import test from 'node:test';
import assert from 'node:assert/strict';
import {mintAccent,palettes,themeMode,systemColorScheme,themeChoices} from '../src/theme.mjs';

function luminance(hex){
 return hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
  .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
}
test('appearance defaults to charcoal and preserves an explicitly saved light choice',()=>{
 for(const value of [undefined,null,'','dark','invalid'])assert.equal(themeMode(value),'dark');
 assert.equal(themeMode('light'),'light');
 assert.equal(themeMode('dark'),'dark');
 assert.equal(themeMode('black'),'black');
 assert.equal(systemColorScheme('black'),'dark');
 assert.deepEqual(themeChoices.map(x=>x.value),['light','dark','black']);
 assert.equal(palettes.black.paper,'#000000');
 assert.deepEqual(palettes.black.header,['#000000','#000000','#000000']);
});
test('appearance keeps text, controls and tab labels readable in all modes',()=>{
 for(const [mode,p] of Object.entries(palettes)){
  for(const [fg,bg] of [['ink','paper'],['dim','paper'],['dim','card'],['ink','input'],['onAccent','accent'],['accent','tint'],['accent','episodeCard'],['onSelection','selection'],['tabActive','paper'],['tabInactive','paper']]){
   const values=[luminance(p[fg]),luminance(p[bg])].sort((a,b)=>b-a);
   assert.ok((values[0]+.05)/(values[1]+.05)>=4.5,`${mode} ${fg}/${bg}`);
  }
 }
});

test('backgrounds are neutral gray while keeping green accents',()=>{
 for(const [mode,p] of Object.entries(palettes)){
  for(const color of [p.paper,p.card,p.input,p.forest,p.subtle,p.episodeCard,p.episodeEdge,...p.header]){
   assert.match(color,/^#([a-f\d]{2})\1\1$/i,`${mode} ${color}`);
  }
  for(const bg of p.header){
   for(const fg of [p.headerText,p.headerPlaceholder]){
    assert.ok((luminance(fg)+.05)/(luminance(bg)+.05)>=4.5,`${mode} header ${fg}/${bg}`);
   }
  }
  const [red,green,blue]=p.accent.slice(1).match(/../g).map(x=>parseInt(x,16));
  assert.ok(green>red&&green>blue);
 }
 assert.ok(luminance(palettes.dark.paper)<.02);
 assert.ok(luminance(palettes.light.paper)>.8);
});

test('dark controls retain mint; active tabs are neutral in all themes',()=>{
 assert.equal(mintAccent,'#8FE8BB');
 assert.equal(palettes.dark.accent,mintAccent);
 assert.equal(palettes.dark.tabActive,palettes.dark.ink);
 assert.equal(palettes.light.tabActive,palettes.light.ink);
 assert.equal(palettes.black.tabActive,palettes.black.ink);
 assert.equal(palettes.black.accent,mintAccent);
});
