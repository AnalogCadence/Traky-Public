import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mediaUrl,artworkUrl,cachedArtwork} from '../src/artwork.mjs';
const host='walter-r2.trakt.tv/images/';
test('normalizes Trakt-hosted artwork and rejects unrelated hosts',()=>{
 assert.equal(artworkUrl({poster:[host+'poster.webp']}),'https://'+host+'poster.webp');
 assert.equal(artworkUrl({thumb:[{url:host+'thumb.webp'}]},['screenshot','thumb']),'https://'+host+'thumb.webp');
 assert.equal(mediaUrl('https://static.tvmaze.com/uploads/images/medium_portrait/1/1.jpg'),'https://static.tvmaze.com/uploads/images/medium_portrait/1/1.jpg');
 assert.equal(mediaUrl('https://walter-r2.trakt.tv.evil.test/images/x'),'');
 assert.equal(mediaUrl('javascript:alert(1)'),'');
 assert.equal(mediaUrl('https://walter-r2.trakt.tv/private'),'');
});
test('downloads Trakt artwork once without credentials and caches it for rendering',async()=>{
 const art='https://'+host+'mock.webp',items=new Map();let n=0;
 const caches={open:async()=>({match:key=>items.get(key),put:async(key,response)=>{items.set(key,response)},keys:async()=>[...items.keys()]})};
 const fetcher=async(url,options)=>{
  assert.equal(url,art);assert.equal(options.credentials,'omit');assert.equal(options.mode,'cors');n++;
  return new Response(new Uint8Array([1,2,3]),{headers:{'Content-Type':'image/webp'}});
 };
 const [first,second]=await Promise.all([cachedArtwork(art,{fetcher,caches}),cachedArtwork(art,{fetcher,caches})]);
 assert.equal(first.size,3);assert.equal(second.size,3);assert.equal(n,1);assert.equal(items.size,1);
 const invalid=await cachedArtwork('https://'+host+'bad.webp',{fetcher:async()=>new Response('<html>',{headers:{'Content-Type':'text/html'}}),caches});
 assert.equal(invalid,null);assert.equal(items.size,1);
});
test('recognizes current Trakt media CDN artwork, only known media paths',()=>{
 const poster='media.trakt.tv/movies/1193890/medium/poster.webp';
 assert.equal(artworkUrl({poster:[poster]}),'https://'+poster);
 assert.equal(mediaUrl('https://media.trakt.tv/shows/42/thumb/fanart.webp'),'https://media.trakt.tv/shows/42/thumb/fanart.webp');
 for(const x of ['https://media.trakt.tv.evil.test/movies/1/medium/poster.webp','https://media.trakt.tv/private/token','https://media.trakt.tv/movies/1/medium/poster.svg','https://media.trakt.tv/movies/foo/medium/poster.webp','https://evil.test/movies/1193890/medium/poster.webp'])assert.equal(mediaUrl(x),'');
});
