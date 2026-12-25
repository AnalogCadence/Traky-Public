const today=now=>[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
const fold=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const titleKey=m=>m?.year&&m?.title?`${m.kind}:${fold(m.title)}:${m.year}`:null;
const idKey=m=>m?.ids?.trakt?`${m.kind}:${m.ids.trakt}`:null;
const imdbKey=m=>m?.ids?.imdb||m?.imdb;
export function sameTitle(a,b){
 if(!a||!b||a.kind!==b.kind)return false;
 if(idKey(a)&&idKey(b))return idKey(a)===idKey(b);
 if(imdbKey(a)&&imdbKey(b))return imdbKey(a)===imdbKey(b);
 if(a.key===b.key)return true;
 return Boolean(titleKey(a)&&titleKey(a)===titleKey(b));
}
export function watchCount(state,item,episode=null){
 const cloud=(state.cloudWatched||[]).find(row=>sameTitle(row.item,item));
 const remote=episode?(cloud?.episodes?.[`${episode.season}/${episode.number}`]||0):(cloud?.plays||0);
 const local=state.log.filter(r=>!r.id.startsWith('trakt-log:')&&sameTitle(r.item,item)&&(episode?r.episode?.season===episode.season&&r.episode?.number===episode.number:!r.episode)).length;
 const recent=state.log.filter(r=>r.id.startsWith('trakt-log:')&&sameTitle(r.item,item)&&(episode?r.episode?.season===episode.season&&r.episode?.number===episode.number:!r.episode)).length;
 return local+Math.max(remote,recent);
}
export function watchTimestamp(day,now=new Date()){
 return (day===today(now)?now:new Date(day+'T12:00:00')).toISOString();
}
export function constructSyncState(local,cloud){
 if(!cloud)return local;
 const saved={...cloud.saved};
 for(const [key,value] of Object.entries(local.saved)){
  if(!Object.values(saved).some(other=>sameTitle(value.item,other.item)))saved[key]=value;
 }
 return {...local,saved,cloudWatched:cloud.watched||[],log:[...local.log,...cloud.log].sort((a,b)=>b.day.localeCompare(a.day)),ratings:{...local.ratings,...cloud.ratings}};
}
export function parseWatched(rows,kind){
 return rows.flatMap(r=>{
  const m=r[kind];if(!m?.ids?.trakt)return [];
  const episodes={};if(kind==='show')for(const s of r.seasons||[])for(const e of s.episodes||[])episodes[`${s.number}/${e.number}`]=Math.max(1,e.plays||0);
  return [{lastWatched:r.last_watched_at||'',item:{kind,key:`trakt:${kind}:${m.ids.trakt}`,ids:m.ids,title:m.title,year:m.year},episodes,plays:kind==='movie'?Math.max(1,r.plays||0):0}];
 });
}
export async function resolveTitle(session,item){
 if(item.ids?.trakt)return item;
 if(item.key.startsWith('custom:'))return null;
 const imdb=imdbKey(item);
 const results=imdb?await session.identifyImdb(imdb,item.kind):item.year?await session.findTitle(item.title,item.kind):[];
 const matches=results.map(row=>row[item.kind]).filter(m=>m?.ids?.trakt&&(imdb?m.ids.imdb===imdb:fold(item.title)===fold(m.title)&&Number(item.year)===Number(m.year)));
 return matches.length===1?{...item,ids:matches[0].ids}:null;
}
export async function resolveEpisode(session,item,ep){
 if(ep.ids?.trakt)return ep;
 const raw=await session.episode(item.ids.trakt,ep.season,ep.number);
 if(!raw?.ids?.trakt||raw.season!==ep.season||raw.number!==ep.number)return null;
 return {...ep,ids:raw.ids};
}
export function assertWrite(result,type){
 if(!result||Object.values(result.not_found||{}).some(v=>Array.isArray(v)&&v.length))throw new Error('Trakt could not find this item.');
 const counts=k=>Object.values(result[k]||{}).reduce((n,v)=>n+(Number(v)||0),0);
 if(type==='history'&&!counts('added'))throw new Error('Trakt did not confirm the watch. Refresh before trying again.');
}
