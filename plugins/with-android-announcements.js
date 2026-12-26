const {AndroidConfig,withAndroidManifest}=require('expo/config-plugins');
// Disable automatic FCM registration and Analytics collection. An explicit
// topic subscription from Settings initiates FCM; no analytics SDK is added.
module.exports=config=>withAndroidManifest(config,mod=>{
 const application=AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
 for(const [key,value] of Object.entries({
  'firebase_messaging_auto_init_enabled':'false',
  'firebase_analytics_collection_enabled':'false',
  'firebase_analytics_collection_deactivated':'true',
  'com.google.firebase.messaging.default_notification_channel_id':'traky-announcements',
 })){
  AndroidConfig.Manifest.addMetaDataItemToMainApplication(application,key,value,'value');
 }
 return mod;
});
