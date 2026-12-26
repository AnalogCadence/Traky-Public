const {withEntitlementsPlist}=require('expo/config-plugins');

// Expo auto-enables APNs when expo-notifications is installed. Traky only
// uses local notifications on Apple devices; Android announcements are enabled
// separately. Keep unsigned builds compatible with re-signing.
module.exports=config=>withEntitlementsPlist(config,mod=>{
 delete mod.modResults['aps-environment'];
 return mod;
});
