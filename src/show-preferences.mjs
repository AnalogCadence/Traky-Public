import {sameTitle} from './trakt-sync.mjs';

const validStatus=status=>status==='hidden'||status==='dropped';
const validShow=item=>item?.kind==='show'&&typeof item.key==='string'&&!!item.key&&typeof item.title==='string'&&!!item.title;
export function sanitizeShowPreferences(value){
 return Array.isArray(value)?value.filter(x=>validShow(x?.item)&&validStatus(x.status)):[];
}
const match=(a,b)=>a?.key===b?.key||sameTitle(a,b);
export function showPreference(entries,item){
 return validShow(item)?entries.find(row=>match(row.item,item))?.status??null:null;
}
export function withShowPreference(entries,item,status){
 if(!validShow(item)||status!==null&&!validStatus(status))return entries;
 const remaining=entries.filter(x=>!match(x.item,item));
 return status===null?remaining:[...remaining,{item,status}];
}
export function showVisible(entries,item,area){
 const state=showPreference(entries,item);
 if(area==='history')return true;
 if(area==='discovery')return state!=='hidden';
 return !state;
}
