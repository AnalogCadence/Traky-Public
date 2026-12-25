import {test} from 'node:test';
import assert from 'node:assert/strict';
import {genreMatches,genreSlug} from '../src/genres.mjs';
import {genreSeries} from '../src/catalog.mjs';
test('Sci-fi button matches both Trakt and TVmaze names after enrichment',()=>{
 for(const genre of ['Sci-fi','Sci‑fi','Science-Fiction','science-fiction','Science Fiction','SciFi']){
  assert.equal(genreSlug(genre),'science-fiction');
  assert.equal(genreMatches({genre:'Drama',genres:[genre]},'Sci-fi'),true);
 }
 assert.equal(genreMatches({genres:['Fantasy']},'Sci-fi'),false);
 assert.equal(genreMatches({genre:'Thriller'},'Any genre'),true);
});
test('a selected genre queries Trakt directly and fills a thin trending list with matching popular shows',async()=>{
 const orig=globalThis.fetch, calls=[];
 globalThis.fetch=async url=>{
  calls.push(new URL(url));
  const a={ids:{trakt:1},title:'Severance',genre:'science-fiction',genres:['science-fiction']},
    b={ids:{trakt:2},title:'The Expanse',genres:['science-fiction']},c={ids:{trakt:3},title:'Not sci-fi',genres:['drama']};
  return Response.json(url.includes('/trending')?[{show:a},{show:c}]:[a,b,c]);
 };
 try{
  const result=await genreSeries('Sci-fi');
  assert.deepEqual(result.map(x=>x.title),['Severance','The Expanse']);
  assert.deepEqual(calls.map(u=>u.pathname),['/shows/trending','/shows/popular']);
  assert.ok(calls.every(u=>u.searchParams.get('genres')==='science-fiction'));
 }finally{globalThis.fetch=orig;}
});
