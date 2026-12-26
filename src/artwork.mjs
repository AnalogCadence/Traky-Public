const recognized = new Set(['static.tvmaze.com','images.tvmaze.com']);
export function mediaUrl(value){
 if(typeof value!=='string'||!value.trim()||value.startsWith('//'))return '';
 try{
  const u=new URL(value.startsWith('https://')?value:'https://'+value);
  if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
  if(recognized.has(u.hostname))return u.href;
  if(/^(walter|walter-r2|images)\.trakt\.tv$/.test(u.hostname)&&u.pathname.startsWith('/images/'))return u.href;
  // Current Trakt API returns media.trakt.tv/movies/{id}/{size}/poster.webp etc.
  if(u.hostname==='media.trakt.tv'&&/^\/(movies|shows|seasons|episodes|people)\/\d+\/(thumb|medium|full|large|small|original)\/[a-z][a-z0-9_-]*\.(webp|png|jpe?g)$/i.test(u.pathname))return u.href;
 }catch{}
 return '';
}
export const traktImageUrl=url=>new URL(url).hostname.endsWith('.trakt.tv');
export function artworkUrl(images,keys=['poster']){
 for(const key of keys){
  const data=images?.[key];
  const candidates=Array.isArray(data)?data:[data?.full,data?.medium,data?.thumb,data?.url,data];
  for(const item of candidates){const url=mediaUrl(typeof item==='string'?item:item?.url);if(url)return url;}
 }
 return '';
}
const MIME=/^image\/(webp|avif|jpeg|png|gif)(?:;|$)/i;
const VOLUME=100,MAX_BYTES=6*1024*1024;
const inFlight=new Map(), buffers=new Map();
export async function cachedArtwork(raw,{fetcher=fetch,caches=globalThis.caches}={}){
 const url=mediaUrl(raw);
 if(!url||!traktImageUrl(url))return null;
 if(buffers.has(url))return buffers.get(url);
 if(inFlight.has(url))return inFlight.get(url);
 const pending=(async()=>{
  let cache;
  try {cache=await caches?.open('traky-artwork-v1');}catch{}
  let result;
  try{result=await cache?.match(url);}catch{}
  if(!result){
   const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),8000);
   try {
    result=await fetcher(url,{credentials:'omit',mode:'cors',referrerPolicy:'no-referrer',signal:ac.signal});
    if(!result.ok||!MIME.test(result.headers.get('Content-Type')||''))return null;
    const length=Number(result.headers.get('Content-Length'));
    if(length>MAX_BYTES)return null;
   }finally{clearTimeout(timer);}
  }
  if(!result.ok||!MIME.test(result.headers.get('Content-Type')||''))return null;
  const copy=result.clone();
  const image=await result.blob();
  if(!image.size||image.size>MAX_BYTES)return null;
  if(cache)await cache.put(url,copy).then(async()=>{
   const keys=await cache.keys();
   if(keys.length>VOLUME)await Promise.all(keys.slice(0,keys.length-VOLUME).map(k=>cache.delete(k)));
  }).catch(()=>{});
  if(buffers.size>=30)buffers.delete(buffers.keys().next().value);
  buffers.set(url,image);
  return image;
 })().catch(()=>null).finally(()=>inFlight.delete(url));
 inFlight.set(url,pending);
 return pending;
}
