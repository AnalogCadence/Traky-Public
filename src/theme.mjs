export const themeStorageKey='traky.appearance.v1';
export const mintAccent='#8FE8BB';
// A new install uses charcoal; retain an explicitly saved light preference.
export const themeMode=value=>value==='light'?'light':'dark';

export const palettes={
 light:{
  ink:'#171717',dim:'#626262',paper:'#f3f3f3',card:'#e9e9e9',accent:'#11764f',
  forest:'#242424',line:'#dedede',onAccent:'#ffffff',selection:'#222222',
  onSelection:'#ffffff',tabActive:'#11764f',tabInactive:'#626262',
  input:'#ffffff',subtle:'#eeeeee',tint:'#dceddf',track:'#d5d5d5',edge:'#bdbdbd',
  header:['#181818','#202020','#292929'],headerText:'#eeeeee',headerPlaceholder:'#c6c6c6',
  switchOff:'#777777',episodeCard:'#ededed',episodeEdge:'#d2d2d2',
 },
 dark:{
  ink:'#f3f3f3',dim:'#b3b3b3',paper:'#191919',card:'#252525',accent:mintAccent,
  forest:'#272727',line:'#393939',onAccent:'#191919',selection:'#343434',
  onSelection:'#f1f1f1',tabActive:mintAccent,tabInactive:'#b3b3b3',
  input:'#212121',subtle:'#202020',tint:'#263730',track:'#393939',edge:'#6b6b6b',
  header:['#151515','#1d1d1d','#242424'],headerText:'#eeeeee',headerPlaceholder:'#c6c6c6',
  switchOff:'#656565',episodeCard:'#242424',episodeEdge:'#434343',
 },
};
