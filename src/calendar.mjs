import {artworkUrl} from './artwork.mjs';

export const personalDays=30, globalDays=7;
export function calendarPath(scope,now=new Date()){
 const start=now.toISOString().slice(0,10);
 const mine=scope!=='all';
 return `/calendars/${mine?'my':'all'}/shows/${start}/${mine?personalDays:globalDays}?extended=full`;
}
// Trakt may index an episode by its streaming premiere day even when first_aired
// is the later television broadcast. Fetch a separate lookback so the normal
// 7/30-day forward request stays within the existing supported window.
export const calendarLookbackDays=7;
export function calendarLookbackPath(scope,now=new Date()){
 const start=new Date(+now-calendarLookbackDays*86400000).toISOString().slice(0,10);
 return `/calendars/${scope==='all'?'all':'my'}/shows/${start}/${calendarLookbackDays}?extended=full`;
}
export async function loadCalendar(request,scope,now=new Date()){
 const [current,previous]=await Promise.all([
  request(calendarPath(scope,now)),
  Promise.resolve().then(()=>request(calendarLookbackPath(scope,now))).catch(()=>null),
 ]);
 if(!Array.isArray(current))throw new Error('Invalid calendar response.');
 const partial=!Array.isArray(previous);
 // A current-window record is authoritative even when already aired.
 // Do not revive such an episode from an older, inconsistent calendar slot.
 const key=row=>{
  const m=row?.show,e=row?.episode,iso=row?.first_aired??e?.first_aired;
  if(!m?.ids?.trakt||!m.title||!Number.isInteger(e?.season)||e.season<0||!Number.isInteger(e?.number)||e.number<1)return null;
  const dateOnly=typeof iso==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(iso);
  if(!Number.isFinite(dateOnly?utcDay(iso):Date.parse(iso)))return null;
  return e.ids?.trakt?'episode:'+e.ids.trakt:`${m.ids.trakt}/${e.season}/${e.number}`;
 };
 const primaryKeys=new Set(current.map(key).filter(Boolean));
 const backfill=partial?[]:previous.filter(row=>!primaryKeys.has(key(row)));
 return {rows:readCalendar([...current,...backfill],now),partial};
}
export function readCalendar(rows,now=new Date()){
 if(!Array.isArray(rows))throw new Error('Invalid calendar response.');
 const seen=new Set();
 return rows.flatMap(row=>{
  const m=row?.show,e=row?.episode;
  const iso=row?.first_aired??e?.first_aired;
  const dateOnly=typeof iso==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(iso);
  const at=dateOnly?null:Date.parse(iso);
  if(!m?.ids?.trakt||!m.title||!Number.isInteger(e?.season)||e.season<0||!Number.isInteger(e?.number)||e.number<1||
   (!dateOnly&&!Number.isFinite(at))||!airCountdown(at,dateOnly?iso:undefined,now))return [];
  const key=e.ids?.trakt?'episode:'+e.ids.trakt:`${m.ids.trakt}/${e.season}/${e.number}`;
  if(seen.has(key))return [];
  seen.add(key);
  return [{key,at,item:{key:`trakt:show:${m.ids.trakt}`,kind:'show',title:m.title,year:m.year,ids:m.ids,poster:artworkUrl(m.images),colors:['#5f8272','#32434e']},
   episode:{season:e.season,number:e.number,name:e.title||`Episode ${e.number}`,ids:e.ids,airdate:iso.slice(0,10),summary:e.overview,runtime:e.runtime,image:artworkUrl(e.images,['screenshot','thumb','fanart'])}}];
 }).sort((a,b)=>calendarSortTime(a)-calendarSortTime(b)||a.item.title.localeCompare(b.item.title));
}
// A date-only entry belongs after known airtimes on that date; this value is never used for alerts.
function calendarSortTime(row){
 return Number.isFinite(row.at)?row.at:+new Date(row.episode.airdate+'T23:59:59.999');
}
export function displayRelease(at){
 return new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(at);
}

