import {useEffect,useRef,useState} from 'react';
import {AppState,Linking} from 'react-native';
import Storage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {planEpisodeAlerts} from './episode-alerts.mjs';
import {currentAnnouncementPreference} from './TrakyAnnouncements';
import {shouldPresentNotification} from './announcement-alerts.mjs';

const key = 'traky.episodeAlerts';
let queue = Promise.resolve();
const serialize = work => {
 const next = queue.then(work);
 queue = next.catch(() => {});
 return next;
};
const allowed = permission => permission.granted;
const channelId='episode-alerts';
const setupChannel=()=>Notifications.setNotificationChannelAsync(channelId,{name:'New episode alerts',importance:Notifications.AndroidImportance.DEFAULT,sound:'default'});

Notifications.setNotificationHandler({
 handleNotification: async notification => {
  const show=shouldPresentNotification(notification,currentAnnouncementPreference());
  return {shouldShowBanner:show,shouldShowList:show,shouldPlaySound:show,shouldSetBadge:false};
 },
});

async function applySchedule(rows, stale = () => false) {
 if(rows.length)await setupChannel();
 const pending = await Notifications.getAllScheduledNotificationsAsync();
 const {cancel,schedule} = planEpisodeAlerts(rows,pending);
 for (const id of cancel) {
  if (stale()) return;
  await Notifications.cancelScheduledNotificationAsync(id);
 }
 for (const alert of schedule) {
  if (stale()) return;
  if (alert.at <= Date.now()) continue;
  await Notifications.scheduleNotificationAsync({
   identifier: alert.id,
   content: {title:alert.title,body:alert.body,sound:'default',data:{airAt:alert.at}},
   trigger: {type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(alert.at),channelId},
  });
 }
}
export const clearEpisodeAlerts = () => serialize(() => applySchedule([]));

export function useEpisodeAlerts(rows, connected, notice) {
 const [enabled,setEnabled] = useState(false), [ready,setReady] = useState(false);
 const [busy,setBusy] = useState(false), [blocked,setBlocked] = useState(false), [revision,refresh] = useState(0);
 const changing = useRef(false);
 useEffect(() => {
  let active = true;
  Storage.getItem(key).then(value => {
   if (!active) return;
   setEnabled(value === 'on');setReady(true);
  }).catch(() => { if (active) notice('Could not load the episode alerts preference.'); });
  const sub = AppState.addEventListener('change',state => { if (state === 'active') refresh(n => n+1); });
  return () => { active = false; sub.remove(); };
 },[notice]);
 useEffect(() => {
  if (!ready) return;
  let stale = false;
  serialize(async () => {
   if (stale) return;
   if (!enabled) { setBlocked(false); await applySchedule([],() => stale); return; }
   const permission = await Notifications.getPermissionsAsync();
   if (stale) return;
   setBlocked(!allowed(permission));
   if (!allowed(permission)) { await applySchedule([],() => stale); return; }
   // A missing snapshot is not an empty calendar. Keep reminders across outages.
   if (connected && rows) await applySchedule(rows,() => stale);
  }).catch(() => { if (!stale) notice('Could not update episode alerts. Try opening Traky again.'); });
  return () => { stale = true; };
 },[enabled,ready,rows,connected,revision,notice]);
 const change = async next => {
  if (!ready || changing.current) return;
  changing.current = true; setBusy(true);
  try {
   if (next) {
    await setupChannel();
    let permission = await Notifications.getPermissionsAsync();
    if (!allowed(permission) && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
    if (!allowed(permission)) { setBlocked(true); return; }
   }
   await Storage.setItem(key,next?'on':'off');
   setEnabled(next);setBlocked(false);
   if (!next) await clearEpisodeAlerts();
  } catch { notice('Could not save episode alerts. Try again.'); }
  finally { changing.current = false;setBusy(false); }
 };
 return {enabled,ready:ready&&!busy,blocked,change,openSettings:() => Linking.openSettings().catch(() => notice('Open Settings on your device to allow notifications.'))};
}
