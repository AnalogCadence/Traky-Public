import {makeTraktSession} from './trakt-session.mjs';

// Personal/development build. Production must use an owned HTTPS app link.
export const deviceRedirect='app.cueboard.preview://trakt/callback';
export const androidDeviceRedirect='https://traky-tv.vercel.app/trakt/android-callback';
const auth='https://auth.trakt.tv',api='https://api.trakt.tv';
const tenMinutes=10*60*1000;
const encode=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const parse=raw=>{try{return JSON.parse(raw)}catch{return null}};
const signedOut=()=>Object.assign(new Error('Trakt sign-in expired. Connect again.'),{status:401});

export function readDeviceCallback(url,state,callbackUri=deviceRedirect){
 // React Native's URL hostname parser only recognizes HTTP(S).
 const prefix=callbackUri+'?';
 if(typeof url!=='string'||!url.startsWith(prefix)||url.length>8192||url.includes('#'))
  throw new Error('Trakt sign-in did not match. Start again in Settings.');
 let params;
 try{params=new URLSearchParams(url.slice(prefix.length));}catch{throw new Error('Trakt returned an invalid sign-in response.');}
 if(params.getAll('state').length!==1||params.get('state')!==state)
  throw new Error('Trakt sign-in did not match. Start again in Settings.');
 if(params.has('error'))throw new Error('Trakt sign-in was not approved.');
 const values=params.getAll('code');
 if(values.length!==1||!values[0]||values[0].length>2048)throw new Error('Trakt did not return a sign-in code.');
 return values[0];
}
export function createDeviceTrakt({storage,randomBytes,challenge,openAuth,callbackUri=deviceRedirect,fetcher=fetch,now=Date.now}){
 let authorizing=false;
 const json=async(url,options)=>{
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
  try{
   const r=await fetcher(url,{...options,signal:ctrl.signal,credentials:'omit',redirect:'error'});
   if(!r.ok){
    let invalidGrant=false;
    if(url===auth+'/oauth/token'&&r.status===400){
     try{invalidGrant=(await r.json())?.error==='invalid_grant';}catch{}
    }
    if(invalidGrant)throw signedOut();
    throw Object.assign(new Error(`Trakt returned HTTP ${r.status}.`),{status:r.status});
   }
   return r.status===204?null:await r.json();
  }finally{clearTimeout(timer)}
 };
 const post=(path,body)=>json(auth+path,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body)});
 const tokens=(r,clientId)=>{
  const duration=Number(r?.expires_in);
  if(typeof r?.access_token!=='string'||!r.access_token||!Number.isFinite(duration)||duration<=0)
   throw new Error('Trakt did not return a valid session.');
  return {clientId,access:r.access_token,refresh:typeof r.refresh_token==='string'?r.refresh_token:null,until:now()+duration*1000,...(callbackUri===deviceRedirect?{}:{redirect:callbackUri})};
 };
 function sessionFor(initial){
  let current=initial,active=true,renewal=null,snapshot=Promise.resolve();
  const save=()=>{const entry=JSON.stringify(current);snapshot=snapshot.catch(()=>{}).then(()=>active?storage.set(entry):undefined);return snapshot;};
  const renew=()=>{
   if(!active||!current.refresh)throw signedOut();
   if(!renewal){
    renewal=post('/oauth/token',{grant_type:'refresh_token',refresh_token:current.refresh,client_id:current.clientId,redirect_uri:callbackUri})
     .then(async r=>{
      if(!active)throw signedOut();
      const refreshed=tokens(r,current.clientId);
      if(!refreshed.refresh)throw signedOut();
      current=refreshed;
      await save();
     }).finally(()=>{renewal=null;});
   }
   return renewal;
  };
  const request=async(path,{method='GET',body}={})=>{
   if(!active)throw signedOut();
   if(renewal)await renewal;
   if(current.until<=now()+60000&&current.refresh)await renew();
   if(!active||current.until<=now())throw signedOut();
   const used=current.access;
   const send=()=>json(api+path,{method,headers:{'trakt-api-version':'2','trakt-api-key':current.clientId,Authorization:'Bearer '+current.access,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
   try{return await send();}catch(e){
    // Only retry an explicit unauthorized response; never replay a timed-out write.
    if(e.status!==401||!active||!current.refresh)throw e;
    if(used===current.access)await renew();
    if(!active)throw signedOut();
    return send();
   }
  };
  return {...makeTraktSession(request),profile:()=>request('/users/me'),
   disconnect:({revoke=false}={})=>{
    active=false;
    const {access,clientId}=current;
    const remove=snapshot.catch(()=>{}).then(()=>storage.remove());
    if(revoke)void post('/oauth/revoke',{token:access,client_id:clientId}).catch(()=>{});
    return remove;
   },
  };
 }
 return {
  async restore(clientId){
   const data=parse(await storage.get());
   if(!data)return;
   if(data.clientId!==clientId||(data.redirect??deviceRedirect)!==callbackUri||typeof data.access!=='string'||!data.access||!Number.isFinite(data.until)||(!data.refresh&&data.until<=now())){
    await storage.remove();return;
   }
   return sessionFor(data);
  },
  async connect(clientId){
   if(!clientId||authorizing)return;
   authorizing=true;
   try{
    const verifier=encode(await randomBytes(32)),state=encode(await randomBytes(32)),started=now();
    const hash=await challenge(verifier);
    const params=new URLSearchParams({response_type:'code',client_id:clientId,redirect_uri:callbackUri,code_challenge:hash,code_challenge_method:'S256',state});
    const result=await openAuth(auth+'/oauth/authorize?'+params,callbackUri);
    if(result?.type!=='success')return;
    if(now()-started>tenMinutes||now()<started)throw new Error('Trakt sign-in expired. Start again in Settings.');
    const code=readDeviceCallback(result.url,state,callbackUri);
    const token=await post('/oauth/token',{grant_type:'authorization_code',client_id:clientId,redirect_uri:callbackUri,code,code_verifier:verifier});
    const entry=tokens(token,clientId);
    await storage.set(JSON.stringify(entry));
    return sessionFor(entry);
   }finally{authorizing=false}
  },
 };
}
