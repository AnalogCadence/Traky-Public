const {existsSync}=require('node:fs');
const {join}=require('node:path');
// No Firebase client configuration is committed to the public source.
// Native Android CI materializes it from a protected Actions secret.
function configure(config,present){
 const android={...config.android};
 if(present)android.googleServicesFile='./google-services.json';
 else delete android.googleServicesFile;
 return {...config,android};
}
module.exports=({config})=>configure(config,existsSync(join(__dirname,'google-services.json')));
module.exports.configure=configure;
