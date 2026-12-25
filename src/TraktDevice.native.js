import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import {createDeviceTrakt} from './trakt-device-core.mjs';

const key='traky.trakt.device.v1';
const options={keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
export const supportsDeviceTrakt=true;
const device=createDeviceTrakt({
 storage:{
  get:()=>SecureStore.getItemAsync(key,options),
  set:value=>SecureStore.setItemAsync(key,value,options),
  remove:()=>SecureStore.deleteItemAsync(key,options),
 },
 randomBytes:Crypto.getRandomBytesAsync,
 challenge:async verifier=>(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,verifier,{encoding:Crypto.CryptoEncoding.BASE64})).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),
 openAuth:(url,callback)=>WebBrowser.openAuthSessionAsync(url,callback,{preferEphemeralSession:false}),
});
export const restoreDeviceTrakt=device.restore;
export const connectDeviceTrakt=device.connect;
