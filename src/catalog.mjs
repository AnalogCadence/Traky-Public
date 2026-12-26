import {genreSlug,genreMatches} from "./genres.mjs";
import {artworkUrl,mediaUrl} from "./artwork.mjs";
import {previewClientId} from "./trakt-public-config.mjs";
const episodeRows=(titles)=>titles.map((name,i)=>({season:1,number:i+1,name}));
const show=(id,title,year,genre,service,colors,summary,titles)=>({key:`tv:${id}`,id,kind:'show',title,year,genre,service,colors,summary,
  poster: {44933:'https://static.tvmaze.com/uploads/images/medium_portrait/548/1371406.jpg',54198:'https://static.tvmaze.com/uploads/images/medium_portrait/629/1574642.jpg',37336:'https://static.tvmaze.com/uploads/images/medium_portrait/506/1265637.jpg'}[id],
  url:`https://www.tvmaze.com/shows/${id}`,starter:episodeRows(titles)});
const film=(title,year,genre,colors,summary)=>({key:`film:${title.toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${year}`,kind:'movie',title,year,genre,colors,summary});
export const featured=[
  show(44933,'Severance',2022,'Sci-fi','Apple TV',['#698e82','#10292f'],'Office workers live two separate lives after a procedure divides their memories.',['Good News About Hell','Half Loop','In Perpetuity','The You You Are']),
  show(54198,'The Bear',2022,'Drama','FX',['#b9553f','#232b45'],'A chef comes home to run the family sandwich shop in Chicago.',['System','Hands','Brigade','Dogs']),
  show(37336,'Shōgun',2024,'Drama','FX',['#be6c42','#391e23'],'An English sailor arrives in Japan amid a struggle for power.',['Anjin','Servants of Two Masters','Tomorrow Is Tomorrow','The Eightfold Fence']),
  show(82,'Game of Thrones',2011,'Fantasy','HBO',['#748776','#252a26'],'Rival houses fight over the throne of Westeros.',['Winter Is Coming','The Kingsroad','Lord Snow','Cripples, Bastards, and Broken Things']),
  film('Dune: Part Two',2024,'Sci-fi',['#c37c3e','#53291e'],'Paul Atreides joins the Fremen as war for Arrakis escalates.'),
  film('Past Lives',2023,'Romance',['#9c8a76','#33374e'],'Two childhood friends meet again years after one leaves South Korea.'),
  film('Oppenheimer',2023,'History',['#cc693e','#292126'],'A physicist leads the race to develop the first atomic bomb.'),
  film('Parasite',2019,'Thriller',['#49766e','#262827'],'The Kim family gradually finds work in a wealthy household.'),
  film('Manjummel Boys',2024,'Thriller',['#ac9757','#313f34'],'A group of friends must rescue one of their own after a trip to Kodaikanal goes wrong.'),
  film('All We Imagine as Light',2024,'Drama',['#9f747d','#283952'],'Three women in Mumbai negotiate love, work, and a sense of home.'),
  film('Aavesham',2024,'Comedy',['#ca7251','#431f27'],'Three students befriend an eccentric local gangster.'),
];
function plain(s){return String(s||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()}
export const trId=process.env.EXPO_PUBLIC_TRAKT_CLIENT_ID || previewClientId;
export const palette=[['#5f8272','#32434e'],['#b56f55','#473636'],['#6b7899','#242c41'],['#a59465','#494232']];
async function request(url,{signal,headers,timeoutMs=12000}={}) {
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 const cancel=()=>controller.abort();
 if(signal?.aborted) controller.abort(); else signal?.addEventListener('abort',cancel,{once:true});
 try { const res=await fetch(url,{signal:controller.signal,headers});if(!res.ok)throw new Error(`HTTP ${res.status}`);return await res.json();}
 finally {clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}
const tv=(path,signal)=>request('https://api.tvmaze.com'+path,{signal});
export const trakt=(path,signal)=>{if(!trId)throw new Error('Trakt client ID not configured');return request('https://api.trakt.tv'+path,{signal,headers:{'trakt-api-key':trId,'trakt-api-version':'2',Accept:'application/json'}})};
const toShow=m=>({key:`tv:${m.id}`,id:m.id,kind:'show',title:m.name,year:Number(m.premiered?.slice(0,4))||null,genre:m.genres?.[0],genres:m.genres??[],service:m.webChannel?.name??m.network?.name,summary:plain(m.summary),poster:m.image?.medium,colors:palette[m.id%palette.length],url:m.url,imdb:m.externals?.imdb});
const toTrakt=(m,kind)=>({key:`trakt:${kind}:${m.ids.trakt}`,kind,title:m.title,year:m.year,ids:m.ids,runtime:m.runtime,released:m.released,poster:artworkUrl(m.images),summary:plain(m.overview),genre:m.genres?.[0],genres:m.genres??[],colors:palette[m.ids.trakt%palette.length],url:`https://trakt.tv/${kind==='movie'?'movies':'shows'}/${m.ids.slug||m.ids.trakt}`});
export const folded=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function matchLocal(q,items=featured) { const term=folded(q.trim());return items.filter(x=>folded(x.title).includes(term));}
export function merge(items) {const keys=new Set();return items.filter(x=>{const key=`${x.kind}|${folded(x.title)}|${x.year}`;if(keys.has(key))return false;keys.add(key);return true;});}
export async function searchRemote(q,signal,{seriesOnly=false}={}) {
 const p=[tv('/search/shows?q='+encodeURIComponent(q),signal).then(d=>d.filter(x=>x.show?.id).map(x=>toShow(x.show)))];
 if(trId)p.push(trakt('/search/'+(seriesOnly?'show':'movie,show')+'?query='+encodeURIComponent(q)+'&limit=18&extended=full,images',signal).then(d=>d.flatMap(x=>x.movie?[toTrakt(x.movie,'movie')]:x.show?[toTrakt(x.show,'show')]:[])));
 const results=await Promise.allSettled(p);
 return {items:merge(results.flatMap(r=>r.status==='fulfilled'?r.value:[])),offline:results.every(r=>r.status==='rejected')};
}
export async function enrich(signal) {
 const shots=await Promise.allSettled(featured.filter(m=>m.id).map(x=>tv('/shows/'+x.id,signal).then(m=>[x.key,toShow(m)])));
 return Object.fromEntries(shots.filter(x=>x.status==='fulfilled').map(x=>x.value));
}
export async function trending(kind,signal) {
 const type=kind==='movie'?'movies':'shows';
 const rows=await trakt(`/${type}/trending?limit=18&extended=full,images`,signal);
 return rows.flatMap(row=>row[kind]?.ids?.trakt?[toTrakt(row[kind],kind)]:[]);
}
export async function genreSeries(label,signal){
 const slug=genreSlug(label);
 if(!slug||slug==='any-genre')return [];
 const query='?limit=24&extended=full&genres='+encodeURIComponent(slug);
 let recent=[];
 try {
  const rows=await trakt('/shows/trending'+query,signal);
  recent=rows.flatMap(x=>x.show?.ids?.trakt?[toTrakt(x.show,'show')]:[]).filter(x=>genreMatches(x,slug));
 } catch(e){if(signal?.aborted)throw e;}
 if(recent.length>=8)return recent;
 try {
  const rows=await trakt('/shows/popular'+query,signal);
  const more=rows.flatMap(x=>x.ids?.trakt?[toTrakt(x,'show')]:x.show?.ids?.trakt?[toTrakt(x.show,'show')]:[]).filter(x=>genreMatches(x,slug));
  return merge([...recent,...more]);
 } catch(e){if(recent.length)return recent;throw e;}
}
export async function fetchEpisodes(item,signal) {
 if(item.kind==='movie')return [];
 if(item.id) {try {return (await tv(`/shows/${item.id}/episodes`,signal)).filter(e=>e.number!=null).map(e=>({id:e.id,name:e.name,season:e.season,number:e.number,airdate:e.airdate,image:e.image?.medium,runtime:e.runtime,summary:plain(e.summary)}));} catch(e){if(!item.ids?.trakt||signal?.aborted)throw e;}}
 if(item.ids?.trakt&&trId) {
  const path=`/shows/${item.ids.trakt}/seasons`;
  const seasons=(await trakt(path+'?extended=episodes,full',signal)).filter(s=>s.number>0);
  const toEpisode=(e,season)=>({id:e.ids?.trakt,ids:e.ids,name:e.title||`Episode ${e.number}`,season,number:e.number,airdate:e.first_aired?.slice(0,10),image:artworkUrl(e.images,['screenshot','thumb','fanart']),runtime:e.runtime,summary:plain(e.overview)});
  const fromList=seasons.flatMap(s=>(s.episodes??[]).map(e=>toEpisode(e,s.number)));
  if(fromList.length||!seasons.length)return fromList;
  const all=[];
  for(let i=0;i<seasons.length;i+=4) {
   const week=await Promise.all(seasons.slice(i,i+4).map(s=>trakt(path+'/'+s.number+'?extended=full',signal).then(ep=>ep.map(e=>toEpisode(e,s.number)))));
   all.push(...week.flat());
  }
  return all;
 }
 return item.starter??[];
}
export async function fetchMovieDetails(item,signal){
 if(item.ids?.trakt)return toTrakt(await trakt('/movies/'+item.ids.trakt+'?extended=full,images',signal),'movie');
 const rows=await trakt('/search/movie?query='+encodeURIComponent(item.title)+'&limit=20&extended=full,images',signal);
 const exact=rows.map(r=>r.movie).filter(m=>m?.ids?.trakt&&folded(m.title)===folded(item.title)&&Number(m.year)===Number(item.year));
 return exact.length===1?toTrakt(exact[0],'movie'):null;
}
export async function fetchCast(item,signal) {
 if(item.id) return (await tv(`/shows/${item.id}/cast`,signal)).slice(0,12).map(x=>({name:x.person?.name,role:x.character?.name,photo:x.person?.image?.medium,url:x.person?.url}));
 if(item.ids?.trakt&&trId) {const r=await trakt(`/${item.kind==='movie'?'movies':'shows'}/${item.ids.trakt}/people`,signal);return (r.cast??[]).slice(0,12).map(x=>({name:x.person?.name,role:x.characters?.join(', ')}));}
 return [];
}

const artLookups=new Map(), queued=[];
let runningLookups=0;
function advanceArtwork(){
 while(runningLookups<4&&queued.length){
  const job=queued.shift();runningLookups++;
  Promise.resolve().then(job.task).then(job.resolve,()=>job.resolve(null)).finally(()=>{runningLookups--;advanceArtwork();});
 }
}
function findArt(key,task){
 if(artLookups.has(key))return artLookups.get(key);
 const pending=new Promise(resolve=>{queued.push({task,resolve});advanceArtwork();});
 if(artLookups.size>180)artLookups.delete(artLookups.keys().next().value);
 artLookups.set(key,pending);
 return pending;
}
async function findTvmaze(item){
 if(item.id)return {id:item.id,image:item.poster?{medium:item.poster}:null};
 const imdb=item.ids?.imdb||item.imdb,tvdb=item.ids?.tvdb;
 if(imdb||tvdb){
  try {return await tv('/lookup/shows?'+(imdb?'imdb='+encodeURIComponent(imdb):'thetvdb='+encodeURIComponent(tvdb)));}catch{}
 }
 if(!item.year)return null;
 const rows=await tv('/search/shows?q='+encodeURIComponent(item.title));
 const exact=rows.map(x=>x.show).filter(x=>x&&folded(x.name)===folded(item.title)&&Number(x.premiered?.slice(0,4))===Number(item.year));
 return exact.length===1?exact[0]:null;
}
export async function tvmazeArtwork(item,episode){
 if(item.kind!=='show')return '';
 const identity=item.ids?.imdb||item.imdb||item.ids?.tvdb||item.id||item.key;
 const show=await findArt('tvmaze:'+identity,()=>findTvmaze(item));
 if(!show?.id)return '';
 if(episode&&episode.number>0){
  const still=await findArt(`tvmaze:${show.id}/${episode.season}/${episode.number}`,async()=>{
   const row=await tv(`/shows/${show.id}/episodebynumber?season=${episode.season}&number=${episode.number}`);
   return mediaUrl(row.image?.medium||row.image?.original);
  });
  if(still)return still;
 }
 return mediaUrl(show.image?.medium||show.image?.original);
}
export function traktArtwork(item,episode){
 if(!trId||item.key?.startsWith('custom:'))return Promise.resolve('');
 return findArt(`trakt:${item.key}:${episode?.season||''}:${episode?.number||''}`,async()=>{
  const collection=item.kind==='movie'?'movies':'shows';
  let id=item.ids?.trakt;
  if(!id&&item.kind==='movie'&&item.year){
   const rows=await trakt('/search/movie?query='+encodeURIComponent(item.title)+'&limit=20&extended=full,images');
   const exact=rows.map(x=>x.movie).filter(x=>x&&folded(x.title)===folded(item.title)&&Number(x.year)===Number(item.year));
   if(exact.length!==1)return '';
   return artworkUrl(exact[0].images);
  }
  if(!id)return '';
  const path=`/${collection}/${id}`;
  if(episode){
   const e=await trakt(path+`/seasons/${episode.season}/episodes/${episode.number}?extended=full`);
   const still=artworkUrl(e.images,['screenshot','thumb','fanart']);if(still)return still;
  }
  const m=await trakt(path+'?extended=full,images');
  return artworkUrl(m.images);
 });
}
