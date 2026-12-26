import {artworkUrl} from "./artwork.mjs";
import {makeTraktSession} from './trakt-session.mjs';
export const redirectUri='https://cueboard-preview.betterjade8.chatgpt.site/';
const AUTH='https://auth.trakt.tv', API='https://api.trakt.tv', MAX_AGE=10*60*1000;
const PENDING='traky.trakt.pkce.v1', SESSION='traky.trakt.session.v1';
export function enabled(win,clientId) {
 return !!(clientId && win?.location?.origin===new URL(redirectUri).origin && win.crypto?.subtle && win.crypto?.getRandomValues);
}
const b64=(bytes,win)=>win.btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export async function authorize(win,clientId) {
 if(!enabled(win,clientId))throw new Error('Open the private Traky web preview to sign in.');
 const verifier=b64(win.crypto.getRandomValues(new Uint8Array(48)),win),state=b64(win.crypto.getRandomValues(new Uint8Array(24)),win);
 const challenge=b64(new Uint8Array(await win.crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))),win);
 win.sessionStorage.setItem(PENDING,JSON.stringify({verifier,state,ts:Date.now()}));
 const params=new URLSearchParams({response_type:'code',client_id:clientId,redirect_uri:redirectUri,code_challenge:challenge,code_challenge_method:'S256',state});
 win.location.assign(AUTH+'/oauth/authorize?'+params);
}
const parse=raw=>{try{return JSON.parse(raw)}catch{return null}};
async function apiFetch(fetcher,url,options={}) {
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),12000);
 try {
  const r=await fetcher(url,{...options,signal:controller.signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  if(!r.ok){const e=new Error(`Trakt returned HTTP ${r.status}.`);e.status=r.status;throw e;}
  return r.status===204?null:await r.json();
 } finally{clearTimeout(timer);}
}
export async function openSession(win,clientId,fetcher=fetch) {
 if(!enabled(win,clientId))return;
 const url=new URL(win.location.href),p=url.searchParams;
 if(p.has('code')||p.has('error')){
  const pending=parse(win.sessionStorage.getItem(PENDING));win.sessionStorage.removeItem(PENDING);
  const code=p.get('code'),state=p.get('state'),denied=p.has('error');
  for(const k of ['code','state','error','error_description','error_uri','iss'])p.delete(k);
  win.history.replaceState(null,'',url.pathname+url.search+url.hash);
  if(denied)throw new Error('Sign-in was not approved.');
  if(!code||!pending?.verifier||!pending.state||state!==pending.state||Date.now()-pending.ts>MAX_AGE||Date.now()<pending.ts)throw new Error('Sign-in expired or did not match. Start again from Profile.');
  const x=await apiFetch(fetcher,AUTH+'/oauth/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,code_verifier:pending.verifier,client_id:clientId,redirect_uri:redirectUri,grant_type:'authorization_code'})});
  if(!x?.access_token)throw new Error('Trakt did not return a session.');
  win.sessionStorage.setItem(SESSION,JSON.stringify({access:x.access_token,until:Date.now()+(Number(x.expires_in)||1800)*1000}));
 }
 const s=parse(win.sessionStorage.getItem(SESSION));
 if(!s?.access||s.until<=Date.now()){win.sessionStorage.removeItem(SESSION);return;}
 const request=(path,{method='GET',body}={})=>apiFetch(fetcher,API+path,{method,headers:{'trakt-api-version':'2','trakt-api-key':clientId,Authorization:'Bearer '+s.access,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 return {
  ...makeTraktSession(request), profile:()=>request('/users/me'),
  disconnect:()=>{win.sessionStorage.removeItem(SESSION);win.sessionStorage.removeItem(PENDING);},
 };
}
const media=(row,kind)=> {
 const m=row[kind];if(!m?.ids?.trakt)return null;
 return {key:`trakt:${kind}:${m.ids.trakt}`,kind,ids:m.ids,title:m.title,year:m.year,runtime:m.runtime,released:m.released,summary:m.overview,poster:artworkUrl(m.images),colors:['#5f8272','#32434e'],url:`https://trakt.tv/${kind==='movie'?'movies':'shows'}/${m.ids.slug||m.ids.trakt}`};
};
export function fromTrakt({watchlist=[],history=[],ratings=[]}) {
 const saved={},log=[],scores={},rated={};
 for(const row of watchlist){const item=media(row,row.type);if(item&&(item.kind==='show'||item.kind==='movie'))saved[item.key]={item,addedAt:row.listed_at||''};}
 for(const row of history){const item=media(row,row.type==='episode'?'show':row.type),day=row.watched_at?.slice(0,10);
  if(!item||!day||row.id==null)continue;
  const e=row.episode;
  log.push({id:'trakt-log:'+row.id,item,day,watchedAt:row.watched_at,episode:e?{ids:e.ids,season:e.season,number:e.number,name:e.title,image:artworkUrl(e.images,['screenshot','thumb','fanart'])}:null});}
 for(const row of ratings){const item=media(row,['episode','season'].includes(row.type)?'show':row.type);if(!item)continue;
  const suffix=row.type==='episode'&&row.episode?`/${row.episode.season}/${row.episode.number}`:row.type==='season'&&row.season?`/season/${row.season.number}`:'';
  scores[item.key+suffix]=row.rating;rated[item.key]=item;}
 return {saved,log,ratings:scores,rated:Object.values(rated)};
}
