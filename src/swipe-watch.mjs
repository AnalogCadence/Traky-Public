// Capture only intentional horizontal gestures; vertical scrolling stays with the list.
export const swipeActionWidth=108;
export const shouldStartWatchSwipe=(dx,dy)=>Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.6;
export const watchSwipeOffset=(start,dx)=>Math.max(-swipeActionWidth,Math.min(0,start+dx));
export const settleWatchSwipe=(offset,velocity=0)=>offset<-swipeActionWidth/2||velocity<-.5? -swipeActionWidth:0;

// Trakt's history removal accepts individual watch-event IDs, not episode IDs.
// Only offer undo when one unique event has the exact episode and timestamp.
export function exactWatchEventId(rows,episodeId,timestamp){
 if(!Array.isArray(rows)||!Number.isSafeInteger(episodeId)||episodeId<=0||!Number.isFinite(Date.parse(timestamp)))return null;
 const events=rows.filter(r=>r?.episode?.ids?.trakt===episodeId&&Date.parse(r.watched_at)===Date.parse(timestamp)&&Number.isSafeInteger(r.id)&&r.id>0);
 return events.length===1?events[0].id:null;
}