// Omit the progress meter when neither Trakt nor a complete guide has a count.
export function calendarWatchProgress(...candidates){
 for(const candidate of candidates){
  const {watched,total}=candidate??{};
  if(!Number.isInteger(total)||total<=0||!Number.isInteger(watched)||watched<0||watched>total)continue;
  return {watched,total,percent:watched*100/total};
 }
 return null;
}

export function episodeAirLabel(episode,now=new Date()){
 const at=episode?.releaseAt;
 if(Number.isFinite(at)&&at>0&&!Number.isNaN(+new Date(at))){
  return `${at>+now?'Airs':'Aired'} ${displayRelease(at)}`;
 }
 const day=episode?.airdate;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day??''))return '';
 const utcDate=new Date(day+'T12:00:00Z');
 if(Number.isNaN(+utcDate)||utcDate.toISOString().slice(0,10)!==day)return '';
 const localDate=new Date(day+'T12:00:00');
 const localToday=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 const date=new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(localDate);
 return `${day>=localToday?'Airs':'Aired'} ${date}`;
}

// Count local calendar days, not 24-hour periods: tomorrow is one day away
// even near midnight or when the local UTC offset changes for daylight saving.
const utcDay=day=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day??''))return NaN;
 const value=new Date(day+'T00:00:00Z');
 return Number.isFinite(+value)&&value.toISOString().slice(0,10)===day?+value:NaN;
};
const localDay=date=>date.getFullYear().toString().padStart(4,'0')+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
export function airCountdown(at,airdate,now=new Date()){
 if(!Number.isFinite(+now))return null;
 let day=airdate;
 if(Number.isFinite(at)&&at>0){
  if(at<=+now)return null;
  const release=new Date(at);
  if(!Number.isFinite(+release))return null;
  day=localDay(release);
 }
 const days=(utcDay(day)-utcDay(localDay(now)))/86400000;
 return Number.isFinite(days)&&days>=0?{days}:null;
}

// Calendar groups use the device's local date; a calendar week is Monday–Sunday.
// Known airtimes are shown separately from the date, and unknown times stay unknown.
export function groupCalendarEpisodes(rows,now=new Date(),limit=Infinity){
 const buckets=[{key:'week',label:'THIS WEEK',rows:[]},{key:'month',label:'THIS MONTH',rows:[]},{key:'later',label:'LATER',rows:[]}];
 const endOfWeek=6-((now.getDay()+6)%7);
 const dateFormat=new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric'});
 const timeFormat=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'});
 const upcoming=rows.flatMap(row=>{
  const hasTime=Number.isFinite(row.at)&&row.at>0;
  const countdown=airCountdown(hasTime?row.at:undefined,row.episode?.airdate??row.releaseDate,now);
  if(!countdown)return [];
  const day=hasTime?new Date(row.at):new Date((row.episode?.airdate??row.releaseDate)+'T12:00:00');
  const date=dateFormat.format(day);
  const airtime=hasTime?timeFormat.format(day):row.item?.kind==='movie'?null:'TIME TBA';
  const inMonth=day.getFullYear()===now.getFullYear()&&day.getMonth()===now.getMonth();
  const index=!inMonth?2:countdown.days<=endOfWeek?0:1;
  return [{...row,releaseAt:hasTime?row.at:undefined,date,airtime,countdown,index,
   sortTime:hasTime?+day:Infinity}];
 }).sort((a,b)=>a.countdown.days-b.countdown.days||a.sortTime-b.sortTime||
  (a.item?.title||'').localeCompare(b.item?.title||'')||String(a.key).localeCompare(String(b.key)));
 const total=upcoming.length;
 for(const {index,sortTime,...row} of upcoming.slice(0,limit))buckets[index].rows.push(row);
 return {groups:buckets.filter(group=>group.rows.length),total};
}
