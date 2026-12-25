import {artworkUrl} from "./artwork.mjs";
import {progress,today} from './model.mjs';
import {sameTitle,watchCount} from './trakt-sync.mjs';
export function followedForUpNext(saved,watched,log){
 const result=[];
 const recent=[...watched].filter(x=>x.item.kind==='show').sort((a,b)=>(b.lastWatched||'').localeCompare(a.lastWatched||''));
 const add=(item,startedAt='')=>{
  if(item.kind!=='show')return;
  const old=result.find(x=>sameTitle(x.item,item));
  if(!old){result.push({item,startedAt});return;}
  if(startedAt>old.startedAt)old.startedAt=startedAt;
  if(!old.item.ids?.trakt&&item.ids?.trakt)old.item={...item,...old.item,ids:item.ids};
 };
 for(const row of recent)add(row.item,row.lastWatched);
 for(const row of log)if(row.episode)add(row.item,row.watchedAt||row.day);
 for(const record of Object.values(saved))add(record.item);
 return result.sort((a,b)=>b.startedAt.localeCompare(a.startedAt));
}
export function traktNextEpisode(row){
 const e=row?.next_episode;
 if(!e||!(Number.isInteger(e.season)&&e.season>0&&Number.isInteger(e.number)&&e.number>0))return null;
 return {season:e.season,number:e.number,name:e.title||`Episode ${e.number}`,ids:e.ids,image:artworkUrl(e.images,['screenshot','thumb','fanart']),airdate:e.first_aired?.slice(0,10),summary:e.overview,runtime:e.runtime};
}
export function upNextRows(followed,state,episodeGuide,hints={},day=today()){
 return followed.flatMap(({item,startedAt})=>{
  const guide=(episodeGuide(item)||[]).filter(e=>e.season>0&&e.number>0).slice().sort((a,b)=>a.season-b.season||a.number-b.number);
  const computed=progress(state,item,guide,day),hint=hints[item.key];
  const availableHint=hint&&(!hint.airdate||hint.airdate<=day)&&watchCount(state,item,hint)===0;
  const listedHint=hint&&guide.find(e=>e.season===hint.season&&e.number===hint.number);
  const choice=availableHint&&(!listedHint?.airdate||listedHint.airdate<=day)?{...hint,...listedHint}:computed.next;
  return choice?[{item,startedAt,episode:choice,computed}]:[];
 });
}

// Account mode is a view of Trakt, not a merge with local activity.
export function traktQueue(watched=[],hiddenIds=[],history=[]){
 const blocked=new Set(hiddenIds), unique=new Map();
 const add=(item,startedAt)=>{
  const id=item?.ids?.trakt;
  if(item?.kind!=='show'||!id||blocked.has(id))return;
  const existing=unique.get(id);
  if(!existing||startedAt>existing.startedAt)unique.set(id,{item,startedAt});
 };
 for(const w of watched)add(w.item,w.lastWatched||'');
 for(const row of history)if(row.episode)add(row.item,row.watchedAt||row.day||'');
 return [...unique.values()].sort((a,b)=>b.startedAt.localeCompare(a.startedAt));
}
export function readTraktUpNext(payload,hiddenIds=[],day=today()){
 if(!Array.isArray(payload))return null;
 const blocked=new Set(hiddenIds),seen=new Set();
 return payload.flatMap(row=>{
  const show=row?.show||row?.progress?.show;
  const id=show?.ids?.trakt;
  const raw=row?.next_episode||row?.progress?.next_episode;
  const episode=traktNextEpisode({next_episode:raw});
  if(!id||!show.title||!episode||blocked.has(id)||seen.has(id)||episode.airdate&&episode.airdate>day)return [];
  seen.add(id);
  return [{item:{key:`trakt:show:${id}`,kind:'show',title:show.title,year:show.year,ids:show.ids,poster:artworkUrl(show.images),colors:['#5f8272','#32434e']},episode,
    computed:{watched:row.progress?.completed??row.completed??0,total:row.progress?.aired??row.aired??0}}];
 });
}
export function traktUpNextRows(queue,hints={},day=today()){
 return queue.flatMap(({item,startedAt})=>{
  const entry=hints[item.key],ep=entry?.episode;
  // null from Trakt means caught up, not “guess an episode”.
  if(!ep||ep.airdate&&ep.airdate>day)return [];
  return [{item,startedAt,episode:ep,computed:{watched:entry.completed,total:entry.aired}}];
 });
}


// The global Up Next feed and hidden-show filter are independent of profile/history sync.
export async function loadDirectUpNext(session,limit=20,hiddenPromise=Promise.resolve([]),day=today()){
 const [payload,hidden]=await Promise.all([session.upNext(1,Math.min(100,limit)),hiddenPromise]);
 const rows=readTraktUpNext(payload,hidden||[],day)||[];
 return {rows,hasMore:Array.isArray(payload)&&payload.length>=limit&&limit<100};
}
