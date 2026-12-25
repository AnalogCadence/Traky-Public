export const episodeAlertPrefix = 'traky.episode.';
export const episodeAlertLimit = 48;

export function planEpisodeAlerts(rows, pending, now = Date.now()) {
 const desired = new Map();
 for (const row of [...rows].sort((a,b) => a.at-b.at)) {
  const {key, at, item, episode} = row;
  if (!key || !item?.title || !episode || episode.season < 1 || !Number.isFinite(at) || at <= now) continue;
  const id = episodeAlertPrefix + key;
  if (desired.has(id)) continue;
  const title = item.title;
  const code = 'S'+String(episode.season).padStart(2,'0')+' E'+String(episode.number).padStart(2,'0');
  const body = code + ' · ' + episode.name + ' is scheduled to air now.';
  desired.set(id, {id, at, title, body});
  if (desired.size >= episodeAlertLimit) break;
 }
 const keep = new Set(), cancel = [];
 for (const notification of pending) {
  if (!notification.identifier.startsWith(episodeAlertPrefix)) continue;
  const alert = desired.get(notification.identifier);
  if (alert && alert.at === notification.content.data?.airAt && alert.title === notification.content.title && alert.body === notification.content.body) {
   keep.add(alert.id);
  } else cancel.push(notification.identifier);
 }
 return {cancel, schedule:[...desired.values()].filter(alert => !keep.has(alert.id))};
}
