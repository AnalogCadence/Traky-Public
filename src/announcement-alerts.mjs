// An Android-only opt-in topic; never send user-specific data to this topic.
export const announcementTopic='traky-announcements';
export const announcementChannelId='traky-announcements';
export const announcementPreferenceKey='traky.announcements.v1';
export const announcementPreference=value=>(
 ['on','off','pending-on','pending-off'].includes(value)?value:'off'
);
export const announcementEnabled=value=>value==='on'||value==='pending-on';
export const announcementPending=value=>value==='pending-on'||value==='pending-off';
export const pendingAnnouncementPreference=enabled=>enabled?'pending-on':'pending-off';
export const confirmedAnnouncementPreference=enabled=>enabled?'on':'off';
export const shouldPresentNotification=(notification,preference)=>(
 // Preserve local episode notifications regardless of the announcement setting.
 notification?.request?.trigger?.type!=='push'||announcementEnabled(preference)
);

export async function reconcileAnnouncementPreference(value,{subscribe,unsubscribe}){
 if(announcementEnabled(value)){
  await subscribe(announcementTopic);
  return 'on';
 }
 if(value==='pending-off'){
  await unsubscribe(announcementTopic);
  return 'off';
 }
 // A new install never registers for announcements automatically.
 return 'off';
}
