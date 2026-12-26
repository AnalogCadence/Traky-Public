export const pageSize=50;
export function historyPath(page=1,through='',type=''){
 const p=new URLSearchParams({page:String(Number.isSafeInteger(page)&&page>0?page:1),limit:String(pageSize)});
 if(through)p.set('end_at',through);
 return '/sync/history'+(type==='episodes'?'/episodes':'')+'?'+p;
}
export function combineWatches(...lists){
 const out=new Map();
 for(const list of lists)for(const row of list||[])if(row?.id!=null&&!out.has(row.id))out.set(row.id,row);
 return [...out.values()].sort((a,b)=>(b.watchedAt||b.day||'').localeCompare(a.watchedAt||a.day||''));
}
export function recentMediaWatches(kind,limit,...lists){
 return combineWatches(...lists).filter(row=>row?.item?.kind===kind&&(kind==='show'?row.episode&&Number.isInteger(row.episode.season)&&Number.isInteger(row.episode.number):!row.episode)).slice(0,Math.max(0,limit));
}
export function addHistoryPage(archive,rows,normalized){
 if(!Array.isArray(rows))throw new Error('Trakt returned an invalid history page.');
 return {...archive,log:combineWatches(archive.log,normalized),page:archive.page+1,complete:rows.length===0};
}

// Trakt separates total episode plays (including rewatches) from unique watches
// and movie plays. Null means unavailable and must not be replaced by a page size.
export const tvWatchTotal=stats=>{
 const count=stats?.episodes?.plays;
 return Number.isSafeInteger(count)&&count>=0?count:null;
};

// This is the Trakt TV-only aggregate, not a sum of the loaded history page.
export const tvWatchMinutes=stats=>{
 const minutes=stats?.episodes?.minutes;
 return Number.isSafeInteger(minutes)&&minutes>=0?minutes:null;
};

export function localTvWatchMinutes(watches){
 let minutes=0;
 for(const row of watches||[]){
  if(row?.item?.kind!=='show'||!row.episode)continue;
  const runtime=row.episode.runtime;
  if(!Number.isSafeInteger(runtime)||runtime<=0)return null;
  minutes+=runtime;
 }
 return Number.isSafeInteger(minutes)?minutes:null;
}

export function formatWatchTime(minutes){
 if(!Number.isSafeInteger(minutes)||minutes<0)return '—';
 const days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
 if(days)return days+'d '+hours+'H';
 if(hours)return hours+'H '+minutes%60+'m';
 return minutes+'m';
}
