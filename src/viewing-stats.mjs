import {artworkUrl} from './artwork.mjs';
import {localTvWatchMinutes,tvWatchMinutes,tvWatchTotal} from './history.mjs';

const count = n => Number.isSafeInteger(n) && n>=0 ? n : null;
export const statDay = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export function statsWindow(now=new Date()){
 const month=new Date(now.getFullYear(),now.getMonth(),1);
 const recent=new Date(now.getFullYear(),now.getMonth(),now.getDate()-29);
 return {month:statDay(month),recent:statDay(recent),end:statDay(now),startAt:new Date(Math.min(+month,+recent)).toISOString(),endAt:now.toISOString()};
}
const top = rows => [...rows].sort((a,b)=>b.plays-a.plays||a.item.title.localeCompare(b.item.title)).slice(0,5);

export function summarizeViewing(log,{start='',end='9999-12-31'}={}){
 const shows=new Map(),episodes=new Set(),days=new Map(),watches=[];
 for(const row of log??[]){
  if(row?.item?.kind!=='show'||!row.item.key||!row.episode)continue;
  const {item,episode,watchedAt}=row;
  const t=watchedAt?new Date(watchedAt):null;
  const day=t&&Number.isFinite(+t)?statDay(t):row.day;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day??'')||day<start||day>end)continue;
  watches.push(row);
  const key=item.ids?.trakt?'trakt:show:'+item.ids.trakt:item.key;
  episodes.add(key+'/'+episode.season+'/'+episode.number);
  const previous=shows.get(key);
  shows.set(key,{item,plays:(previous?.plays??0)+1});
  days.set(day,(days.get(day)??0)+1);
 }
 return {plays:watches.length,minutes:localTvWatchMinutes(watches),shows:shows.size,unique:episodes.size,
  repeats:watches.length-episodes.size,activeDays:days.size,top:top(shows.values()),days};
}
export function viewingSeries(summary,start,end){
 const out=[];
 for(let t=new Date(start+'T12:00:00');Number.isFinite(+t)&&statDay(t)<=end&&out.length<31;t.setDate(t.getDate()+1)){
  const day=statDay(t);out.push({day,count:summary.days.get(day)??0});
 }
 return out;
}
export function accountViewing(raw){
 const plays=tvWatchTotal(raw),unique=count(raw?.episodes?.watched);
 return {plays,unique,minutes:tvWatchMinutes(raw),shows:count(raw?.shows?.watched),
  repeats:plays!=null&&unique!=null&&plays>=unique?plays-unique:null,
  ratings:[count(raw?.shows?.ratings),count(raw?.seasons?.ratings),count(raw?.episodes?.ratings)]};
}
const showItem = m => ({key:'trakt:show:'+m.ids.trakt,kind:'show',title:m.title,year:m.year,ids:m.ids,poster:artworkUrl(m.images)});
export function statsLog(rows){
 return rows.map(r=>({id:r.id,item:showItem(r.show),day:r.watched_at.slice(0,10),watchedAt:r.watched_at,
  episode:{season:r.episode.season,number:r.episode.number,runtime:r.episode.runtime}}));
}
export const rankedTraktShows = rows => top(rows.map(r=>({item:showItem(r.show),plays:r.plays})).filter(r=>r.plays>0));
export const historyRowId = r => r?.show?.ids?.trakt&&r.show.title&&Number.isFinite(Date.parse(r.watched_at))&&Number.isInteger(r.episode?.season)&&Number.isInteger(r.episode?.number)?r.id:null;
export const watchedShowRowId = r => r?.show?.title&&count(r?.plays)!=null?r.show.ids?.trakt:null;

// Require pagination to finish rather than display incomplete data as totals.
export async function collectViewingPages(fetchPage,key,aborted=()=>false){
 const result=new Map();
 for(let page=1;page<=50;page++){
  if(aborted())return null;
  const rows=await fetchPage(page);
  if(aborted())return null;
  if(!Array.isArray(rows))throw new Error('Invalid Trakt stats page');
  if(!rows.length)return [...result.values()];
  const old=result.size;
  for(const row of rows){
   const id=key(row);
   if(id==null)throw new Error('Missing stats row data');
   if(!result.has(id))result.set(id,row);
  }
  if(old===result.size)throw new Error('Repeated Trakt stats page');
 }
 throw new Error('Trakt stats page limit reached');
}
