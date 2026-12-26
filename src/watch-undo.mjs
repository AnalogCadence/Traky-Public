// Trakt's history removal accepts individual watch-event IDs, not episode IDs.
// Only offer undo when one unique event has the exact episode and timestamp.
export function exactWatchEventId(rows,episodeId,timestamp,kind='episode'){
 if(!Array.isArray(rows)||!Number.isSafeInteger(episodeId)||episodeId<=0||!Number.isFinite(Date.parse(timestamp)))return null;
 const events=rows.filter(r=>r?.[kind]?.ids?.trakt===episodeId&&Date.parse(r.watched_at)===Date.parse(timestamp)&&Number.isSafeInteger(r.id)&&r.id>0);
 return events.length===1?events[0].id:null;
}
