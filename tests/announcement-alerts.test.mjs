import test from 'node:test';
import assert from 'node:assert/strict';
import {announcementTopic,announcementChannelId,announcementPreference,announcementEnabled,announcementPending,pendingAnnouncementPreference,confirmedAnnouncementPreference,reconcileAnnouncementPreference,shouldPresentNotification} from '../src/announcement-alerts.mjs';
const remote={request:{trigger:{type:'push'}}};
const local={request:{trigger:{type:'date'}}};
test('announcements require separate opt-in and never suppress local episode reminders',()=>{
 for(const value of [null,undefined,'',false,'off','pending-off']){
  assert.equal(announcementEnabled(announcementPreference(value)),false);
  assert.equal(shouldPresentNotification(remote,announcementPreference(value)),false);
  assert.equal(shouldPresentNotification(local,announcementPreference(value)),true);
 }
 for(const value of ['pending-on','on']){
  assert.equal(shouldPresentNotification(remote,value),true);
  assert.equal(shouldPresentNotification(local,value),true);
 }
});
test('persist pending choices before network and confirm only after success',()=>{
 assert.equal(pendingAnnouncementPreference(true),'pending-on');
 assert.equal(pendingAnnouncementPreference(false),'pending-off');
 assert.equal(announcementPending('pending-on'),true);
 assert.equal(announcementPending('pending-off'),true);
 assert.equal(announcementPending('off'),false);
 assert.equal(confirmedAnnouncementPreference(true),'on');
 assert.equal(confirmedAnnouncementPreference(false),'off');
});
test('new install never registers; opted-in topic resubscribes and pending opt-out unsubscribes',async()=>{
 const calls=[],methods={subscribe:async topic=>calls.push(['subscribe',topic]),unsubscribe:async topic=>calls.push(['unsubscribe',topic])};
 assert.equal(await reconcileAnnouncementPreference('off',methods),'off');assert.deepEqual(calls,[]);
 assert.equal(await reconcileAnnouncementPreference('pending-on',methods),'on');
 assert.equal(await reconcileAnnouncementPreference('on',methods),'on');
 assert.equal(await reconcileAnnouncementPreference('pending-off',methods),'off');
 assert.deepEqual(calls,[['subscribe',announcementTopic],['subscribe',announcementTopic],['unsubscribe',announcementTopic]]);
 assert.equal(announcementChannelId,'traky-announcements');
});
test('network errors cannot be treated as confirmed subscription or unsubscription',async()=>{
 const reject=async()=>{throw new Error('offline');};
 await assert.rejects(reconcileAnnouncementPreference('pending-on',{subscribe:reject}),/offline/);
 await assert.rejects(reconcileAnnouncementPreference('pending-off',{unsubscribe:reject}),/offline/);
});

test('Firebase is configured for the existing Android package only, and default push channel matches topic',async()=>{
 const {readFile}=await import('node:fs/promises');
 const config=JSON.parse(await readFile(new URL('../app.json',import.meta.url),'utf8')).expo;
 const {createRequire}=await import("node:module");
 const {existsSync}=await import("node:fs");
 const {configure}=createRequire(import.meta.url)("../app.config.js");
 assert.equal(config.android.package,'app.cueboard.preview');
 assert.equal(config.android.googleServicesFile,undefined);
 assert.equal(configure(config,true).android.googleServicesFile,'./google-services.json');
 assert.equal(configure(config,false).android.googleServicesFile,undefined);
 const path=new URL('../google-services.json',import.meta.url);
 if(existsSync(path)){
  const firebase=JSON.parse(await readFile(path,'utf8'));
  assert.ok(firebase.client.some(client=>client.client_info.android_client_info.package_name===config.android.package&&client.api_key.length));
 }
 assert.equal(config.ios.googleServicesFile,undefined);
 const plugin=config.plugins.find(p=>Array.isArray(p)&&p[0]==='expo-notifications');
 assert.equal(plugin[1].defaultChannel,announcementChannelId);
 assert.ok(config.plugins.indexOf(plugin)<config.plugins.indexOf('./plugins/with-local-notifications-only.js'));
 assert.ok(config.plugins.includes('./plugins/with-android-announcements.js'));
});
