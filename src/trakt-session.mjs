import {calendarPath} from "./calendar.mjs";
import {movieCalendarPath} from './movies.mjs';
import {historyPath} from "./history.mjs";
// Adapter for a future authenticated transport. No secrets or tokens are stored by Traky.
export function makeTraktSession(request) {
 const endpoint=(path,body)=>request(path,body===undefined?{method:'GET'}:{method:'POST',body});
 const section=(item,ep)=>ep?'episodes':item.kind==='movie'?'movies':'shows';
 const payload=(item,ep,values={})=>{
   const ids=ep?ep.ids:item.ids;
   if(!ids?.trakt&&!ids?.imdb) throw new Error('Match the title with Trakt first');
   return {[section(item,ep)]:[{ids,...values}]};
 };
 return {
  profileDetails:()=>endpoint('/users/me?extended=full'),
  userStats:()=>endpoint('/users/me/stats'),
  viewingHistory:(page,startAt,endAt)=>endpoint('/sync/history/episodes?'+new URLSearchParams({page:String(page),limit:'100',start_at:startAt,end_at:endAt,extended:'full'})),
  viewingShows:page=>endpoint('/sync/watched/shows?'+new URLSearchParams({page:String(page),limit:'100'})),
  watchlist:()=>endpoint('/sync/watchlist?extended=full,images'),
  hiddenProgressShows:async()=>{
   const ids=new Set();
   for(let page=1;;page++){
    const rows=await endpoint(`/users/hidden/progress_watched?type=show&page=${page}&limit=100`);
    if(!Array.isArray(rows)||!rows.length)break;
    const old=ids.size;
    for(const row of rows)if(row.show?.ids?.trakt)ids.add(row.show.ids.trakt);
    if(ids.size===old||rows.length<100)break;
   }
   return [...ids];
  },
  upNext:(page=1,limit=20)=>endpoint(`/sync/progress/up_next?page=${page}&limit=${limit}&extended=full&include_stats=true`),
  showProgress:id=>endpoint('/shows/'+encodeURIComponent(id)+'/progress/watched?hidden=false&specials=false'),
  calendar:(now)=>endpoint(calendarPath('my',now)),
  movieCalendar:(now)=>endpoint(movieCalendarPath('my',now)),
  movieDetails:id=>endpoint('/movies/'+encodeURIComponent(id)+'?extended=full,images'),
  movieHistoryAt:(startAt,endAt)=>endpoint('/sync/history/movies?'+new URLSearchParams({page:'1',limit:'100',start_at:startAt,end_at:endAt,extended:'full'})),
  watchedShows:()=>endpoint('/sync/watched/shows'),
  watchedMovies:()=>endpoint('/sync/watched/movies'),
  identifyImdb:(id,kind)=>endpoint('/search/imdb/'+encodeURIComponent(id)+'?type='+kind),
  findTitle:(title,kind)=>endpoint('/search/'+kind+'?query='+encodeURIComponent(title)+'&limit=20'),
  episode:(show,season,number)=>endpoint(`/shows/${show}/seasons/${season}/episodes/${number}`),
  season:(show,number)=>endpoint(`/shows/${show}/seasons?extended=full`).then(a=>a.find(s=>s.number===number)),
  removeWatch:id=>endpoint('/sync/history/remove',{ids:[id]}),
  history:(page=1,through)=>endpoint(historyPath(page,through)+'&extended=full,images'),
  recentMovieHistory:(through)=>endpoint('/sync/history/movies?'+new URLSearchParams({limit:'20',page:'1',end_at:through,extended:'full,images'})),
  episodeHistory:(page=1,through)=>endpoint(historyPath(page,through,'episodes')),
  ratings:()=>endpoint('/sync/ratings'),
  lists:()=>endpoint('/users/me/lists'),
  addWatchlist:item=>endpoint('/sync/watchlist',payload(item)),
  removeWatchlist:item=>endpoint('/sync/watchlist/remove',payload(item)),
  log:(item,ep,iso)=>endpoint('/sync/history',payload(item,ep,{watched_at:iso})),
  rate:(item,ep,rating,season)=>{
   const ids=season?.ids;
   const body=ids?.trakt?{seasons:[{ids,...(rating?{rating}:{})}]}:payload(item,ep,rating?{rating}:{});
   return endpoint(rating?'/sync/ratings':'/sync/ratings/remove',body);
  },
  checkIn:(item,ep)=>{
    const media=payload(item,ep);
    const k=Object.keys(media)[0];
    if(k==='shows')throw new Error('Select an episode to check in');
    return endpoint('/checkin',{[k==='movies'?'movie':'episode']:media[k][0]});
  },

 };
}
