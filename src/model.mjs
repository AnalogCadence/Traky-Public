import {watchCount} from './trakt-sync.mjs';
import {sanitizeShowPreferences,withShowPreference} from './show-preferences.mjs';
export const makeState = () => ({ saved:{}, log:[], ratings:{}, reviews:{}, lists:[], showPreferences:[], checkIn:null });
export const mediaKey = item => item.key;
export const epKey = (item, episode) => episode ? `${item.key}/${episode.season}/${episode.number}` : item.key;
export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`;
export function validDay(s) { 
  if (!/^\d{4}-\d\d-\d\d$/.test(s || '')) return false;
  const d = new Date(s + 'T12:00:00Z');
  return !Number.isNaN(+d) && d.toISOString().slice(0,10) === s;
}
export function today(now = new Date()) { 
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
}
export function progress(state, show, episodes, day=today()) {
  const all = episodes.filter(e=>e.number != null && (!e.airdate || e.airdate<=day));
  const seen = new Set(all.filter(e=>watchCount(state,show,e)>0).map(e=>epKey(show,e)));
  return {total:all.length, watched:all.filter(e=>seen.has(epKey(show,e))).length, next:all.find(e=>!seen.has(epKey(show,e))) ?? null,
    upcoming:episodes.filter(e=>e.airdate && e.airdate>day).sort((a,b)=>a.airdate.localeCompare(b.airdate))[0] ?? null};
}
export function reduce(state, action) {
  const {item, episode} = action;
  switch(action.type) {
    case 'save': {
      const saved={...state.saved};
      if(saved[item.key]) delete saved[item.key]; else saved[item.key]={item,addedAt:action.at};
      return {...state,saved};
    }
    case 'log': {
      if(!validDay(action.date) || (item.kind==='show'&&!episode) || state.log.some(x=>x.id===action.id)) return state;
      return {...state,log:[{id:action.id,item,episode:episode??null,day:action.date},...state.log],
        checkIn: state.checkIn && epKey(state.checkIn.item,state.checkIn.episode)===epKey(item,episode) ? null : state.checkIn};
    }
    case 'removeLog': return {...state,log:state.log.filter(x=>x.id!==action.id)};
    case 'rate': { 
      if(!Number.isInteger(action.value) || action.value<0 || action.value>10) return state;
      const ratings={...state.ratings};
      const key=action.season!=null?`${item.key}/season/${action.season}`:epKey(item,episode);
      if(action.value===0) delete ratings[key]; else ratings[key]=action.value;
      return {...state,ratings};
    }
    case 'note': {
      const reviews={...state.reviews};
      const text=action.text.trim().slice(0,1500);
      if(!text) delete reviews[epKey(item,episode)];
      else reviews[epKey(item,episode)]={text,spoiler:!!action.spoiler};
      return {...state,reviews};
    }
    case 'makeList': {
      const name=action.name.trim().slice(0,60);
      return !name || state.lists.some(l=>l.name.toLowerCase()===name.toLowerCase())?state:
        {...state,lists:[...state.lists,{id:action.id,name,entries:[]}]};
    }
    case 'listItem': return {...state,lists:state.lists.map(l=>l.id!==action.id?l:{...l,
      entries:l.entries.some(e=>e.key===item.key)?l.entries.filter(e=>e.key!==item.key):[...l.entries,item]})};
    case 'showPreference': return {...state,showPreferences:withShowPreference(state.showPreferences??[],item,action.status)};
    case 'checkIn': return {...state,checkIn:{item,episode:episode??null,at:action.at}};
    case 'clearCheckIn': return {...state,checkIn:null};
    default: return state;
  }
}
export function sanitizeState(x) {
  if(!x||typeof x!=='object') return makeState();
  const object=a=>a&&typeof a==='object'&&!Array.isArray(a)?a:{};
  return {saved:object(x.saved),ratings:object(x.ratings),reviews:object(x.reviews),
    log:Array.isArray(x.log)?x.log.filter(e=>e?.item?.key&&validDay(e.day)):[],
    lists:Array.isArray(x.lists)?x.lists.filter(l=>l?.name&&Array.isArray(l.entries)):[],
    showPreferences:sanitizeShowPreferences(x.showPreferences),
    checkIn:x.checkIn?.item?.key?x.checkIn:null};
}
