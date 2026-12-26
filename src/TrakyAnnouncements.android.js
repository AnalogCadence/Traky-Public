import {useEffect,useRef,useState} from 'react';
import {AppState,Linking} from 'react-native';
import Storage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
 announcementChannelId,announcementPreferenceKey,announcementPreference,
 announcementEnabled,announcementPending,pendingAnnouncementPreference,
 reconcileAnnouncementPreference
} from './announcement-alerts.mjs';

// One foreground handler is installed in TrakyEpisodeAlerts.android.js.
let currentPreference='off';
export const currentAnnouncementPreference=()=>currentPreference;
const setupChannel=()=>Notifications.setNotificationChannelAsync(announcementChannelId,{
 name:'Traky announcements',importance:Notifications.AndroidImportance.DEFAULT,sound:'default'
});
const topicMethods={
 subscribe:topic=>Notifications.subscribeToTopicAsync(topic),
 unsubscribe:topic=>Notifications.unsubscribeFromTopicAsync(topic),
};
export function useAnnouncements(notice){
 const [preference,setPreference]=useState('off'),[ready,setReady]=useState(false);
 const [blocked,setBlocked]=useState(false),[changing,setChanging]=useState(false);
 const [failed,setFailed]=useState(false);
 const active=useRef(false),revision=useRef(0),saving=useRef(false),running=useRef(null);
 const update=value=>{currentPreference=value;if(active.current)setPreference(value);};
 const checkPermission=async()=>{
  const permission=await Notifications.getPermissionsAsync();
  if(active.current)setBlocked(!permission.granted&&announcementEnabled(currentPreference));
 };
 const reconcile=async(value)=>{
  if(value==='off'||running.current?.value===value)return;
  const r=++revision.current;
  running.current={value,r};
  if(active.current)setFailed(false);
  try{
   if(announcementEnabled(value))await setupChannel();
   if(r!==revision.current)return;
   const confirmed=await reconcileAnnouncementPreference(value,topicMethods);
   if(r!==revision.current)return;
   // A stale request must not overwrite a newer opt-out on disk.
   await Storage.setItem(announcementPreferenceKey,confirmed);
   if(r===revision.current)update(confirmed);
  }catch{
   if(r===revision.current&&active.current){
    setFailed(true);
    notice('Could not update announcements. Check your connection and retry.');
   }
  }finally{if(running.current?.r===r)running.current=null;}
 };
 useEffect(()=>{
  active.current=true;
  let disposed=false;
  Storage.getItem(announcementPreferenceKey).then(value=>{
   if(disposed)return;
   update(announcementPreference(value));setReady(true);
   void checkPermission().catch(()=>{});
   if(currentPreference!=='off')void reconcile(currentPreference);
  }).catch(()=>{if(!disposed)notice('Could not load announcements preference.');});
  const app=AppState.addEventListener('change',state=>{
   if(state==='active'&&!disposed){
    void checkPermission().catch(()=>{});
    if(currentPreference!=='off'&&!saving.current)void reconcile(currentPreference);
   }
  });
  // Recover the topic after native token refresh without storing or sending the token.
  const token=Notifications.addPushTokenListener(()=>{
   if(!disposed&&currentPreference==='on'&&!saving.current)void reconcile(currentPreference);
  });
  return ()=>{disposed=true;active.current=false;app.remove();token.remove();};
 },[notice]);
 const change=async next=>{
  if(!ready||saving.current)return;
  saving.current=true;setChanging(true);
  try{
   if(next){
    await setupChannel();
    let permission=await Notifications.getPermissionsAsync();
    if(!permission.granted&&permission.canAskAgain)permission=await Notifications.requestPermissionsAsync();
    if(!permission.granted){setBlocked(true);return;}
   }
   const pending=pendingAnnouncementPreference(next);
   // Invalidate an earlier subscription before persisting a new choice.
   ++revision.current;running.current=null;
   await Storage.setItem(announcementPreferenceKey,pending);
   update(pending);setBlocked(false);
   // FCM can keep an operation queued while offline. Do not block the switch.
   void reconcile(pending);
  }catch{notice('Could not save announcements preference. Try again.');}
  finally{saving.current=false;if(active.current)setChanging(false);}
 };
 return {available:true,enabled:announcementEnabled(preference),ready:ready&&!changing,
  pending:announcementPending(preference),failed,blocked,change,
  retry:()=>{if(!saving.current)void reconcile(currentPreference);},
  openSettings:()=>Linking.openSettings().catch(()=>notice('Open device settings to manage notifications.'))};
}
