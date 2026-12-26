import {artworkUrl} from './artwork.mjs';
import {sameTitle} from './trakt-sync.mjs';
import {airCountdown} from './calendar.mjs';
export const isMovie=item=>item?.kind==='movie';
export const isTrackable=item=>item?.kind==='show'||isMovie(item);
export const movieCaption=item=>[item.year,Number.isFinite(item.runtime)&&item.runtime>0?Math.floor(item.runtime/60)+'h '+item.runtime%60+'m':'Movie'].filter(Boolean).join(' · ');
export function movieCalendarPath(scope,now=new Date(),days=30){
 return '/calendars/'+(scope==='all'?'all':'my')+'/movies/'+now.toISOString().slice(0,10)+'/'+days+'?extended=full,images';
}
export function readMovieCalendar(rows,now=new Date()){
 if(!Array.isArray(rows))throw new Error('Invalid movie calendar response.');
 const seen=new Set();
 return rows.flatMap(row=>{
  const m=row?.movie,releaseDate=row?.released??m?.released;
  if(!m?.ids?.trakt||!m.title||!airCountdown(undefined,releaseDate,now)||seen.has(m.ids.trakt))return [];
  seen.add(m.ids.trakt);
  return [{key:'movie:'+m.ids.trakt,releaseDate,item:{key:'trakt:movie:'+m.ids.trakt,kind:'movie',title:m.title,year:m.year,ids:m.ids,runtime:m.runtime,released:releaseDate,summary:m.overview,poster:artworkUrl(m.images)}}];
 });
}
export function movieWatchlist(saved,log,watched=[]){
 return Object.values(saved??{}).filter(({item,addedAt})=>{
  if(!isMovie(item))return false;
  const after=date=>!addedAt||!date||date.slice(0,10)>=addedAt.slice(0,10);
  return !(log??[]).some(r=>sameTitle(r.item,item)&&after(r.watchedAt||r.day))&&!watched.some(r=>sameTitle(r.item,item)&&after(r.lastWatched));
 }).sort((a,b)=>(b.addedAt||'').localeCompare(a.addedAt||'')).map(r=>r.item);
}
export function movieTotals(stats,localLog){
 if(stats){
  const plays=stats.movies?.plays,minutes=stats.movies?.minutes;
  return {plays:Number.isSafeInteger(plays)&&plays>=0?plays:null,minutes:Number.isSafeInteger(minutes)&&minutes>=0?minutes:null};
 }
 const rows=(localLog??[]).filter(r=>isMovie(r.item));let minutes=0;
 for(const {item} of rows){if(!Number.isSafeInteger(item.runtime)||item.runtime<=0)return {plays:rows.length,minutes:null};minutes+=item.runtime;}
 return {plays:rows.length,minutes};
}
