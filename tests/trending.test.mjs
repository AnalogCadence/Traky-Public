import test from 'node:test';
import assert from 'node:assert/strict';
import {trending} from '../src/catalog.mjs';
test('trending returns 18 ranked titles per media type, with new CDN poster URLs',async()=>{
 const original=globalThis.fetch;
 try{
  for(const kind of ['show','movie']){
   globalThis.fetch=async(url)=>{const u=new URL(url);assert.equal(u.pathname,'/'+(kind==='movie'?'movies':'shows')+'/trending');assert.equal(u.searchParams.get('limit'),'18');assert.equal(u.searchParams.get('extended'),'full,images');return Response.json(Array.from({length:18},(_,i)=>({[kind]:{title:'Title '+i,year:2026,ids:{trakt:i+1},images:{poster:['media.trakt.tv/'+(kind==='movie'?'movies':'shows')+'/'+(i+1)+'/medium/poster.webp']}}})));};
   const rows=await trending(kind);assert.equal(rows.length,18);assert.equal(rows[0].title,'Title 0');assert.match(rows[17].poster,/media\.trakt\.tv\//);
  }
 }finally{globalThis.fetch=original;}
});
