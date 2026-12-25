export const profileDisplayKey='traky.profile-display.v1';

export function readProfileDetails(profile){
 const bio=[profile?.about,profile?.bio].find(value=>typeof value==='string'&&value.trim())?.trim()||'';
 const image=profile?.images?.avatar?.full;
 let avatar='';
 if(typeof image==='string'){
  try {
   const url=new URL(image);
   if(url.protocol==='https:'&&!url.username&&!url.password)avatar=url.href;
  }catch{}
 }
 const name=typeof profile?.name==='string'?profile.name.trim():'';
 return {name,bio,avatar};
}
