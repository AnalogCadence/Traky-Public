export function detailMenuGroups({episode,notReleased,saved,rating,preference,hasSeason,castVisible,hasSource,movie=false}={}){
 const action=(id,label,icon)=>({id,label,icon});
 const groups=[
  episode?(notReleased?[]:[
   action('log','Log watch','checkmark'),action('checkIn','Check in','play'),
  ]):[
   action('watchlist',saved?'Remove from Watchlist':'Add to Watchlist',saved?'bookmark.fill':'bookmark'),
   action('list','Add to list','list.bullet'),
  ],
  [
   action('rating',rating?`Rate again · ${rating}/10`:'Rate','star'),
   action('review','Private review','square.and.pencil'),
   action('share','Share','square.and.arrow.up'),
   ...(!episode&&hasSeason?[action('seasonRating','Rate this season','star.circle')]:[]),
  ],
  episode?[]:[
   action('where','Where to watch','tv'),
   action('trakt','Find on Trakt','arrow.up.right.square'),
   action('cast',castVisible?'Hide cast':'Show cast','person.2'),
   ...(hasSource?[action('source','View source','link')]:[]),
  ],
  episode||movie?[]:[
   action('drop',preference==='dropped'?'Resume show':'Drop show',preference==='dropped'?'arrow.uturn.backward':'pause.circle'),
   action('hide',preference==='hidden'?'Unhide show':'Hide show',preference==='hidden'?'eye':'eye.slash'),
  ],
 ];
 return groups.filter(group=>group.length);
}
