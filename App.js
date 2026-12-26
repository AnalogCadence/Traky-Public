import appConfig from './app.json';
import React,{createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,Alert,Animated,AppState,Appearance,Easing,Image,Keyboard,Linking,Modal,Platform,Pressable,RefreshControl,SafeAreaView,ScrollView,Share,StatusBar,StyleSheet,Switch,Text,TextInput as RNTextInput,View,useWindowDimensions} from 'react-native';
import {SafeAreaProvider,SafeAreaView as PlatformInsets,initialWindowMetrics} from 'react-native-safe-area-context';
import Storage from '@react-native-async-storage/async-storage';
import {LinearGradient} from 'expo-linear-gradient';
import {Image as CachedPosterImage} from 'expo-image';
import TabShell from './src/TabShell';
import {exactWatchEventId} from './src/watch-undo.mjs';
import {startupContentReady,queuePresentation} from './src/startup.mjs';
import {clearEpisodeAlerts,useEpisodeAlerts} from './src/TrakyEpisodeAlerts';
import {useAnnouncements} from './src/TrakyAnnouncements';
import DetailMenu from './src/DetailMenu';
import {menuLabel} from './src/menu-style.mjs';
import {detailMenuGroups} from './src/detail-menu.mjs';
import {explorePosterColumns,minimalIosChrome,mobileTabScreens,nativeIosTabs,tabLabel} from './src/tab-layout.mjs';
import {makeState,newId,reduce,sanitizeState,today,validDay,epKey,progress} from './src/model.mjs';
import {featured,enrich,matchLocal,searchRemote,merge,fetchEpisodes,fetchCast,fetchMovieDetails,trending,trakt,trId,folded,tvmazeArtwork,traktArtwork} from './src/catalog.mjs';
import {authorize,enabled,openSession,fromTrakt,redirectUri} from './src/trakt-web.mjs';
import {supportsDeviceTrakt,restoreDeviceTrakt,connectDeviceTrakt} from './src/TraktDevice';
import {sameTitle,watchCount,watchTimestamp,parseWatched,constructSyncState,resolveTitle,resolveEpisode,assertWrite} from './src/trakt-sync.mjs';
import {addHistoryPage,combineWatches,recentMediaWatches,tvWatchTotal,tvWatchMinutes,localTvWatchMinutes,formatWatchTime} from './src/history.mjs';
import {showPreference,showVisible} from './src/show-preferences.mjs';
import {followedForUpNext,traktNextEpisode,upNextRows,traktQueue,traktUpNextRows,loadDirectUpNext} from './src/up-next.mjs';
import {mediaUrl,traktImageUrl,cachedArtwork} from './src/artwork.mjs';
import {loadCalendar,calendarWatchProgress,displayRelease,episodeAirLabel,groupCalendarEpisodes,personalDays,globalDays} from './src/calendar.mjs';
import {tabletLayout} from './src/tablet-layout.mjs';
import {profileDisplayKey,profileDisplayEnabled,readProfileDetails} from './src/trakt-profile.mjs';
import {statsWindow,summarizeViewing,viewingSeries,accountViewing,statsLog,rankedTraktShows,historyRowId,watchedShowRowId,collectViewingPages} from './src/viewing-stats.mjs';
import {isMovie,isTrackable,movieCaption,movieCalendarPath,readMovieCalendar,movieWatchlist,movieTotals} from './src/movies.mjs';
import {segmentGeometry,segmentIndex,segmentGap,segmentInset,segmentBorder} from './src/media-transition.mjs';
import {mintAccent,palettes,themeMode,themeStorageKey,themeChoices,systemColorScheme} from './src/theme.mjs';
const Theme=createContext(null);
const useTheme=()=>useContext(Theme);
const STORAGE='cueboard.v1';
const iosButtons=mobileTabScreens(Platform.OS);
const compactHome=minimalIosChrome(Platform.OS);
const accountLink=redirectUri+'?view=settings';
function opensAccountSettings(){
 if(Platform.OS!=='web')return false;
 const p=new URLSearchParams(globalThis.window?.location?.search||'');
 return ['profile','settings'].includes(p.get('view'))||p.has('code')||p.has('error');
}
function initialTab(){return opensAccountSettings()?'Profile':'Home';}
function initialSheet(){return opensAccountSettings()?{mode:'settings'}:null;}
const tabs=[['Home','⌂'],['Watchlist','play'],['Explore','◈'],['Profile','☺']];
const isSeries=m=>m?.kind==='show';
const code=e=>`S${String(e.season).padStart(2,'0')} E${String(e.number).padStart(2,'0')}`;
const neutralPosterColors=['#393939','#252525'];
const searchLink=m=>m.url?.startsWith('https://')?m.url:`https://trakt.tv/search?query=${encodeURIComponent(m.title)}`;
async function share(m,more=''){const message=`${m.title}${m.year?' ('+m.year+')':''}${more?' · '+more:''}\n${searchLink(m)}`;
  try {if(Platform.OS==='web'&&globalThis.navigator?.clipboard){await globalThis.navigator.clipboard.writeText(message);return true;}await Share.share({message});return true;}catch{return false;}}
const Txt=({children,style,...rest})=>{const {s}=useTheme();return <Text style={[s.text,style]} {...rest}>{children}</Text>;};
const Meta=({children,style,...rest})=>{const {s}=useTheme();return <Txt style={[s.meta,style]} {...rest}>{children}</Txt>;};
const Head=({children})=>{const {s}=useTheme();return <Txt accessibilityRole="header" style={s.heading}>{children}</Txt>;};
const SectionHeading=({children})=>{const {s}=useTheme();return <Txt accessibilityRole="header" style={s.calendarSectionTitle}>{menuLabel(children)}</Txt>;};
const settingsIcons={
 profile:require('./assets/settings-icons/profile.png'),
 hidden:require('./assets/settings-icons/hidden.png'),
 bell:require('./assets/settings-icons/bell.png'),
 tv:require('./assets/settings-icons/tv.png'),
 layers:require('./assets/settings-icons/layers.png'),
 info:require('./assets/settings-icons/info.png'),
 code:require('./assets/settings-icons/code.png'),
};
function SettingsSection({title,children}){
 const {s}=useTheme();
 return <View style={s.settingsSection}><Txt accessibilityRole="header" style={s.settingsSectionTitle}>{title}</Txt>{children}</View>;
}
function SettingsIcon({name}){const {s}=useTheme();return <Image source={settingsIcons[name]} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.settingsIcon}/>;}
function SettingsRow({icon,label,description,value,onPress,trailing,divider=false,accessibilityLabel}){
 const {s}=useTheme();
 const style=[s.settingsRow,divider&&s.settingsDivider];
 const content=<><SettingsIcon name={icon}/><View style={s.settingsRowText}><Txt style={s.settingsLabel}>{label}</Txt>{!!description&&<Meta style={s.settingsDescription}>{description}</Meta>}</View>{value!=null?<Meta style={s.settingsValue}>{value}</Meta>:trailing??(onPress?<Txt accessible={false} style={s.settingsChevron}>›</Txt>:null)}</>;
 return onPress?<Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel??label} onPress={onPress} style={({pressed})=>[...style,pressed&&s.pressed]}>{content}</Pressable>:<View style={style}>{content}</View>;
}
function TextInput(props){const {p,mode}=useTheme();return <RNTextInput keyboardAppearance={systemColorScheme(mode)} placeholderTextColor={p.dim} {...props}/>;}
function Btn({text,onPress,primary=false,style,textStyle,label,disabled=false,menuCase=true}){
 const {s,p}=useTheme();
 return <Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel={label??text} accessibilityState={{disabled}} onPress={onPress} style={({pressed})=>[s.btn,iosButtons&&s.iosButton,primary&&(iosButtons?s.iosButtonEmphasis:s.primary),style,pressed&&s.pressed,disabled&&{opacity:.48}]}>
  <Txt style={[s.btnText,iosButtons&&s.iosButtonText,primary&&{color:iosButtons?p.accent:p.onAccent},textStyle]}>{menuCase?menuLabel(text):text}</Txt></Pressable>;
}
function Chip({label,selected,onPress,outlined=false}){
 const {s,p}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityState={{selected}} accessibilityLabel={label} onPress={onPress} style={[s.chip,iosButtons&&s.iosChip,outlined&&s.outlinedTile,selected&&s.chipSel,outlined&&selected&&s.exploreChipSelected]}><Txt style={[s.chipText,selected&&{color:p.accent}]}>{menuLabel(label)}</Txt></Pressable>;
}
function Choices({values,active,set,outlined=false}){const {s}=useTheme();return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.chips}>{values.map(label=><Chip key={label} label={label} selected={label===active} outlined={outlined} onPress={()=>set(label)}/>)}</ScrollView>;}
function useReducedMotion(){
 const [reduced,setReduced]=useState(true);
 useEffect(()=>{
  if(Platform.OS==='web'){
   const media=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
   if(!media)return;
   const sync=()=>setReduced(media.matches);
   sync();media.addEventListener?.('change',sync);return()=>media.removeEventListener?.('change',sync);
  }
  let active=true;
  const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);
  AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active)setReduced(value);}).catch(()=>{});
  return()=>{active=false;sub.remove();};
 },[]);
 return reduced;
}
function MediaSegment({values=['TV SHOWS','MOVIES'],selected,onSelect}){
 const {s,p}=useTheme(),[width,setWidth]=useState(0),reduceMotion=useReducedMotion();
 const index=segmentIndex(values,selected),geometry=segmentGeometry(width,values.length);
 const slide=useRef(new Animated.Value(index)).current,previous=useRef(index);
 useEffect(()=>{
  const changed=previous.current!==index;previous.current=index;
  if(reduceMotion||!changed||!geometry.width){slide.setValue(index);return;}
  const animation=Animated.spring(slide,{toValue:index,stiffness:320,damping:30,mass:.75,useNativeDriver:Platform.OS!=='web'});
  animation.start();return()=>animation.stop();
 },[index,reduceMotion,geometry.width,slide]);
 return <View style={s.mediaSegment} accessibilityRole="tablist" onLayout={e=>setWidth(e.nativeEvent.layout.width)}>
  {geometry.width>0&&<Animated.View pointerEvents="none" accessible={false} style={[s.mediaSegmentHighlight,{width:geometry.width,backgroundColor:p.selection,transform:[{translateX:Animated.multiply(slide,geometry.step)}]}]}/>}
  {values.map(value=><Pressable key={value} accessibilityRole="tab" accessibilityState={{selected:selected===value}} accessibilityLabel={value} onPress={()=>onSelect(value)} style={[s.mediaSegmentItem,!geometry.width&&selected===value&&{backgroundColor:p.selection}]}><Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.8} style={[s.mediaSegmentText,selected===value&&{color:p.accent}]}>{value}</Txt></Pressable>)}
 </View>;
}
function MediaTransition({selected,children}){
 const {s}=useTheme(),reduceMotion=useReducedMotion(),progress=useRef(new Animated.Value(1)).current,previous=useRef(selected);
 useEffect(()=>{
  const changed=previous.current!==selected;previous.current=selected;
  if(reduceMotion||!changed){progress.setValue(1);return;}
  progress.setValue(0);
  const animation=Animated.timing(progress,{toValue:1,duration:200,easing:Easing.out(Easing.cubic),useNativeDriver:Platform.OS!=='web'});
  animation.start();return()=>animation.stop();
 },[selected,reduceMotion,progress]);
 return <Animated.View style={[s.mediaTransition,{opacity:progress.interpolate({inputRange:[0,1],outputRange:[.72,1]}),transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[5,0]})}]}]}>{children}</Animated.View>;
}
function Poster({media,style,art,banner=false,episode}){
 const {s}=useTheme();
 const [source,setSource]=useState(null),[failed,setFailed]=useState(false);
 const [fallback,setFallback]=useState(false);
 const initial=mediaUrl(art||(!episode&&media.poster));
 useEffect(()=>{setFallback(false);},[media.key,episode?.season,episode?.number,initial]);
 useEffect(()=>{
  let active=true,objectUrl=null;
  setSource(null);setFailed(false);
  const resolve=async()=>{
   const candidate=async url=>{
    if(!url||!active)return null;
    if(!traktImageUrl(url))return url;
    if(Platform.OS!=='web')return isMovie(media)?url:null;
    if(!globalThis.URL?.createObjectURL)return null;
    const blob=await cachedArtwork(url);
    if(!active||!blob)return null;
    objectUrl=globalThis.URL.createObjectURL(blob);return objectUrl;
   };
   const start=fallback?null:await candidate(initial);
   if(start){if(active)setSource(start);return;}
   const backup=media.kind==='show'?await tvmazeArtwork(media,episode):null;
   if(!active)return;
   const tvPicture=backup&&(!fallback||backup!==initial)?await candidate(backup):null;
   if(tvPicture){if(active)setSource(tvPicture);return;}
   if(Platform.OS==='web'||isMovie(media)){
    const hydrated=await traktArtwork(media,episode);
    if(active&&hydrated&&(!fallback||hydrated!==initial)){const url=await candidate(hydrated);if(active&&url)setSource(url);}
   }
  };
  resolve().catch(()=>{});
  return()=>{active=false;if(objectUrl)globalThis.URL.revokeObjectURL(objectUrl);};
 },[media.key,media.poster,episode?.season,episode?.number,initial,fallback]);
 return <View style={[s.poster,style]}>
  <LinearGradient colors={neutralPosterColors} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill}/>
  <View style={[s.artRing,banner&&{right:'14%'}]}/><View style={s.artSlash}/>
  <Txt numberOfLines={banner?1:2} style={[s.artTitle,(banner||media.title.length>10)&&{fontSize:14}]}>{media.title}</Txt>
  {!!source&&!failed&&(Platform.OS!=='web'&&isMovie(media)?<CachedPosterImage source={{uri:source}} cachePolicy="disk" contentFit="cover" onError={()=>{setFailed(true);setFallback(true);}} style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]} accessibilityIgnoresInvertColors/>:<Image source={{uri:source}} resizeMode="cover" onError={()=>{setFailed(true);setFallback(true);}} style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]} accessibilityIgnoresInvertColors/>)}
 </View>;
}
function MediaRail({title,items,open,empty,columns=0,outlined=false,onSave,isSaved}){
 const {s}=useTheme();
 const cards=items.map(m=><View key={m.key} style={columns?{width:`${100/columns}%`,paddingHorizontal:6,paddingBottom:14}:{width:112}}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${m.title}`} onPress={()=>open(m)} style={{flex:1}}>
   {outlined?<View style={[s.outlinedTile,s.exploreShowCard]}>
     <Poster media={m} style={s.exploreCardPoster}/><Txt numberOfLines={2} style={s.railTitle}>{m.title}</Txt><Meta numberOfLines={1}>{(isMovie(m)?movieCaption(m):[m.year,'Series'].filter(Boolean).join(' · '))}</Meta>
   </View>:<><Poster media={m} style={columns?{width:'100%',aspectRatio:2/3}:{width:112,height:165}}/><Txt numberOfLines={2} style={s.railTitle}>{m.title}</Txt><Meta>{(isMovie(m)?movieCaption(m):[m.year,'Series'].filter(Boolean).join(' · '))}</Meta></>}
 </Pressable>{onSave&&<Pressable accessibilityRole="button" accessibilityLabel={isSaved(m)?'Remove '+m.title+' from watchlist':'Save '+m.title+' to watchlist'} onPress={()=>onSave(m)} style={[s.movieBookmark,{backgroundColor:'rgba(0,0,0,0.68)'}]}><Txt style={{fontSize:20,color:isSaved(m)?'#8CE4BF':'white'}}>{isSaved(m)?'✓':'＋'}</Txt></Pressable>}</View>);
 return <View style={s.section}><SectionHeading>{title}</SectionHeading>{!items.length?<Meta>{empty||'No titles here yet.'}</Meta>:columns?
   <View style={s.posterGrid}>{cards}</View>:
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12,paddingRight:2}}>{cards}</ScrollView>}</View>;
}
function Empty({title,copy,action,onPress}){const {s,p:{accent}}=useTheme();return <View style={s.empty}><View style={s.emptyMark}><Txt style={{fontSize:23,color:accent}}>▶</Txt></View><Head>{title}</Head><Meta style={{textAlign:'center',lineHeight:20}}>{copy}</Meta>{action&&<Btn text={action} primary onPress={onPress}/>}</View>;}
function WatchCircle({disabled,label,onMark}){
 const {p}=useTheme();const [pending,setPending]=useState(false);const lock=useRef(false);
 const mark=async()=>{if(disabled||lock.current)return;lock.current=true;setPending(true);try{await onMark();}finally{lock.current=false;setPending(false);}};
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:disabled||pending,busy:pending}}
  disabled={disabled||pending} onPress={mark} style={({pressed})=>({width:44,height:44,alignItems:'center',justifyContent:'center',opacity:disabled&&!pending ? .5 : pressed ? .8 : 1})}>
  <View style={{width:36,height:36,borderRadius:18,borderWidth:1.4,borderColor:p.accent,backgroundColor:pending?p.accent:p.tint,alignItems:'center',justifyContent:'center'}}>
   <Text style={{fontSize:22,fontWeight:'700',color:pending?p.onAccent:p.accent}}>✓</Text>
  </View>
 </Pressable>;
}
function EpisodeCard({children,style}){
 const {s}=useTheme();
 return <View style={[s.episodeCard,style]}>{children}</View>;
}
function MediaRow({item,onPress,trailing,caption,badge,episodeCard=false}){
 const {s}=useTheme();
 const Shell=episodeCard?EpisodeCard:View;
 return <Shell style={episodeCard?s.episodeRow:s.mediaLine}><Pressable style={[s.row,{flex:1,gap:11}]} accessibilityRole="button" accessibilityLabel={`Open ${item.title}`} onPress={onPress}>
  <Poster media={item} style={{width:40,height:58}}/><View style={{flex:1,gap:3}}><Txt style={{fontWeight:'750'}}>{item.title}</Txt><Meta>{caption??[item.year,item.genre].filter(Boolean).join(' · ')}</Meta>{badge}</View>
 </Pressable>{trailing}</Shell>;
}
function MovieRow({item,caption,onPress,trailing,countdown}){
 const {s}=useTheme();
 return <EpisodeCard style={s.episodeRow}><Pressable accessibilityRole="button" accessibilityLabel={'Open '+item.title} onPress={onPress} style={[s.row,{flex:1,gap:12}]}><Poster media={item} style={{width:62,height:90,borderRadius:10}}/><View style={{flex:1,gap:5}}><Txt numberOfLines={2} style={{fontSize:16,fontWeight:'750'}}>{item.title}</Txt><Meta>{caption??movieCaption(item)}</Meta></View></Pressable>{trailing}{countdown&&<CountdownBadge countdown={countdown}/>}</EpisodeCard>;
}
function StatValue({value,label}){
 const {s}=useTheme();
 return <View style={s.stat}><Txt style={s.statValue} adjustsFontSizeToFit minimumFontScale={0.65} numberOfLines={1}>{value}</Txt><Meta style={s.statLabel}>{label}</Meta></View>;
}
const showStat = value => value==null?'—':value.toLocaleString();
function ViewingStats({session,account,local,onOpen,onRetryAccount}){
 const {s,p}=useTheme();
 const [range,setRange]=useState('This Month'),[retry,setRetry]=useState(0);
 const [recent,setRecent]=useState(null),[lifetime,setLifetime]=useState(null);
 const window=useMemo(()=>statsWindow(),[retry,session]);
 const all=range==='All Time';
 useEffect(()=>{
  if(!session)return;
  let stop=false;
  setRecent({session,window,status:'loading'});
  collectViewingPages(page=>session.viewingHistory(page,window.startAt,window.endAt),historyRowId,()=>stop)
   .then(rows=>{if(!stop)setRecent({session,window,status:'ready',log:statsLog(rows)});})
   .catch(()=>{if(!stop)setRecent({session,window,status:'error'});});
  return()=>{stop=true;};
 },[session,window]);
 useEffect(()=>{
  if(!all||!session)return;
  let stop=false;
  setLifetime({session,window,status:'loading'});
  collectViewingPages(page=>session.viewingShows(page),watchedShowRowId,()=>stop)
   .then(rows=>{if(!stop)setLifetime({session,window,status:'ready',top:rankedTraktShows(rows)});})
   .catch(()=>{if(!stop)setLifetime({session,window,status:'error'});});
  return()=>{stop=true;};
 },[all,session,window]);
 const snapshot=recent?.session===session&&recent?.window===window?recent:null;
 const ranking=lifetime?.session===session&&lifetime?.window===window?lifetime:null;
 const log=session?snapshot?.log:local.log;
 const activityStart=all?window.recent:window.month;
 const activity=useMemo(()=>log?summarizeViewing(log,{start:activityStart,end:window.end}):null,[log,activityStart,window.end]);
 const localAll=useMemo(()=>session?null:summarizeViewing(local.log),[session,local.log]);
 const metrics=all?(session?account?.summary:localAll):activity;
 const top=all?(session?ranking?.top:localAll?.top):activity?.top;
 const bars=activity?viewingSeries(activity,activityStart,window.end):[];
 const max=Math.max(1,...bars.map(b=>b.count));
 const seriesError=snapshot?.status==='error',rankingError=all&&ranking?.status==='error';
 const source=session?'From your Trakt account':'From watches logged on this device';
 const tvRatings=account?.summary?.ratings;
 const ratings=session?(tvRatings?.every(x=>x!=null)?tvRatings.reduce((a,b)=>a+b,0):null):Object.keys(local.ratings).filter(k=>/^(tv:|trakt:show:)/.test(k)).length;
 const dateLabel=day=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(new Date(day+'T12:00:00'));
 return <>
  <Head>STATS</Head><Meta>{source} · TV stats</Meta>
  <Head>Movies · All time</Head><View style={s.stats}><StatValue value={showStat(session?account?.movie?.plays:movieTotals(null,local.log).plays)} label="Movies Watched"/><StatValue value={formatWatchTime(session?account?.movie?.minutes:movieTotals(null,local.log).minutes)} label="Movie Watch Time"/></View>
  <Choices outlined values={['This Month','All Time']} active={range} set={setRange}/>
  {(!all&&session&&!snapshot?.log&&!seriesError)&&<Meta accessibilityLiveRegion="polite">Loading this month’s stats…</Meta>}
  {all&&session&&!metrics&&<Meta>{account?.unavailable?'All-time totals are unavailable.':'Loading all-time totals…'}</Meta>}
  <View style={s.stats}><StatValue value={showStat(metrics?.plays)} label="Episodes Watched"/><StatValue value={formatWatchTime(metrics?.minutes)} label="Watch Time"/></View>
  <View style={s.stats}><StatValue value={showStat(metrics?.shows)} label="Shows Watched"/><StatValue value={showStat(metrics?.unique)} label="Unique Episodes"/></View>
  <View style={s.stats}><StatValue value={showStat(metrics?.repeats)} label={all?'Rewatches':'Repeat Plays'}/><StatValue value={showStat(all?ratings:activity?.activeDays)} label={all?'TV Ratings':'Active Days'}/></View>
  {metrics?.minutes==null&&!!metrics?.plays&&<Meta>Watch time is unavailable when episode runtimes are missing.</Meta>}
  {!all&&<Meta>Repeat plays count extra watches of the same episode within this month.</Meta>}
  <Head>Watching Activity</Head>
  <View style={[s.outlinedTile,{padding:14,gap:8}]}>
   <Meta>{all?'Last 30 days':'This month'} · Episodes per day</Meta>
   {seriesError?<Meta accessibilityRole="alert">Could not load viewing activity.</Meta>:!activity?<Meta>Loading activity…</Meta>:!activity.plays?<Meta>No episodes logged in this period.</Meta>:<>
    <View accessible accessibilityLabel={bars.map(b=>dateLabel(b.day)+': '+b.count).join(', ')} style={{height:84,flexDirection:'row',alignItems:'flex-end',gap:2}}>
     {bars.map(b=><View key={b.day} style={{flex:1,height:b.count?Math.max(4,Math.round(80*b.count/max)):2,borderRadius:3,backgroundColor:b.count?p.accent:p.episodeEdge}}/>)}
    </View>
    <View style={s.space}><Meta>{dateLabel(bars[0].day)}</Meta><Meta>{dateLabel(bars.at(-1).day)}</Meta></View>
   </>}
  </View>
  <Head>Most Watched Shows</Head>
  {top?.length?top.map(({item,plays},idx)=><MediaRow episodeCard key={item.key} item={item} caption={`#${idx+1} · ${plays.toLocaleString()} ${plays===1?'play':'plays'}`} onPress={()=>onOpen(item)}/>)
   :rankingError||(!all&&seriesError)?<Meta accessibilityRole="alert">Could not load the show rankings.</Meta>:top?<Meta>No shows logged in this period.</Meta>:<Meta>Loading show rankings…</Meta>}
  {(seriesError||rankingError||(all&&session&&account?.unavailable))&&<Btn text="Retry stats" style={s.outlinedTile} onPress={()=>{setRetry(n=>n+1);onRetryAccount();}}/>}
 </>;
}

function EpisodeHeading({episode,children,style}){
 const Shell=episode?EpisodeCard:View;
 return <Shell style={style}>{children}</Shell>;
}
function CountdownBadge({countdown}){
 const {s}=useTheme();
 if(!countdown||countdown.days===0)return null;
 const {days}=countdown,unit=days===1?'day':'days';
 return <View style={s.countdown} accessible accessibilityLabel={`Airs in ${days} ${unit}`}>
  <Txt style={s.countdownNumber}>{days}</Txt><Meta>{unit}</Meta>
 </View>;
}
function AirtimeChip({time}){
 const {s}=useTheme();
 if(!time)return null;
 return <View style={s.calendarTimeChip} accessible accessibilityLabel={time==='TIME TBA'?'Airtime not announced':`Airs at ${time}`}>
  <Txt style={s.calendarTimeText}>{time}</Txt>
 </View>;
}
function CalendarEpisodeRow({item,episode,date,airtime,counts,onShow,onEpisode,trailing,countdown}){
 const {s}=useTheme();
 return <EpisodeCard><View style={s.calendarCountdownRow}><View style={s.calendarMain}>
  <Pressable accessibilityRole="button" accessibilityLabel={`Open ${item.title}`} onPress={onShow} style={[s.row,s.calendarEpisodeLine]}>
   <Poster media={item} style={s.calendarShowPoster}/>
   <View style={s.calendarEpisodeText}>
    <Txt numberOfLines={2} style={s.calendarShowTitle}>{item.title}{item.year?<Meta> {item.year}</Meta>:null}</Txt>
    {counts&&<View accessible accessibilityRole="progressbar" accessibilityLabel={`${item.title} watch progress`} accessibilityValue={{min:0,max:counts.total,now:counts.watched}} style={s.progressRail}>
     <View style={[s.progressFill,{width:`${counts.percent}%`}]}/>
    </View>}
   </View>
   {counts&&<Meta>{counts.watched} / {counts.total}</Meta>}
  </Pressable>
  <View style={[s.row,s.calendarEpisodeLine]}>
   <Pressable accessibilityRole="button" accessibilityLabel={episode?`Open ${item.title}: ${episode.name}`:`Open ${item.title} watch`} onPress={onEpisode} style={[s.row,s.calendarEpisodeLine,s.calendarEpisodeText]}>
    <Poster media={item} art={episode?.image} episode={episode} banner style={s.calendarEpisodePoster}/>
    <View style={s.calendarEpisodeText}>
     {episode&&<Meta>{code(episode)}</Meta>}
     <Txt numberOfLines={2} style={s.calendarEpisodeTitle}>{episode?.name||item.title}</Txt>
     <View style={s.calendarDateRow}><Meta>{date}</Meta><AirtimeChip time={airtime}/></View>
    </View>
   </Pressable>
   {trailing}
  </View>
 </View><CountdownBadge countdown={countdown}/></View></EpisodeCard>;
}
function useReleaseCalendar(scope,enabled,session,retry,movies=false){
 const [result,setResult]=useState(null),request=useRef(null);
 const reload=useCallback(async({keepRows=false}={})=>{
  if(!enabled)return;
  request.current?.abort();
  const ac=new AbortController(),now=new Date();
  request.current=ac;
  if(!keepRows)setResult({session,retry,loading:true,error:'',rows:[]});
  try{
   const data=await (movies?(scope==='all'?trakt(movieCalendarPath('all',now,globalDays),ac.signal):session.movieCalendar(now)):(scope==='all'?loadCalendar(path=>trakt(path,ac.signal),'all',now):session.calendar(now)));
   if(!ac.signal.aborted)setResult({session,retry,loading:false,error:!movies&&data.partial?'Some releases couldn’t refresh. Pull down to retry.':'',rows:movies?readMovieCalendar(data,now):data.rows});
  }catch(e){
   if(!ac.signal.aborted){
    const error=e.status===401?'Reconnect Trakt in Settings to see your releases.':'Could not load the release calendar.';
    setResult(previous=>keepRows&&previous?.session===session&&previous?.retry===retry&&previous.rows.length?
     {...previous,loading:false}:{session,retry,loading:false,error,rows:[]});
    if(keepRows)throw e;
   }
  }
 },[scope,enabled,session,retry,movies]);
 useEffect(()=>{
  void reload();
  return()=>request.current?.abort();
 },[reload]);
 const current=result&&result.session===session&&result.retry===retry?result:{loading:enabled,error:'',rows:[]};
 return {...current,reload};
}
const iosGlass=nativeIosTabs(Platform.OS,Platform.Version);
function ScreenInsets({children,style,letTabBarHandleBottom=false}){
 const edges=iosGlass&&letTabBarHandleBottom?['top','right','left']:['top','right','bottom','left'];
 return Platform.OS==='android'||iosGlass?
  <PlatformInsets style={style} edges={edges}>{children}</PlatformInsets>:
  <SafeAreaView style={style}>{children}</SafeAreaView>;
}
export default function App(){
 return Platform.OS==='android'||iosGlass?<SafeAreaProvider initialMetrics={initialWindowMetrics}><TrakyApp/></SafeAreaProvider>:<TrakyApp/>;
}
function ModalInsets({children,style}){
 return Platform.OS==='android'||iosGlass?<SafeAreaProvider><ScreenInsets style={style}>{children}</ScreenInsets></SafeAreaProvider>:<ScreenInsets style={style}>{children}</ScreenInsets>;
}
function TrakyApp(){
 const [mode,setMode]=useState(themeMode()),[themeReady,setThemeReady]=useState(false);
 const theme=themes[mode],{s,p}=theme,{paper,accent}=p;
 useEffect(()=>{
  let active=true;
  Storage.getItem(themeStorageKey).then(value=>{if(active)setMode(themeMode(value));})
   .catch(()=>{}).finally(()=>{if(active)setThemeReady(true);});
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  if(!themeReady)return;
  if(Platform.OS==='web'){
   const root=globalThis.document?.documentElement;
   if(root){root.style.colorScheme=systemColorScheme(mode);root.style.backgroundColor=paper;}
  }else Appearance.setColorScheme?.(systemColorScheme(mode));
 },[mode,paper,themeReady]);
 const changeTheme=async requested=>{
  const next=themeMode(requested);
  setMode(next);
  try{await Storage.setItem(themeStorageKey,next);}catch{setNotice('Could not save appearance on this device.');}
 };

 const [local,setState]=useState(makeState),[ready,setReady]=useState(false),[storageWarning,setStorageWarning]=useState(false);
 const [pulling,setPulling]=useState(false),pullLock=useRef(false),pullController=useRef(null);
 const [tab,setTab]=useState(initialTab),[query,setQuery]=useState(''),[sort,setSort]=useState('Recently added'),[watchState,setWatchState]=useState('Up next');
 const searchInput=useRef(null),[searchFocused,setSearchFocused]=useState(false),[searchOpen,setSearchOpen]=useState(false);
 const [homeMedia,setHomeMedia]=useState('TV SHOWS'),[exploreMedia,setExploreMedia]=useState('TV SHOWS'),[calendarMedia,setCalendarMedia]=useState('ALL'),[searchMedia,setSearchMedia]=useState('ALL'),[movieLive,setMovieLive]=useState([]),[movieDiscoveryError,setMovieDiscoveryError]=useState(false),[movieRetry,setMovieRetry]=useState(0),[showDiscoveryError,setShowDiscoveryError]=useState(false),[showRetry,setShowRetry]=useState(0);
 const [extras,setExtras]=useState({}),[hits,setHits]=useState([]),[searchStatus,setSearchStatus]=useState(''),[live,setLive]=useState([]);
 const [episodeCache,setEpisodeCache]=useState({}),[detail,setDetail]=useState(null),[episodeStatus,setEpisodeStatus]=useState(''),[cast,setCast]=useState([]),[castVisible,setCastVisible]=useState(false),[season,setSeason]=useState(null),[episode,setEpisode]=useState(null);
 const [sheet,setSheet]=useState(initialSheet),[field,setField]=useState(''),[watchedDay,setWatchedDay]=useState(today),[review,setReview]=useState(''),[spoiler,setSpoiler]=useState(false),[reveal,setReveal]=useState(false),[notice,setNotice]=useState('');
 const [watchUndo,setWatchUndo]=useState(null);
 const [traktSession,setTraktSession]=useState(null),[remote,setRemote]=useState(null),[syncBusy,setSyncBusy]=useState(false),[traktMessage,setTraktMessage]=useState('');
 const [showProfile,setShowProfile]=useState(false),[profileReady,setProfileReady]=useState(false);
 const [profileCard,setProfileCard]=useState(null),[profileRetry,setProfileRetry]=useState(0),[brokenAvatar,setBrokenAvatar]=useState(null);
 useEffect(()=>{
  let active=true;
  Storage.getItem(profileDisplayKey).then(value=>{if(active)setShowProfile(profileDisplayEnabled(value));}).catch(()=>{})
   .finally(()=>{if(active)setProfileReady(true);});
  return()=>{active=false;};
 },[]);
 const changeProfileDisplay=async enabled=>{
  setShowProfile(enabled);
  if(!enabled)setProfileCard(null);
  try{await Storage.setItem(profileDisplayKey,enabled?'on':'off');}catch{setNotice('Could not save the profile display preference on this device.');}
 };
 useEffect(()=>{
  if(!profileReady||!showProfile||!traktSession)return;
  let active=true;
  const session=traktSession;
  setProfileCard({session,status:'loading'});
  setBrokenAvatar(null);
  session.profileDetails().then(profile=>{
   if(active)setProfileCard({session,status:'ready',...readProfileDetails(profile)});
  }).catch(()=>{if(active)setProfileCard({session,status:'error'});});
  return()=>{active=false;};
 },[profileReady,showProfile,traktSession,profileRetry]);
 const visibleProfile=profileCard?.session===traktSession?profileCard:null;
 const [watchTotals,setWatchTotals]=useState(null),[watchTotalsRetry,setWatchTotalsRetry]=useState(0);
 const [calendarView,setCalendarView]=useState('My shows'),[calendarRetry,setCalendarRetry]=useState(0),[calendarLimit,setCalendarLimit]=useState(40);
 const calendarTab=mobileTabScreens(Platform.OS)&&tab==='Watchlist'&&!query.trim();
 const calendarOpen=calendarTab||sheet?.mode==='calendar';
 const [calendarNow,setCalendarNow]=useState(()=>Date.now());
 useEffect(()=>{
  if(!calendarOpen)return;
  let timer;
  const sync=state=>{
   clearInterval(timer);
   if(state!=='active'&&state!=null)return;
   setCalendarNow(Date.now());
   timer=setInterval(()=>setCalendarNow(Date.now()),30000);
  };
  sync(AppState.currentState);
  const sub=AppState.addEventListener('change',sync);
  return ()=>{clearInterval(timer);sub.remove();};
 },[calendarOpen]);
 const {width}=useWindowDimensions();
 const {tablet,twoPane,posterColumns}=tabletLayout(Platform.OS,width);
 const homeCalendar=(!compactHome||twoPane)&&tab==='Home'&&!query.trim();
 const wantsAll=sheet?.mode==='calendar'&&calendarView==='All shows';
 const [alertCalendar,setAlertCalendar]=useState(false);
 const myReleases=useReleaseCalendar('my',Boolean(traktSession&&(alertCalendar||homeCalendar||calendarOpen&&!wantsAll)),traktSession,calendarRetry);
 useEffect(()=>{
  if(!alertCalendar||!traktSession)return;
  const refresh=()=>{if(AppState.currentState==='active')void myReleases.reload({keepRows:true}).catch(()=>{});};
  const sub=AppState.addEventListener('change',next=>{if(next==='active')refresh();});
  const timer=setInterval(refresh,15*60*1000);
  return()=>{sub.remove();clearInterval(timer);};
 },[alertCalendar,traktSession,myReleases.reload]);
 const allReleases=useReleaseCalendar('all',wantsAll,null,calendarRetry);
 const myMovieReleases=useReleaseCalendar('my',Boolean(traktSession&&calendarOpen&&!wantsAll&&calendarMedia!=='TV'),traktSession,calendarRetry,true);
 const allMovieReleases=useReleaseCalendar('all',wantsAll&&calendarMedia!=='TV',null,calendarRetry,true);
 useEffect(()=>{if(calendarOpen)setCalendarLimit(40);},[calendarOpen,calendarView,calendarRetry]);
 const web=Platform.OS==='web'?globalThis.window:null;
 const signingNative=supportsDeviceTrakt&&!!trId;
 const canConnect=signingNative||enabled(web,trId);
 const [authBusy,setAuthBusy]=useState(false),[sessionRestored,setSessionRestored]=useState(false);
 const startupReady=startupContentReady(ready,sessionRestored);
 const inFrame=!!web&&web.self!==web.top;
 const canOpenBrowser=!!web&&(inFrame||web.location.origin!==new URL(redirectUri).origin);
 const [lastSync,setLastSync]=useState(0),[queueRefresh,setQueueRefresh]=useState(0);
 const hiddenRequest=useRef(null),directRequest=useRef(null),queueParams=useRef(null);
 const syncLock=useRef(false),writeLock=useRef(false),fetched=useRef(0),sessionGuard=useRef(null),authLock=useRef(false);
 const [archive,setArchive]=useState(null),[historyBusy,setHistoryBusy]=useState(false),[historyError,setHistoryError]=useState('');
 useEffect(()=>{
  if(!traktSession||tab!=='Profile')return;
  let active=true;
  (async()=>{
   try{
    const stats=await traktSession.userStats();
    const tv=tvWatchTotal(stats),tvMinutes=tvWatchMinutes(stats),movie=movieTotals(stats);
    const value=tv==null||movie.plays==null?null:tv+movie.plays,minutes=tvMinutes==null||movie.minutes==null?null:tvMinutes+movie.minutes;
    if(active)setWatchTotals({session:traktSession,value,minutes,movie,summary:accountViewing(stats),unavailable:value==null||minutes==null});
   }catch{if(active)setWatchTotals(previous=>({...(previous?.session===traktSession?previous:{}),session:traktSession,unavailable:true}));}
  })();
  return()=>{active=false;};
 },[traktSession,tab,lastSync,watchTotalsRetry]);
 const archiveLock=useRef(false),archiveVersion=useRef(0);
 const clearArchive=()=>{archiveVersion.current++;setArchive(null);setHistoryError('');};
 const loadOlder=async()=>{
   if(!traktSession||!remote||archiveLock.current||archive?.complete)return;
   const generation=archiveVersion.current;
   archiveLock.current=true;setHistoryBusy(true);setHistoryError('');
   try{
    const start=archive||{page:1,through:remote.historyThrough,log:remote.log,complete:false};
    const rows=await traktSession.history(start.page+1,start.through);
    if(generation===archiveVersion.current)setArchive(addHistoryPage(start,rows,fromTrakt({history:rows}).log));
   }catch(e){
    if(generation!==archiveVersion.current)return;
    if(e.status===401)expire(traktSession);
    else setHistoryError('Could not load older watches. Try again.');
   }finally{archiveLock.current=false;setHistoryBusy(false);}
 };

 const state=useMemo(()=>constructSyncState(local,remote),[local,remote]);
 const scopedShowPreferences=mobileTabScreens(Platform.OS)?local.showPreferences:[];
 const canShow=(item,area='tracking')=>showVisible(scopedShowPreferences??[],item,area);
 const alertRows=useMemo(()=>ready&&myReleases.session===traktSession&&!myReleases.loading&&!myReleases.error?
  myReleases.rows.filter(({item})=>showVisible(scopedShowPreferences??[],item,'tracking')):null,
 [ready,traktSession,myReleases.session,myReleases.loading,myReleases.error,myReleases.rows,scopedShowPreferences]);
 const episodeAlerts=useEpisodeAlerts(alertRows,Boolean(traktSession),setNotice);
 const announcements=useAnnouncements(setNotice);
 useEffect(()=>{setAlertCalendar(episodeAlerts.enabled);},[episodeAlerts.enabled]);
 const updateShowPreference=(item,status)=>{
  change({type:'showPreference',item,status});
  setNotice(status==='hidden'?'Show hidden on this device':status==='dropped'?'Show dropped on this device':'Show restored');
 };
 const disconnectTrakt=async(session,expired=false)=>{
  if(sessionGuard.current!==session)return;
  sessionGuard.current=null;hiddenRequest.current=null;directRequest.current=null;clearArchive();setTraktSession(null);setRemote(null);setLastSync(0);fetched.current=0;
  setTraktMessage(expired?'Trakt session expired. Connect again.':'');
  if(mobileTabScreens(Platform.OS))void clearEpisodeAlerts().catch(()=>setNotice('Could not clear scheduled episode alerts.'));
  try{await session.disconnect({revoke:!expired});}catch{setTraktMessage('Could not remove the saved Trakt session from this device.');}
 };
 const expire=session=>{void disconnectTrakt(session,true);};
 const refreshTrakt=async(session,{quiet=false,afterWrite=false}={})=>{
   if(sessionGuard.current!==session||syncLock.current||(!afterWrite&&writeLock.current))return false;
   syncLock.current=true;
   if(!quiet)setSyncBusy(true);
   try{
    const historyThrough=new Date().toISOString();
    // Start the direct queue independently of the slower account-wide sync. Share the hidden-show request.
    const hiddenPromise=session.hiddenProgressShows().catch(()=>null);
    hiddenRequest.current={session,promise:hiddenPromise};
    // Give Up Next the first network slot rather than waiting for the full account payload.
    const params=queueParams.current;
    if(params?.visible){
     const request={session,limit:params.limit,retry:params.retry,promise:loadDirectUpNext(session,params.limit,hiddenPromise)};
     request.promise.catch(()=>{});
     directRequest.current=request;
    }else directRequest.current=null;
    setQueueRefresh(n=>n+1);
    const [profile,watchlist,history,ratings,shows,movies,movieHistory,hidden]=await Promise.all([session.profile(),session.watchlist(),session.history(1,historyThrough),session.ratings(),session.watchedShows(),session.watchedMovies(),session.recentMovieHistory(historyThrough),hiddenPromise]);
    let episodeRecent=[];
    if(Array.isArray(history)&&history.filter(row=>row?.type==='episode'&&row.episode).length<8){
     try{episodeRecent=fromTrakt({history:await session.episodeHistory(1,historyThrough)}).log;}catch{/* Mixed history remains available if the supplemental request fails. */}
    }
    if(sessionGuard.current!==session)return false;
    setRemote({...fromTrakt({watchlist,history,ratings}),historyThrough,episodeRecent,movieRecent:fromTrakt({history:movieHistory}).log,hidden,watched:[...parseWatched(shows,'show'),...parseWatched(movies,'movie')],username:profile?.username||profile?.name||'Trakt'});
    fetched.current=Date.now();setLastSync(fetched.current);setTraktMessage('');return true;
   }catch(e){
    if(sessionGuard.current!==session)return false;
    if(e.status===401)expire(session);
    else setTraktMessage(e.status?`Could not refresh Trakt (HTTP ${e.status}). Previously loaded data may be outdated.`:'Could not refresh Trakt. Try again when online.');
    return false;
   }finally{syncLock.current=false;if(!quiet)setSyncBusy(false);}
 };
 const acceptTrakt=session=>{
  if(!session)return;
  sessionGuard.current=session;setTraktSession(session);refreshTrakt(session);
 };
 const authMessage=e=>e.status?`Could not sign in to Trakt (HTTP ${e.status}).`:!web?'Could not connect to Trakt. Try signing in again.':e.message==='Failed to fetch'?'Trakt did not respond. Try again.':e.message;
 useEffect(()=>{
   if(!canConnect||inFrame){setSessionRestored(true);return;}
   let active=true;
   setSessionRestored(false);
   if(signingNative){authLock.current=true;setAuthBusy(true);}
   (signingNative?restoreDeviceTrakt(trId):openSession(web,trId)).then(session=>{
    if(!active)return;
    if(session)acceptTrakt(session);
    else if(mobileTabScreens(Platform.OS))void clearEpisodeAlerts().catch(()=>setNotice('Could not clear scheduled episode alerts.'));
   }).catch(e=>{if(active)setTraktMessage(authMessage(e));}).finally(()=>{if(active){if(signingNative){authLock.current=false;setAuthBusy(false);}setSessionRestored(true);}});
   return()=>{active=false;};
 },[canConnect,inFrame,signingNative]);
 const connectTrakt=async()=>{
   if(authLock.current)return;
   authLock.current=true;setAuthBusy(true);setTraktMessage('');
   try{if(signingNative)acceptTrakt(await connectDeviceTrakt(trId));else await authorize(web,trId);}
   catch(e){setTraktMessage(authMessage(e));}
   finally{authLock.current=false;setAuthBusy(false);}
 };
 useEffect(()=>{
   if(!traktSession)return;
   const resume=()=>{if((web?web.document?.visibilityState==='visible':AppState.currentState==='active')&&Date.now()-fetched.current>30000)refreshTrakt(traktSession,{quiet:true});};
   const timer=setInterval(resume,60000);
   if(!web){
    const sub=AppState.addEventListener('change',state=>{if(state==='active')resume();});
    return()=>{sub.remove();clearInterval(timer);};
   }
   web.addEventListener('focus',resume);web.addEventListener('pageshow',resume);web.document.addEventListener('visibilitychange',resume);
   return()=>{web.removeEventListener('focus',resume);web.removeEventListener('pageshow',resume);web.document.removeEventListener('visibilitychange',resume);clearInterval(timer);};
 },[traktSession,web]);

 const frameSize=tablet?s.tabletFrame:width>760?{maxWidth:700}:null;
 const change=action=>{if(startupReady)setState(prev=>reduce(prev,action));};
 useEffect(()=>{let mounted=true;Storage.getItem(STORAGE).then(x=>{if(mounted&&x)setState(sanitizeState(JSON.parse(x)));}).catch(()=>{if(mounted)setStorageWarning(true);}).finally(()=>{if(mounted)setReady(true);});return()=>{mounted=false;}},[]);
 useEffect(()=>{if(ready&&!storageWarning)Storage.setItem(STORAGE,JSON.stringify(local)).catch(()=>setStorageWarning(true));},[local,ready,storageWarning]);
 useEffect(()=>{const c=new AbortController();enrich(c.signal).then(x=>{if(!c.signal.aborted)setExtras(x);});return()=>c.abort();},[]);
 useEffect(()=>{const q=query.trim();setHits([]);if(q.length<2){setSearchStatus('');return;}
   const ac=new AbortController();setSearchStatus('Searching the catalog…');
   const t=setTimeout(()=>searchRemote(q,ac.signal,{seriesOnly:false}).then(r=>{if(!ac.signal.aborted){setHits(r.items);setSearchStatus(r.offline?'Online search unavailable. Showing local matches.':'');}}),350);
   return()=>{clearTimeout(t);ac.abort();};
 },[query]);
 useEffect(()=>()=>{pullController.current?.abort();},[tab,query,exploreMedia,sheet?.mode,calendarView,traktSession]);
 useEffect(()=>{const ac=new AbortController();setCast([]);setCastVisible(false);if(!detail)return;setEpisodeStatus('');
   if(detail.kind==='show'&&!episodeCache[detail.key]){
    setEpisodeStatus('Loading full episode guide…');
    fetchEpisodes(detail,ac.signal).then(episodes=>{if(!ac.signal.aborted){setEpisodeCache(c=>({...c,[detail.key]:episodes}));setEpisodeStatus('');}}).catch(()=>{if(!ac.signal.aborted)setEpisodeStatus(detail.starter?.length?'Offline: showing starter episodes.':'Could not load episodes. Close and reopen to retry.');});
   }
   return()=>ac.abort();
 },[detail]);
 const followedShows=useMemo(()=>followedForUpNext(local.saved,[],local.log),[local.saved,local.log]);
 const fromAccount=!!traktSession;
 const cloudQueue=useMemo(()=>traktQueue(remote?.watched,remote?.hidden||[],remote?.log),[remote?.watched,remote?.hidden,remote?.log]);
 const [cloudLimit,setCloudLimit]=useState(20);
 const [directQueue,setDirectQueue]=useState(null);
 const [cloudNext,setCloudNext]=useState(null),[cloudLoading,setCloudLoading]=useState(false),[cloudFailed,setCloudFailed]=useState(false);
 const queueVisible=tab==='Home'&&homeMedia==='TV SHOWS'||tab==='Watchlist';
 const currentDirect=directQueue?.session===traktSession?directQueue:null;
 const [upNextLoading,setUpNextLoading]=useState(false),[upNextFailed,setUpNextFailed]=useState(false),[queueTry,setQueueTry]=useState(0);
 queueParams.current={visible:queueVisible,limit:cloudLimit,retry:queueTry};
 const localQueue=followedShows.filter(({item})=>canShow(item)).slice(0,18);
 const queueKey=localQueue.map(x=>x.item.key).join('|');
 const cloudWave=cloudQueue.slice(0,cloudLimit);
 const cloudKey=cloudWave.map(x=>x.item.key+':'+x.startedAt).join('|');
 const cloudCache=useRef(new Map());
 useEffect(()=>{
   cloudCache.current.clear();setDirectQueue(null);setCloudNext(null);setCloudLoading(false);setCloudFailed(false);setCloudLimit(20);
 },[traktSession]);
 useEffect(()=>{
    if(!traktSession||!queueVisible)return;
    const session=traktSession;
    let active=true;
    setCloudLoading(false);setCloudFailed(false);
    setDirectQueue(previous=>({session,status:'loading',rows:previous?.session===session?previous.rows:[],hasMore:previous?.session===session&&previous.hasMore}));
    const hidden=hiddenRequest.current?.session===session?hiddenRequest.current.promise:session.hiddenProgressShows().catch(()=>null);
    const pending=directRequest.current;
    const reuse=pending?.session===session&&pending.limit===cloudLimit&&pending.retry===queueTry;
    const promise=reuse?pending.promise:loadDirectUpNext(session,cloudLimit,hidden);
    if(reuse)directRequest.current=null;
    promise.then(result=>{
     if(!active||sessionGuard.current!==session)return;
     setDirectQueue({session,status:result.rows.length?'ready':'fallback',...result});
    }).catch(e=>{
     if(!active||sessionGuard.current!==session)return;
     if(e.status===401){expire(session);return;}
     setDirectQueue({session,status:e.status===429?'error':'fallback',rows:[],hasMore:false});
    });
    return()=>{active=false;};
 },[traktSession,queueVisible,cloudLimit,queueTry,queueRefresh]);
 useEffect(()=>{
    if(!traktSession||!remote||!queueVisible||currentDirect?.status!=='fallback')return;
    let active=true;
    setCloudLoading(true);setCloudFailed(false);
    (async()=>{
    // Standard Trakt apps may not have the global list. Check confirmed progress per show.
    const entries={};let failed=false;
    if(!cloudWave.length){setCloudNext({session:traktSession,key:cloudKey,entries:{}});setCloudLoading(false);return;}
    const scan=cloudQueue.slice(0,Math.min(cloudQueue.length,cloudLimit+20));
    for(let i=0;i<scan.length&&active;i+=4){
     const results=await Promise.allSettled(scan.slice(i,i+4).map(async ({item,startedAt})=>{
      const cacheKey=item.key+':'+startedAt;
      const cached=cloudCache.current.get(cacheKey);
      if(cached&&cached.retryVersion===queueTry&&Date.now()-cached.at<3*60*1000)return [item.key,cached.entry];
      const data=await traktSession.showProgress(item.ids.trakt);
      const entry={episode:traktNextEpisode(data),completed:data?.completed??0,aired:data?.aired??0};
      if(active)cloudCache.current.set(cacheKey,{at:Date.now(),retryVersion:queueTry,entry});
      return [item.key,entry];
     }));
     if(!active)return;
     let limited=false;
     for(const result of results)if(result.status==='fulfilled')entries[result.value[0]]=result.value[1];else {failed=true;limited||=result.reason?.status===429;}
     const confirmed=traktUpNextRows(scan,entries);
     setCloudNext({session:traktSession,key:cloudKey,entries:{...entries},fallback:confirmed,hasMore:scan.length<cloudQueue.length});
     if(limited||i+4>=cloudLimit&&confirmed.length>=5)break;
    }
    if(active){setCloudLoading(false);setCloudFailed(failed);}
   })();
   return()=>{active=false;};
 },[traktSession,queueVisible,cloudKey,lastSync,queueTry,cloudLimit,currentDirect]);
 useEffect(()=>{
   if(fromAccount||(tab!=='Home'&&tab!=='Watchlist'&&!calendarOpen)){setUpNextLoading(false);return;}
   const ac=new AbortController();
   const missing=localQueue.filter(({item})=>!episodeCache[item.key]);
   if(!missing.length){setUpNextLoading(false);return;}
   setUpNextLoading(true);setUpNextFailed(false);
   (async()=>{
    for(let i=0;i<missing.length&&!ac.signal.aborted;i+=4){
     const batch=await Promise.allSettled(missing.slice(i,i+4).map(async({item})=>[item.key,await fetchEpisodes(item,ac.signal)]));
     if(ac.signal.aborted)return;
     setEpisodeCache(prev=>({...prev,...Object.fromEntries(batch.filter(x=>x.status==='fulfilled').map(x=>x.value))}));
     if(batch.some(x=>x.status==='rejected'))setUpNextFailed(true);
    }
    if(!ac.signal.aborted)setUpNextLoading(false);
   })();
   return()=>ac.abort();
 },[fromAccount,queueKey,tab,queueTry,calendarOpen]);

 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),3000);return()=>clearTimeout(t);},[notice]);
 useEffect(()=>{if(!watchUndo)return;const t=setTimeout(()=>setWatchUndo(null),7000);return()=>clearTimeout(t);},[watchUndo]);
 useEffect(()=>{setWatchUndo(null);},[traktSession]);
 useEffect(()=>{
   if(tab!=='Explore'||exploreMedia!=='MOVIES'||!trId)return;
   const ac=new AbortController();setMovieDiscoveryError(false);
   trending('movie',ac.signal).then(items=>{if(!ac.signal.aborted)setMovieLive(items);}).catch(()=>{if(!ac.signal.aborted)setMovieDiscoveryError(true);});
   return()=>ac.abort();
 },[tab,exploreMedia,movieRetry]);
 const catalog=useMemo(()=>featured.map(m=>extras[m.key]?{...m,...Object.fromEntries(Object.entries(extras[m.key]).filter(([,v])=>v!=null))}:m),[extras]);
 const allLocal=merge([...catalog,...Object.values(state.saved).map(x=>x.item),...state.log.map(x=>x.item),...state.lists.flatMap(x=>x.entries)]);
 useEffect(()=>{
   if(tab!=='Explore'||exploreMedia!=='TV SHOWS'||!trId)return;
   const ac=new AbortController();setShowDiscoveryError(false);
   trending('show',ac.signal).then(items=>{if(!ac.signal.aborted)setLive(items);}).catch(()=>{if(!ac.signal.aborted)setShowDiscoveryError(true);});
   return()=>ac.abort();
 },[tab,exploreMedia,showRetry]);
 const browse=merge((live.length?live:catalog).filter(m=>isSeries(m)&&canShow(m,'discovery'))).slice(0,18);
 const q=query.trim();
 const searchPageActive=!!q||(iosButtons&&searchOpen);
 const profileHeader=iosButtons&&tab==='Profile'&&!searchPageActive;
 const result=merge([...hits,...matchLocal(q,allLocal)]).filter(m=>isTrackable(m)&&canShow(m,'discovery')&&(searchMedia==='ALL'||(searchMedia==='TV SHOWS'?isSeries(m):isMovie(m))));
 const pullRefresh=async()=>{
  if(pullLock.current)return;
  const ac=new AbortController();
  pullController.current=ac;pullLock.current=true;setPulling(true);
  try{
   if(q&&sheet?.mode!=='calendar'){
    if(q.length<2)return;
    const result=await searchRemote(q,ac.signal,{seriesOnly:false});
    if(ac.signal.aborted)return;
    if(result.offline)throw new Error('Catalog offline');
    setHits(result.items);setSearchStatus('');
   }else if(sheet?.mode==='calendar'||calendarTab){
    if(wantsAll||traktSession){await Promise.all([calendarMedia!=='MOVIES'?(wantsAll?allReleases:myReleases).reload({keepRows:true}):Promise.resolve(),calendarMedia!=='TV'?(wantsAll?allMovieReleases:myMovieReleases).reload({keepRows:true}):Promise.resolve()]);}
    else await refreshLocalGuides(ac.signal);
   }else if(tab==='Explore'){
    if(exploreMedia==='MOVIES'){const items=await trending('movie',ac.signal);if(!ac.signal.aborted){setMovieLive(items);setMovieDiscoveryError(false);}return;}
    await Promise.all([
     enrich(ac.signal).then(data=>{if(!ac.signal.aborted)setExtras(prev=>({...prev,...data}));}),
     trId&&trending('show',ac.signal).then(items=>{if(!ac.signal.aborted){setLive(items);setShowDiscoveryError(false);}}),
    ]);
   }else if(traktSession){
    if(tab==='Profile'&&showProfile)setProfileRetry(n=>n+1);
    if(syncLock.current||writeLock.current){
     setNotice('Trakt is already updating.');
     return;
    }
    if(!await refreshTrakt(traktSession))throw new Error('Trakt refresh unavailable');
    if(!ac.signal.aborted&&tab==='Home'&&homeCalendar)await myReleases.reload({keepRows:true});
   }else if(tab==='Home'||tab==='Watchlist'){
    await refreshLocalGuides(ac.signal);
   }
  }catch{if(!ac.signal.aborted)setNotice('Couldn’t refresh. Your existing data is still here.');}
  finally{pullController.current=null;pullLock.current=false;setPulling(false);}
 };
 const refreshLocalGuides=async signal=>{
  for(let i=0;i<localQueue.length&&!signal.aborted;i+=4){
   const results=await Promise.allSettled(localQueue.slice(i,i+4).map(async({item})=>[item.key,await fetchEpisodes(item,signal)]));
   if(signal.aborted)return;
   setEpisodeCache(previous=>({...previous,...Object.fromEntries(results.filter(r=>r.status==='fulfilled').map(r=>r.value))}));
   if(results.some(r=>r.status==='rejected'))throw new Error('Episode guide unavailable');
  }
 };
 const refreshControl=Platform.OS!=='web'?<RefreshControl refreshing={pulling} onRefresh={pullRefresh} tintColor={accent} colors={[accent]} progressBackgroundColor={paper}/>:undefined;

 const episodesFor=m=>episodeCache[m.key]??m.starter??[];
 const open=(m)=>{if(!isTrackable(m))return;Keyboard.dismiss();setEpisode(null);setSeason(null);setReveal(false);setSheet(null);setDetail(m);if(isMovie(m))fetchMovieDetails(m).then(info=>{if(info)setDetail(current=>current?.key===m.key?{...m,...info,key:m.key}:current);}).catch(()=>{});};
 const closeSearch=()=>{Keyboard.dismiss();setQuery('');setSearchFocused(false);setSearchOpen(false);};
 const openSearch=()=>{if(iosButtons&&!searchOpen)setSearchOpen(true);else searchInput.current?.focus();};
 const go=(n)=>{if(iosButtons)closeSearch();else{Keyboard.dismiss();setQuery('');}if(n==='Watchlist'&&tab!==n)setWatchState('Up next');setTab(n);};
 const cloudSaved=m=>Object.values(remote?.saved||{}).find(x=>sameTitle(x.item,m));
 const localSaved=m=>Object.values(local.saved).find(x=>sameTitle(x.item,m));
 const isSaved=m=>Boolean(cloudSaved(m)||localSaved(m));
 const syncWrite=async(work,success)=>{
   if(!traktSession||sessionGuard.current!==traktSession)return;
   if(writeLock.current||syncLock.current){setNotice('Trakt is updating. Try again in a moment.');return;}
   writeLock.current=true;setSyncBusy(true);setTraktMessage('');
   try{
    const wrote=await work(traktSession);
    if(wrote){const fresh=await refreshTrakt(traktSession,{afterWrite:true});setNotice(fresh?success:'Saved to Trakt. Refresh to see it here.');}
   }catch(e){
    if(e.status===401)expire(traktSession);
    else {
     const message=e.status?`Trakt returned HTTP ${e.status}. Refresh before retrying.`:e.name==='AbortError'||e instanceof TypeError?'Could not confirm the Trakt change. Refresh before retrying to avoid duplicates.':e.message;
     setTraktMessage(message);setNotice(message);
    }
   }finally{writeLock.current=false;setSyncBusy(false);}
 };
 const labelLocal=(text,unmatched=false)=>setNotice(unmatched?text+' on this device. No Trakt match.':text);
 const log=async(m,e,date=today(),withUndo=false)=>{
   if(withUndo)setWatchUndo(null);
   const storeLocal=(unmatched=false)=>{const id=newId();change({type:'log',item:m,episode:e,date,id});labelLocal(e?`${code(e)} logged`:`${m.title} logged`,unmatched);if(withUndo)setWatchUndo({localId:id});};
   if(!traktSession){storeLocal();return;}
   let undoReceipt=null;
   await syncWrite(async session=>{
    const item=await resolveTitle(session,m);const ep=item&&e?await resolveEpisode(session,item,e):null;
    if(!item||(e&&!ep)){storeLocal(true);return false;}
    const timestamp=watchTimestamp(date,withUndo?new Date(Math.floor(Date.now()/1000)*1000):new Date());
    assertWrite(await session.log(item,ep,timestamp),'history');
    if(withUndo&&(ep?.ids?.trakt||isMovie(item))){
     try{const at=Date.parse(timestamp);const start=new Date(at-1000).toISOString(),end=new Date(at+1000).toISOString();const rows=ep?await session.viewingHistory(1,start,end):await session.movieHistoryAt(start,end);
      const id=exactWatchEventId(rows,(ep??item).ids.trakt,timestamp,ep?'episode':'movie');if(id!=null)undoReceipt={session,id};
     }catch{/* The watch was written; never guess at a remote history ID. */}
    }
    if(local.checkIn&&sameTitle(local.checkIn.item,m)&&epKey(m,local.checkIn.episode)===epKey(m,e))change({type:'clearCheckIn'});
    return true;
   },'Watch synced to Trakt');
   if(undoReceipt&&sessionGuard.current===undoReceipt.session)setWatchUndo(undoReceipt);
 };
 const undoWatch=()=>{
  const receipt=watchUndo;if(!receipt||syncBusy)return;setWatchUndo(null);
  if(receipt.localId){change({type:'removeLog',id:receipt.localId});setNotice('Watch removed');return;}
  if(sessionGuard.current!==receipt.session)return;
  void syncWrite(async session=>{const result=await session.removeWatch(receipt.id);if(!(result?.deleted?.episodes||result?.deleted?.movies))throw new Error('Trakt did not confirm the removal. Refresh before retrying.');clearArchive();return true;},'Watch removed from Trakt');
 };
 const save=m=>{
   const cs=cloudSaved(m),ls=localSaved(m);
   const storeLocal=(unmatched=false)=>{change({type:'save',item:ls?.item||m,at:new Date().toISOString()});labelLocal(ls?'Removed from local Watchlist':'Added to Watchlist',unmatched);};
   if(!traktSession){if(cs&&!ls){setNotice('Connect Trakt in Settings to edit its watchlist.');return;}storeLocal();return;}
   if(ls&&!cs){storeLocal();return;}
   syncWrite(async session=>{
    const item=cs?.item||await resolveTitle(session,m);
    if(!item){storeLocal(true);return false;}
    assertWrite(await (cs?session.removeWatchlist(item):session.addWatchlist(item)),'watchlist');
    if(cs&&ls)change({type:'save',item:ls.item,at:new Date().toISOString()});
    return true;
   },cs?'Removed from Trakt Watchlist':'Added to Trakt Watchlist');
 };
 const ratingKey=(m,e,n)=>n!=null?`${m.key}/season/${n}`:epKey(m,e);
 const displayedRating=(m,e,n)=>{
   const equivalent=remote?.rated?.find(x=>sameTitle(x,m));
   const value=equivalent&&remote.ratings[ratingKey(equivalent,e,n)];
   return value??local.ratings[ratingKey(m,e,n)];
 };
 const rate=(m,e,n,value)=>{
   const storeLocal=(unmatched=false)=>{change({type:'rate',item:m,episode:e,season:n,value});labelLocal('Rating updated',unmatched);};
   if(!traktSession){storeLocal();return;}
   syncWrite(async session=>{
    const item=await resolveTitle(session,m),ep=item&&e?await resolveEpisode(session,item,e):null;
    const seasonRow=item&&n!=null?await session.season(item.ids.trakt,n):null;
    if(!item||(e&&!ep)||(n!=null&&!seasonRow?.ids?.trakt)){storeLocal(true);return false;}
    assertWrite(await session.rate(item,ep,value,seasonRow),'rating');
    return true;
   },value?'Rating synced to Trakt':'Rating removed from Trakt');
 };
 const watch=Object.values(state.saved).sort((a,b)=>sort==='Title A–Z'?a.item.title.localeCompare(b.item.title):b.addedAt.localeCompare(a.addedAt)).map(x=>x.item).filter(m=>isSeries(m)&&canShow(m));
 const next=watch.filter(m=>m.kind==='show').map(m=>({m,...progress(state,m,episodesFor(m))})).filter(x=>x.upcoming).sort((a,b)=>a.upcoming.airdate.localeCompare(b.upcoming.airdate));
 const currentFallback=cloudNext?.session===traktSession&&cloudNext?.key===cloudKey?cloudNext:null;
 const accountRows=currentDirect?.rows?.length?currentDirect.rows:
  (currentDirect?.status==='fallback'||currentDirect?.status==='loading'?currentFallback?.fallback??traktUpNextRows(cloudWave,currentFallback?.entries):[]);
 const nextRows=(fromAccount?accountRows:upNextRows(followedShows,local,episodesFor)).filter(({item})=>canShow(item));
 const nextFor=m=>nextRows.find(x=>sameTitle(x.item,m));
 const waitingFallback=fromAccount&&currentDirect?.status==='fallback';
 const queueLoading=fromAccount?!currentDirect||currentDirect.status==='loading'||(waitingFallback&&(cloudLoading||!remote&&syncBusy||!!remote&&!currentFallback&&!cloudFailed)):(authBusy||upNextLoading);
 const queueFailure=fromAccount?currentDirect?.status==='error'||(waitingFallback&&(cloudFailed||!remote&&!syncBusy&&!!traktMessage)):upNextFailed;
 const queueStatus=()=>{
  const presentation=queuePresentation({rowCount:0,loading:queueLoading,failed:queueFailure,connected:fromAccount,followedCount:followedShows.length});
  if(presentation==='silent')return null;
  if(presentation==='retry')return <Btn text="Retry Up Next" onPress={()=>{if(traktSession&&!remote)refreshTrakt(traktSession);setQueueTry(n=>n+1);}}/>;
  if(presentation==='account-empty')return <Meta>{cloudQueue.length?'Trakt did not report another episode for the shows checked.':'Trakt did not return any started series. Check your Trakt watch history.'}</Meta>;
  if(presentation==='caught-up')return <Meta>You’re caught up on released episodes.</Meta>;
  return <Empty title="Your next episode starts here" copy={canConnect?'Connect Trakt to bring your watch history and next episodes into Traky.':'Save or start watching a series to see what’s next.'} action={canConnect?'Connect Trakt':'Explore'} onPress={()=>canConnect?setSheet({mode:'settings'}):go('Explore')}/>;
 };
 const moreCloud=fromAccount&&Boolean(currentDirect?.rows?.length?currentDirect.hasMore:waitingFallback&&currentFallback?.hasMore);
 const moreQueue=()=>moreCloud?<Btn text="Check more Trakt shows" disabled={queueLoading} onPress={()=>setCloudLimit(x=>x+20)}/>:null;
 const shown=watchState==='Saved'?watch:nextRows.map(x=>x.item).filter(isSeries);
 function WatchRow({m,strict=false}){
   const checked=nextFor(m);
   const progressFromGuide=progress(state,m,episodesFor(m));
   const p=strict&&fromAccount?{...(checked?.computed||{}),next:checked?.episode}: {...progressFromGuide,next:checked?.episode||progressFromGuide.next};
   const disabled=fromAccount&&(syncBusy||queueLoading);
   return <EpisodeCard>
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${m.title}`} onPress={()=>open(m)} style={[s.row,{gap:9}]}>
      <Poster media={m} style={{width:30,height:43,borderRadius:6}}/>
      <View style={{flex:1}}><Txt style={s.watchTitle}>{m.title} <Meta>{m.year}</Meta></Txt>
       <View style={s.progressRail}><View style={[s.progressFill,{width:`${p.total?p.watched*100/p.total:0}%`}]}/></View>
      </View><Meta>{p.total?`${p.watched} / ${p.total}${strict&&fromAccount||episodeCache[m.key]?'':'*'}`:p.next?'Up next':'Series'}</Meta>
    </Pressable>
    <View style={[s.row,{gap:10,marginTop:9}]}>
     <Pressable accessibilityRole="button" accessibilityLabel={p.next?`Open ${p.next.name}`:`View ${m.title}`} style={[s.row,{gap:9,flex:1}]} onPress={()=>{open(m);if(p.next)setEpisode(p.next);}}>
      <Poster media={m} art={p.next?.image} episode={p.next} banner style={{width:91,height:51,borderRadius:8}}/>
      <View style={{flex:1,gap:3}}><Meta>{p.next?code(p.next):episodeCache[m.key]?'UP TO DATE':'EPISODE GUIDE'}</Meta><Txt numberOfLines={2} style={{fontWeight:'700'}}>{p.next?.name||'View episodes'}</Txt></View>
     </Pressable>
     {p.next&&<WatchCircle key={epKey(m,p.next)} disabled={disabled} label={`Mark ${p.next.name} as watched`} onMark={()=>log(m,p.next,today(),true)}/>}
    </View>
   </EpisodeCard>;
 }
 const episodeAirDate=mobileTabScreens(Platform.OS)?episodeAirLabel(episode):'';
 const episodeNotReleased=!!episode?.calendarUpcoming&&(Number.isFinite(episode.releaseAt)?episode.releaseAt>Date.now():episode.airdate>today());
 const targetEpisode=episode;
 const detailEp=detail?episodesFor(detail):[];
 const seasons=[...new Set(detailEp.map(e=>e.season))].sort((a,b)=>a-b);
 const currentSeason=season??seasons[0];
 const historyRows=useMemo(()=>combineWatches(state.log,archive?.log),[state.log,archive]);
 const logs=historyRows.filter(e=>isTrackable(e.item));
 const movieQueue=movieWatchlist(state.saved,state.log,state.cloudWatched);
 const recentMovies=recentMediaWatches('movie',8,historyRows,remote?.movieRecent);
 const recentShows=recentMediaWatches('show',8,historyRows,remote?.episodeRecent);
 const accountWatchTotal=watchTotals?.session===traktSession?watchTotals:null;
 const accountWatches=!!traktSession;
 const localWatchCount=local.log.filter(e=>isSeries(e.item)&&e.episode||isMovie(e.item)).length;
 const localMovieMinutes=movieTotals(null,local.log).minutes,localTvMinutes=localTvWatchMinutes(local.log);
 const watchNumber=accountWatches?(accountWatchTotal?.value?.toLocaleString()??(accountWatchTotal?.unavailable?'—':'…')):localWatchCount.toLocaleString();
 const watchTime=accountWatches?(accountWatchTotal?formatWatchTime(accountWatchTotal.minutes):'…'):formatWatchTime(localMovieMinutes==null||localTvMinutes==null?null:localMovieMinutes+localTvMinutes);
 const noteOf=detail?state.reviews[epKey(detail,targetEpisode)]:null;
 const noteTarget=noteOf;
 const renderTraktSettings=()=><View style={s.settingsCard}>
    <View style={s.settingsAccountTop}>
     <View style={[s.settingsAccountMark,{backgroundColor:traktSession?accent:p.track}]}><Txt accessible={false} style={{fontSize:20,fontWeight:'800',color:traktSession?p.onAccent:p.dim}}>{traktSession?'✓':'○'}</Txt></View>
     <View style={s.settingsRowText}><Txt style={s.settingsAccountName}>Trakt</Txt>
      <Meta style={s.settingsDescription}>{syncBusy?'Updating…':lastSync>0?'Last synced at '+new Date(lastSync).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):traktSession?'Two-way sync enabled':'Connect your account'}</Meta></View>
     <Txt style={[s.settingsStatus,{color:traktSession?accent:p.dim}]}>{traktSession?'Connected':'Not connected'}</Txt>
    </View>
    {!traktSession&&<Meta style={s.settingsAccountHint}>{signingNative?'Connect Trakt to sync watch history, watchlist and ratings both ways while Traky is open. Older local activity won’t be uploaded.':canConnect?'Connect Trakt to sync watch history, watchlist and ratings both ways while this tab is open. Older local activity won’t be uploaded.':web?'Open the private Traky page in your browser to connect your account.':'Trakt isn’t configured for this build.'}</Meta>}
    {!!traktMessage&&<Meta accessibilityRole="alert" style={s.settingsAccountHint}>{traktMessage}</Meta>}
    {canConnect&&!inFrame?(traktSession?<View style={s.settingsAccountActions}>
      <Pressable accessibilityRole="button" accessibilityLabel="Refresh Trakt" accessibilityState={{disabled:syncBusy}} disabled={syncBusy} onPress={()=>{clearArchive();refreshTrakt(traktSession);}} style={({pressed})=>[s.settingsAccountAction,pressed&&s.pressed,syncBusy&&{opacity:.45}]}><Txt style={s.settingsLabel}>REFRESH</Txt></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Disconnect" accessibilityState={{disabled:syncBusy}} disabled={syncBusy} onPress={()=>disconnectTrakt(traktSession)} style={({pressed})=>[s.settingsAccountAction,s.settingsActionDivider,pressed&&s.pressed,syncBusy&&{opacity:.45}]}><Txt style={[s.settingsLabel,{color:p.dim}]}>DISCONNECT</Txt></Pressable>
     </View>:<Btn text={authBusy?'Connecting…':'Connect Trakt'} primary disabled={authBusy} style={s.settingsConnect} onPress={connectTrakt}/>):canOpenBrowser?<Btn text="Open Traky in browser" primary style={s.settingsConnect} onPress={()=>Linking.openURL(accountLink)}/>:<Meta style={s.settingsAccountHint}>Trakt sign-in is unavailable in this browser. Use Safari or Chrome with JavaScript and session storage enabled.</Meta>}
   </View>;
 const countsForCalendar=item=>calendarWatchProgress(
   fromAccount?nextFor(item)?.computed:null,
   episodeCache[item.key]?progress(state,item,episodeCache[item.key]):null,
 );
 const upcomingCalendarRow=({key,item,episode,date,releaseAt,airtime,countdown},featuredLayout)=>{
  if(isMovie(item))return <MovieRow key={key} item={item} caption={'Movie release · '+date} countdown={countdown} onPress={()=>open(item)}/>;
  const onEpisode=()=>{open(item);setEpisode({...episode,calendarUpcoming:true,releaseAt});};
  return featuredLayout?
   <CalendarEpisodeRow key={key} item={item} episode={episode} date={date} airtime={airtime} counts={countsForCalendar(item)} countdown={countdown}
    onShow={()=>open(item)} onEpisode={onEpisode}/>:
   <MediaRow episodeCard key={key} item={item} caption={`${date} · ${code(episode)} · ${episode.name}`} badge={<AirtimeChip time={airtime}/>} onPress={onEpisode} trailing={<CountdownBadge countdown={countdown}/>}/>;
 };
 const renderWatchHistory=(featuredLayout=false)=><><SectionHeading>WATCH HISTORY</SectionHeading>
   {logs.length?logs.map(e=>{
    const onEpisode=()=>{open(e.item);if(e.episode)setEpisode(e.episode);};
    const trailing=e.id.startsWith('trakt-log:')?(traktSession?
     <Btn text="Remove" label={`Remove Trakt watch of ${e.item.title}`} disabled={syncBusy} onPress={()=>setSheet({mode:'removeTraktWatch',row:e})}/>:<Meta>Trakt</Meta>):
     <Btn text="Undo" label={`Remove watch of ${e.item.title}`} onPress={()=>{change({type:'removeLog',id:e.id});setNotice('Watch removed');}}/>;
    return featuredLayout?
     <CalendarEpisodeRow key={e.id} item={e.item} episode={e.episode} date={`Watched ${e.day}`} counts={countsForCalendar(e.item)}
      onShow={()=>open(e.item)} onEpisode={onEpisode} trailing={trailing}/>:
     <MediaRow episodeCard key={e.id} item={e.item} onPress={onEpisode} caption={`${e.day}${e.episode?' · '+code(e.episode):' · Movie'}`} trailing={trailing}/>;
   }):<Meta>No watches logged yet.</Meta>}
   {traktSession&&remote&&remote.log.length>0&&<View style={featuredLayout?s.note:s.profileHistoryFooter}>
    {!!historyError&&<Txt accessibilityRole="alert">{historyError}</Txt>}
    {archive?.complete?<Meta>End of Trakt watch history.</Meta>:<Btn text={historyBusy?'Loading older watches…':'Load older watches'} style={!featuredLayout&&s.outlinedTile} disabled={historyBusy||syncBusy} onPress={loadOlder}/>}
   </View>}</>;
 const renderCalendar=(showScope=true)=>{
   const all=showScope&&calendarView==='All shows',localCalendar=!all&&!traktSession;
   const result=all?allReleases:myReleases;
   const content=localCalendar?next.map(({m,upcoming})=>({key:`${m.key}/${upcoming.season}/${upcoming.number}`,item:m,episode:upcoming})):
   result.rows.filter(({item})=>canShow(item));
  const movieResult=all?allMovieReleases:myMovieReleases;
  const localMovies=Object.values(state.saved).filter(r=>isMovie(r.item)&&r.item.released).map(({item})=>({key:item.key,item,releaseDate:item.released}));
  const movieContent=localCalendar?localMovies:movieResult.rows;
  const rows=[...(calendarMedia!=='MOVIES'?content:[]),...(calendarMedia!=='TV'?movieContent:[])];
  const {groups,total}=groupCalendarEpisodes(rows,new Date(calendarNow),calendarLimit);
  const loading=(calendarMedia!=='MOVIES'&&(localCalendar?upNextLoading:result.loading))||(calendarMedia!=='TV'&&!localCalendar&&movieResult.loading);
  const calendarError=!localCalendar&&((calendarMedia!=='MOVIES'&&result.error)||(calendarMedia!=='TV'&&movieResult.error));
   return <>{showScope&&<Head>Calendar</Head>}
    {showScope&&<Choices values={['My shows','All shows']} active={calendarView} set={setCalendarView}/>}
    <MediaSegment values={['ALL','TV','MOVIES']} selected={calendarMedia} onSelect={setCalendarMedia}/>
    <MediaTransition selected={calendarMedia}>
    {!!calendarError&&total>0&&<Meta>Some releases couldn’t refresh. Pull down to retry.</Meta>}
    {showScope&&<Meta>{all?`All releases in the next ${globalDays} days.`:traktSession?`Trakt release dates for your watched and saved titles over the next ${personalDays} days.`:'Release dates already available for your saved shows. Connect Trakt for your full calendar.'}</Meta>}
    {loading&&!total?null:
     calendarError&&!total?<><Txt accessibilityRole="alert">{calendarError}</Txt><Btn text="Refresh calendar" onPress={()=>setCalendarRetry(n=>n+1)}/></>:
      groups.length?<>{groups.map(group=><View key={group.key} style={s.calendarSection}>
       <SectionHeading>{group.label}</SectionHeading>
       {group.rows.map(row=>upcomingCalendarRow(row,!showScope))}
      </View>)}{total>calendarLimit&&<Btn text="Show more releases" onPress={()=>setCalendarLimit(n=>n+40)}/>}</>:
     <Empty title="No upcoming releases found" copy={localCalendar?'Connect Trakt to load your personal release schedule.':all?`No releases were returned for the next ${globalDays} days.`:`None of your selected titles have a listed release in the next ${personalDays} days.`} action={localCalendar?'Trakt settings':!showScope||all?undefined:'Browse all releases'} onPress={()=>{if(localCalendar)setSheet({mode:'settings'});else setCalendarView('All shows');}}/>}
    </MediaTransition>
   </>;
 };
 const showCalendar=()=>{
  setCalendarView('My shows');
  if(mobileTabScreens(Platform.OS))go('Watchlist');
  else setSheet({mode:'calendar'});
 };
 const renderSheet=()=>{
  if(!sheet)return null;
  const list=sheet.listId?state.lists.find(l=>l.id===sheet.listId):null;
  const close=()=>{setSheet(null);Keyboard.dismiss();};
  if(sheet.mode==='stats')return <ViewingStats session={traktSession} account={accountWatchTotal} local={local} onOpen={open} onRetryAccount={()=>setWatchTotalsRetry(n=>n+1)}/>;
  if(sheet.mode==='calendar')return renderCalendar();
  if(sheet.mode==='queue')return <><Head>Up next</Head>{nextRows.length?nextRows.map(({item})=><WatchRow key={item.key} m={item} strict/>):queueStatus()}{moreQueue()}</>;
  if(sheet.mode==='log')return <><Head>Log a watch</Head><Meta>{sheet.ep?code(sheet.ep)+' · '+sheet.ep.name:sheet.item.title}</Meta><TextInput value={watchedDay} accessibilityLabel="Watch date" onChangeText={setWatchedDay} placeholder="YYYY-MM-DD" autoCapitalize="none" maxLength={10} style={s.input}/><Meta>{traktSession?'Matched titles are logged in Trakt. Previous watches are kept.':'Use YYYY-MM-DD. Previous watches are kept.'}</Meta><Btn text="Save watch" primary disabled={!validDay(watchedDay)||watchedDay>today()||!!(isMovie(sheet.item)&&sheet.item.released&&sheet.item.released>watchedDay)} onPress={()=>{log(sheet.item,sheet.ep,watchedDay);close();}}/></>;
  if(sheet.mode==='removeTraktWatch')return <><Head>Remove this Trakt watch?</Head><Meta>{sheet.row.item.title} · {sheet.row.day}. This removes only this watch event from Trakt.</Meta><Btn text="Remove from Trakt" primary onPress={()=>{const row=sheet.row;close();if(traktSession)syncWrite(async session=>{assertWrite(await session.removeWatch(Number(row.id.slice('trakt-log:'.length))),'remove');clearArchive();return true;},'Watch removed from Trakt');}}/><Btn text="Cancel" onPress={close}/></>;
  if(sheet.mode==='review')return <><Head>Private review</Head><Meta>Saved on this device. Nothing is posted.</Meta><TextInput multiline maxLength={1500} value={review} accessibilityLabel="Review text" onChangeText={setReview} placeholder="What did you think?" style={[s.input,{height:115,textAlignVertical:'top'}]}/><Chip label="Contains spoilers" selected={spoiler} onPress={()=>setSpoiler(!spoiler)}/><Btn text="Save review" primary onPress={()=>{change({type:'note',item:sheet.item,episode:sheet.ep,text:review,spoiler});close();setNotice('Review saved on this device');}}/></>;
  if(sheet.mode==='rating')return <><Head>{sheet.season!=null?`Rate Season ${sheet.season}`:'Your rating'}</Head><Meta>{traktSession?'Changes go to Trakt for matched titles.':'Saved on this device, not posted to Trakt.'}</Meta><View style={s.ratingGrid}>{[1,2,3,4,5,6,7,8,9,10].map(v=><Chip key={v} label={String(v)} selected={displayedRating(sheet.item,sheet.ep,sheet.season)===v} onPress={()=>{rate(sheet.item,sheet.ep,sheet.season,v);close();}}/>)}</View><Btn text="Clear rating" onPress={()=>{rate(sheet.item,sheet.ep,sheet.season,0);close();}}/></>;
  if(sheet.mode==='newList')return <><Head>New list</Head><TextInput accessibilityLabel="List name" value={field} onChangeText={setField} placeholder="e.g. Weekend queue" style={s.input}/><Btn text="Create list" primary disabled={!field.trim()||state.lists.some(x=>x.name.toLowerCase()===field.trim().toLowerCase())} onPress={()=>{const id=newId();change({type:'makeList',name:field,id});setSheet(sheet.item?{mode:'pickList',item:sheet.item}:{mode:'list',listId:id});}}/></>;
  if(sheet.mode==='pickList')return <><Head>Add to list</Head>{state.lists.map(l=><Btn key={l.id} menuCase={false} text={(l.entries.some(x=>x.key===sheet.item.key)?'✓  ':'')+l.name} onPress={()=>{change({type:'listItem',id:l.id,item:sheet.item});close();setNotice('List updated');}}/>)}<Btn text="Create a list" primary onPress={()=>{setField('');setSheet({mode:'newList',item:sheet.item});}}/></>;
  if(sheet.mode==='list'&&list)return <><Head>{list.name}</Head>{list.entries.some(isTrackable)?list.entries.filter(isTrackable).map(m=><MediaRow key={m.key} item={m} onPress={()=>open(m)} trailing={<Btn text="Remove" label={`Remove ${m.title} from list`} onPress={()=>change({type:'listItem',id:list.id,item:m})}/>}/>):<Empty title="List is empty" copy="Open a title and use Add to list." action="Explore" onPress={()=>{close();go('Explore');}}/>}</>;
  if(sheet.mode==='showPreferences')return <><Head>Hidden and dropped shows</Head><Meta>These choices are saved on this device. Your watch history stays unchanged.</Meta>
   {scopedShowPreferences.length?scopedShowPreferences.map(({item,status})=><MediaRow item={item} key={item.key} caption={status==='hidden'?'Hidden':'Dropped'} onPress={()=>open(item)}
    trailing={<Btn text={status==='hidden'?'Unhide':'Resume'} label={`${status==='hidden'?'Unhide':'Resume'} ${item.title}`} onPress={()=>updateShowPreference(item,null)}/>}/>):<Meta>No hidden or dropped shows.</Meta>}
   <Btn text="Back to settings" onPress={()=>setSheet({mode:'settings'})}/>
  </>;
  if(sheet.mode==='settings')return <>
   <SettingsSection title="ACCOUNT">{renderTraktSettings()}</SettingsSection>
   <SettingsSection title="APPEARANCE">
    <View style={[s.settingsCard,s.settingsThemeGrid]}>
     {themeChoices.map(choice=>{
      const chosen=mode===choice.value;
      return <Pressable key={choice.value} accessibilityRole="radio" accessibilityLabel={choice.label} accessibilityState={{checked:chosen,disabled:!themeReady}} disabled={!themeReady}
       onPress={()=>changeTheme(choice.value)} style={({pressed})=>[s.settingsThemeTile,chosen&&{borderColor:accent,borderWidth:2},pressed&&s.pressed]}>
       <View style={[s.settingsThemeSwatch,{backgroundColor:palettes[choice.value].paper}]}/>
       {chosen&&<View style={[s.settingsThemeCheck,{backgroundColor:accent}]}><Txt accessible={false} style={{color:p.onAccent,fontWeight:'800',fontSize:12}}>✓</Txt></View>}
       <Txt style={s.settingsThemeLabel} numberOfLines={2}>{menuLabel(choice.label)}</Txt>
      </Pressable>;
     })}
    </View>
   </SettingsSection>
   <SettingsSection title="PREFERENCES">
    <View style={s.settingsCard}>
     <SettingsRow icon="profile" label="PROFILE PHOTO & BIO" trailing={<Switch accessibilityLabel="Show profile photo and bio" value={showProfile} onValueChange={changeProfileDisplay} disabled={!profileReady} trackColor={{false:p.switchOff,true:accent}} thumbColor={mode!=='light'?p.onAccent:undefined} ios_backgroundColor={p.switchOff}/>}/>
     {mobileTabScreens(Platform.OS)&&<SettingsRow divider icon="hidden" label="HIDDEN & DROPPED SHOWS" accessibilityLabel="Hidden and dropped shows" onPress={()=>setSheet({mode:'showPreferences'})}/>}
    </View>
   </SettingsSection>
   {mobileTabScreens(Platform.OS)&&<SettingsSection title="NOTIFICATIONS">
    <View style={s.settingsCard}>
     <SettingsRow icon="bell" label="NEW EPISODE ALERTS" description={traktSession?'At scheduled airtime':'Connect Trakt to enable alerts'} trailing={<Switch accessibilityLabel="New episode alerts" value={episodeAlerts.enabled} onValueChange={episodeAlerts.change} disabled={!episodeAlerts.ready||(!traktSession&&!episodeAlerts.enabled)} trackColor={{false:p.switchOff,true:accent}} ios_backgroundColor={p.switchOff}/>}/>
     {episodeAlerts.blocked&&<Btn text="Open device settings" style={s.settingsConnect} onPress={episodeAlerts.openSettings}/>}
     {announcements.available&&<>
      <SettingsRow divider icon="bell" label="TRAKY ANNOUNCEMENTS" description={announcements.pending?(announcements.enabled?'Enabling when connected…':'Disabling when connected…'):'App updates and service announcements'} trailing={<Switch accessibilityLabel="Traky announcements" value={announcements.enabled} onValueChange={announcements.change} disabled={!announcements.ready} trackColor={{false:p.switchOff,true:accent}} ios_backgroundColor={p.switchOff}/>}/>
      {announcements.failed&&<Btn text="Retry announcements" style={s.settingsConnect} onPress={announcements.retry}/>}
      {(announcements.blocked||announcements.pending&&!announcements.enabled)&&<Btn text="Notification settings" style={s.settingsConnect} onPress={announcements.openSettings}/>}
     </>}
    </View>
    <Meta>Open Traky regularly to keep the alert schedule current.</Meta>
   </SettingsSection>}
   <SettingsSection title="ABOUT TRAKY">
    <View style={s.settingsCard}>
     <SettingsRow icon="tv" label="TV DATA & CREDITS" accessibilityLabel="TV data by TVmaze (CC BY-SA)" onPress={()=>Linking.openURL('https://www.tvmaze.com/api#licensing')}/>
     <SettingsRow divider icon="layers" label="TRAKT API" accessibilityLabel="Trakt APIs and developer setup" onPress={()=>Linking.openURL('https://developer.trakt.tv/docs/authentication-oauth')}/>
     <SettingsRow divider icon="info" label="VERSION" value={appConfig.expo.version}/>
     <SettingsRow divider icon="code" label="DEVELOPER" value="AnalogCadence"/>
    </View>
    <Meta>Trakt is optional. While connected, new changes to matched titles sync automatically. Older local activity and private reviews stay on this device. Traky uses Trakt but is not endorsed or certified by Trakt.</Meta>
   </SettingsSection>
  </>;
  return null;
 };
 function body(){
  if(q)return <><View style={s.space}><Head>SEARCH</Head><Meta>{result.length} matches</Meta></View><MediaSegment values={['ALL','TV SHOWS','MOVIES']} selected={searchMedia} onSelect={setSearchMedia}/><MediaTransition selected={searchMedia}>{!!searchStatus&&<Meta>{searchStatus}</Meta>}
    {result.length?result.map(m=><MediaRow key={m.key} item={m} caption={isMovie(m)?movieCaption(m):undefined} onPress={()=>open(m)} trailing={<Btn text={isSaved(m)?'✓':'+'} label={isSaved(m)?`Remove ${m.title} from watchlist`:`Save ${m.title}`} onPress={()=>save(m)} style={s.tick}/>}/>):<Empty title="No matches yet" copy="Try a different spelling or search for another show or movie."/>}
    </MediaTransition></>;
  if(iosButtons&&searchOpen)return <Empty title="Search TV & movies" copy="Type a title to get started."/>;
  if(tab==='Explore')return <>{!iosButtons&&<Head>EXPLORE</Head>}
    <MediaSegment selected={exploreMedia} onSelect={setExploreMedia}/>
    <MediaTransition selected={exploreMedia}>{exploreMedia==='MOVIES'?<><MediaRail outlined title={movieLive.length?'Trending Movies':'Discover Movies'} items={merge(movieLive.length?movieLive:catalog.filter(isMovie)).slice(0,18)} open={open} onSave={save} isSaved={isSaved} columns={explorePosterColumns(Platform.OS,posterColumns)}/>{movieDiscoveryError&&<Btn text="Retry movies" onPress={()=>setMovieRetry(n=>n+1)}/>}</>:<>
    <MediaRail outlined title={live.length?'Trending Shows':'Discover Shows'} items={browse} open={open} columns={explorePosterColumns(Platform.OS,posterColumns)}/>
    {showDiscoveryError&&<Btn text="Retry shows" style={s.outlinedTile} onPress={()=>setShowRetry(n=>n+1)}/>}</>}</MediaTransition>
    </>;
  if(calendarTab)return renderCalendar(false);
  if(tab==='Watchlist')return <><View style={s.space}><Head>WATCHLIST</Head><Btn text={sort==='Title A–Z'?'A–Z':'↕  Sort'} label="Change watchlist sorting" onPress={()=>setSort(sort==='Title A–Z'?'Recently added':'Title A–Z')}/></View>
   <Btn text="▣  See upcoming episodes  →" onPress={()=>setSheet({mode:'calendar'})}/>
   <Choices values={['Up next','Saved']} active={watchState} set={setWatchState}/>
   {shown.length?shown.map(m=><WatchRow key={m.key} m={m} strict={watchState==='Up next'||fromAccount}/>):watchState==='Up next'?queueStatus():<Empty title="Your queue is empty" copy="Save a TV show from Explore to track what you want to watch." action="Find something to watch" onPress={()=>go('Explore')}/>}
   {watchState==='Up next'&&moreQueue()}
   {shown.some(m=>m.kind==='show'&&!episodeCache[m.key])&&<Meta>* Starter episodes until the full guide loads.</Meta>}</>;
  if(tab==='Home'){
   if(homeMedia==='MOVIES')return <>{!iosButtons&&<Head>HOME</Head>}<MediaSegment selected={homeMedia} onSelect={setHomeMedia}/><MediaTransition selected={homeMedia}><Head>WATCHLIST</Head>{movieQueue.length?movieQueue.map(item=><MovieRow key={item.key} item={item} onPress={()=>open(item)} trailing={<WatchCircle disabled={syncBusy||!!(item.released&&item.released>today())} label={'Mark '+item.title+' as watched'} onMark={()=>log(item,null,today(),true)}/>}/>):fromAccount&&!remote&&syncBusy?null:<Empty title="Your movie watchlist is empty" copy="Save movies from Explore or Search." action="Explore movies" onPress={()=>{setExploreMedia('MOVIES');go('Explore');}}/>}<SectionHeading>RECENTLY WATCHED</SectionHeading>{recentMovies.length?recentMovies.map(row=><MovieRow key={row.id} item={row.item} caption={row.day+' · Watched'} onPress={()=>open(row.item)} trailing={<Txt style={{color:accent,fontSize:24}}>✓</Txt>}/>) :<Meta>No movies logged yet.</Meta>}</MediaTransition></>;
   const checkIn=<>
   {isSeries(state.checkIn?.item)&&canShow(state.checkIn.item)&&<EpisodeCard><Meta>NOW WATCHING ON THIS DEVICE</Meta><HeadText title={state.checkIn.item.title}/><Meta>{state.checkIn.episode?.name||'Episode'} · Local check-in</Meta><View style={[s.row,{gap:8}]}><Btn text="Log as watched" onPress={()=>log(state.checkIn.item,state.checkIn.episode)}/><Btn text="End check-in" onPress={()=>change({type:'clearCheckIn'})}/></View></EpisodeCard>}
</>;
   const queue=<>
   {(nextRows.length>5||moreCloud)&&<View style={{alignItems:"flex-end"}}><Btn text="See all" label="See all Up Next episodes" onPress={()=>{if(mobileTabScreens(Platform.OS))setSheet({mode:'queue'});else{setWatchState('Up next');go('Watchlist');}}}/></View>}
   {nextRows.length?nextRows.slice(0,5).map(({item})=><WatchRow key={item.key} m={item} strict/>):queueStatus()}
   {fromAccount&&nextRows.length>0&&queueFailure&&<Btn text="Retry missing shows" onPress={()=>setQueueTry(n=>n+1)}/>}
</>;
   const upcoming=<>
   <View style={s.space}><Head>Upcoming episodes</Head><Btn text="Calendar" label="Open the full release calendar" onPress={showCalendar}/></View>
   {traktSession?(myReleases.loading&&!myReleases.rows.length?null:
    myReleases.error?<><Meta accessibilityRole="alert">{myReleases.error}</Meta><Btn text="Retry calendar" onPress={()=>setCalendarRetry(n=>n+1)}/></>:
    myReleases.rows.length?myReleases.rows.slice(0,4).map(({key,at,item,episode})=><MediaRow episodeCard key={key} item={item} caption={`${Number.isFinite(at)?displayRelease(at):episode.airdate+' · TIME TBA'} · ${code(episode)} · ${episode.name}`} onPress={()=>{open(item);setEpisode(episode);}}/>):
    <Meta>No scheduled releases for your Trakt shows in the next {personalDays} days.</Meta>):
    next.length?next.slice(0,4).map(({m,upcoming})=><MediaRow episodeCard key={m.key} item={m} caption={`${upcoming.airdate} · ${code(upcoming)} · ${upcoming.name}`} onPress={()=>{open(m);setEpisode(upcoming);}}/>):
    upNextLoading?null:<Meta>No scheduled releases found for your saved shows.</Meta>}
</>;
   const recent=<>
   <SectionHeading>RECENTLY WATCHED</SectionHeading>{recentShows.length?recentShows.map(e=><MovieRow item={e.item} key={e.id} onPress={()=>{open(e.item);setEpisode(e.episode);}} caption={`${code(e.episode)} · ${e.episode.name||'Episode'} · ${e.day}`} trailing={<Txt style={{color:accent,fontSize:24}}>✓</Txt>}/>):fromAccount&&!remote&&syncBusy?null:<Meta>No TV episodes logged yet.</Meta>}</>;
   return <>{!iosButtons&&<Head>HOME</Head>}<MediaSegment selected={homeMedia} onSelect={setHomeMedia}/><MediaTransition selected={homeMedia}>{checkIn}{compactHome&&!twoPane?<>{queue}{recent}</>:twoPane?
     <View style={s.tabletColumns}>
      <View style={[s.tabletSection,s.tabletMain]}><Head>Continue watching</Head>{queue}</View>
      <View style={s.tabletAside}><View style={s.tabletSection}>{upcoming}</View><View style={s.tabletSection}>{recent}</View></View>
     </View>:<>{queue}{upcoming}{recent}</>}</MediaTransition></>;
  }
  return <>{!profileHeader&&<View style={s.space}><Head>PROFILE</Head><Btn text="Settings" style={s.outlinedTile} onPress={()=>setSheet({mode:'settings'})}/></View>}
   {showProfile&&<View style={s.profileCard}>
    {!traktSession?<Meta>Connect Trakt in Settings to show your photo and bio.</Meta>:
     !visibleProfile||visibleProfile.status==='loading'?<Meta>Loading your Trakt profile…</Meta>:
     visibleProfile.status==='error'?<><Meta>Couldn’t load your Trakt profile.</Meta><Btn text="Retry profile" style={s.outlinedTile} onPress={()=>setProfileRetry(n=>n+1)}/></>:
     <View style={s.profileIdentity}>
      {visibleProfile.avatar&&brokenAvatar!==visibleProfile.avatar?
       <Image accessibilityLabel="Trakt profile photo" source={{uri:visibleProfile.avatar}} onError={()=>setBrokenAvatar(visibleProfile.avatar)} style={s.profileAvatar}/>:
       <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.profileAvatar,s.profileAvatarFallback]}>
        <View style={s.profileAvatarHead}/><View style={s.profileAvatarShoulders}/>
       </View>}
      <View style={s.profileText}>
       {!!visibleProfile.name&&<Txt accessibilityRole="header" style={s.profileName}>{visibleProfile.name}</Txt>}
       <Meta style={s.profileBio}>{visibleProfile.bio||'No bio on Trakt yet.'}</Meta>
      </View>
     </View>}
   </View>}
   <View style={s.stats}><StatValue value={watchNumber} label="WATCHED"/><StatValue value={watchTime} label="WATCH TIME"/>
    <Pressable accessibilityRole="button" accessibilityLabel="Stats" onPress={()=>setSheet({mode:'stats'})} style={({pressed})=>[s.stat,{justifyContent:'center'},pressed&&s.pressed]}><Txt style={[s.statValue,{color:accent}]} accessibilityElementsHidden>↗</Txt><Meta style={s.statLabel}>STATS</Meta></Pressable>
   </View>
   {accountWatches&&accountWatchTotal?.unavailable&&<Btn text="Retry Trakt watch stats" style={s.outlinedTile} onPress={()=>setWatchTotalsRetry(n=>n+1)}/>}
   {renderWatchHistory()}</>;
 }
 const openReview=(m,e)=>{const r=state.reviews[epKey(m,e)];setReview(r?.text||'');setSpoiler(r?.spoiler||false);setReveal(false);setSheet({mode:'review',item:m,ep:e});};
 const overlay=startupReady?(sheet||detail):null;
 const useDetailMenu=Platform.OS==='ios'&&!!detail&&!sheet;
 const detailPreference=detail&&!episode&&!sheet?showPreference(scopedShowPreferences,detail):null;
 const groups=useDetailMenu?detailMenuGroups({episode:!!episode,notReleased:episodeNotReleased,
  saved:!episode&&isSaved(detail),rating:displayedRating(detail,episode),preference:detailPreference,
  movie:isMovie(detail),hasSeason:detail.kind==='show'&&currentSeason!=null,castVisible,hasSource:!!detail.url}):[];
 const toggleCast=async()=>{
  if(castVisible){setCastVisible(false);return;}
  setCastVisible(true);
  const key=detail.key;
  try{const result=await fetchCast(detail);setCast(result.map(x=>({...x,mediaKey:key})));}catch{setCast([]);}
 };
 const preferenceAction=(target)=>{
  if(detailPreference===target){updateShowPreference(detail,null);return;}
  const hidden=target==='hidden';
  const label=hidden?'Hide show':'Drop show';
  Alert.alert(label+'?',hidden?'Hides this show on this device from Explore, Search, Up Next and Calendar. Watch history is kept.':'Removes this show from Up Next and Calendar on this device. Watch history is kept.',[
   {text:'Cancel',style:'cancel'},{text:label,onPress:()=>updateShowPreference(detail,target)},
  ]);
 };
 const detailAction=id=>{
  if(!useDetailMenu)return;
  switch(id){
   case 'watchlist':return save(detail);
   case 'list':return setSheet({mode:'pickList',item:detail});
   case 'log':
    if((!episode&&!isMovie(detail))||episodeNotReleased||(detail.released&&detail.released>today()))return;
    setWatchedDay(today());return setSheet({mode:'log',item:detail,ep:episode});
   case 'checkIn':
    if(!episode||episodeNotReleased)return;
    change({type:'checkIn',item:detail,episode,at:new Date().toISOString()});setDetail(null);setEpisode(null);return go('Home');
   case 'rating':return setSheet({mode:'rating',item:detail,ep:episode});
   case 'seasonRating':return setSheet({mode:'rating',item:detail,season:currentSeason});
   case 'review':return openReview(detail,episode);
   case 'share':return share(detail,episode?.name||'').then(ok=>setNotice(ok?'Share prepared':'Sharing unavailable'));
   case 'where':return Linking.openURL(`https://www.justwatch.com/in/search?q=${encodeURIComponent(detail.title)}`).catch(()=>setNotice('Could not open JustWatch'));
   case 'trakt':return Linking.openURL(`https://trakt.tv/search?query=${encodeURIComponent(detail.title)}`).catch(()=>setNotice('Could not open Trakt'));
   case 'cast':return toggleCast();
   case 'source':return Linking.openURL(searchLink(detail)).catch(()=>setNotice('Could not open source'));
   case 'drop':return preferenceAction('dropped');
   case 'hide':return preferenceAction('hidden');
  }
 };
 return <Theme.Provider value={theme}><LinearGradient colors={p.header} style={s.root}>
   <StatusBar barStyle="light-content" translucent={false} backgroundColor={p.header[0]}/>
   <ScreenInsets style={s.root} letTabBarHandleBottom>
    <View style={[s.frame,frameSize]}>
     <View style={s.header}>
      {iosButtons&&!searchOpen?<Txt accessibilityRole="header" style={s.tabHeaderTitle}>{menuLabel(tabLabel(Platform.OS,tab))}</Txt>:(
      <View style={s.searchBox}><Txt style={{fontSize:25,color:p.headerText,lineHeight:30}}>⌕</Txt><TextInput ref={searchInput} autoFocus={iosButtons&&searchOpen} onFocus={()=>setSearchFocused(true)} onBlur={()=>setSearchFocused(false)} accessibilityLabel="Search TV shows and movies" value={query} onChangeText={setQuery} placeholder={compactHome?"Search":"Search TV shows & movies"} placeholderTextColor={p.headerPlaceholder} style={s.search} returnKeyType="search" autoCorrect={false} autoCapitalize="none"/>{!!q&&<Pressable style={iosButtons?s.iosHeaderButton:null} accessibilityRole="button" accessibilityLabel="Clear search" onPress={()=>setQuery('')}><Txt style={{color:'#fff',fontSize:23}}>×</Txt></Pressable>}{iosButtons&&<Pressable hitSlop={8} style={s.searchCancel} accessibilityRole="button" accessibilityLabel="Cancel search" onPress={closeSearch}><Txt style={s.searchCancelText}>CANCEL</Txt></Pressable>}</View>
      )}
      {profileHeader&&<Btn text="Settings" style={[s.outlinedTile,s.profileSettings]} onPress={()=>setSheet({mode:'settings'})}/>}
      {!compactHome&&<Pressable style={s.round} accessibilityRole="button" accessibilityLabel="Settings" onPress={()=>setSheet({mode:'settings'})}><Txt style={s.whiteIcon}>⚙</Txt></Pressable>}
     </View>
     <View style={s.surface}>
      <TabShell tabs={tabs} selected={searchPageActive?null:tab} onSelect={go} paper={paper} accent={accent} mode={mode} contentKey={searchPageActive?'search':tab}
       searchFocused={searchFocused} searchActive={searchFocused||searchPageActive} onSearch={openSearch}
       renderContent={(bottom=0,onScroll)=><ScrollView key={searchPageActive?'search':tab} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
         onScroll={onScroll} scrollEventThrottle={onScroll?16:undefined}
         alwaysBounceVertical={Platform.OS==='ios'} refreshControl={!startupReady||sheet?.mode==='calendar'?undefined:refreshControl}
         style={s.root} contentContainerStyle={[s.contents,tablet&&s.tabletContents,profileHeader&&s.profileContents,bottom>0&&{paddingBottom:bottom}]}>
          {startupReady&&storageWarning&&<Meta>Local storage is unavailable. New changes might not persist.</Meta>}{startupReady?body():null}
        </ScrollView>}
       dock={
       <View style={s.dock}><View style={[s.dockItems,tablet&&s.tabletDock]}>{tabs.map(([name,icon])=><Pressable accessibilityRole="tab" accessibilityLabel={tabLabel(Platform.OS,name)} accessibilityState={{selected:!searchPageActive&&tab===name}} onPress={()=>go(name)} key={name} style={s.tab}>
        {icon==='play'&&Platform.OS!=='ios'?<View style={[s.triangle,{borderLeftColor:!searchPageActive&&tab===name?p.tabActive:p.tabInactive,marginVertical:4}]}/>:<Txt style={[s.tabIcon,!searchPageActive&&tab===name&&s.active]}>{icon==='play'?'▣':icon}</Txt>}<Meta style={!searchPageActive&&tab===name?s.active:null}>{menuLabel(tabLabel(Platform.OS,name))}</Meta>
       </Pressable>)}{iosButtons&&<Pressable accessibilityRole="tab" accessibilityLabel="Search" accessibilityState={{selected:searchPageActive}} onPress={openSearch} style={s.tab}><Txt style={[s.tabIcon,searchPageActive&&s.active]}>⌕</Txt><Meta style={searchPageActive&&s.active}>SEARCH</Meta></Pressable>}</View></View>
      }/>
     </View>
    </View>
   </ScreenInsets>
   {watchUndo&&!overlay?<View style={[s.toast,s.undoToast]}><Txt style={{color:'#fff'}}>Marked watched</Txt><Pressable disabled={syncBusy} accessibilityRole="button" accessibilityLabel="Undo mark as watched" onPress={undoWatch} hitSlop={10}><Txt style={{color:accent,fontWeight:'750'}}>UNDO</Txt></Pressable></View>:!!notice&&!overlay&&<View accessibilityRole="alert" style={s.toast}><Txt style={{color:'#fff'}}>{notice}</Txt></View>}
   <Modal visible={!!overlay} presentationStyle="fullScreen" statusBarTranslucent={Platform.OS==='android'} navigationBarTranslucent={Platform.OS==='android'} animationType="fade" onRequestClose={()=>{if(sheet){if(sheet.mode==='showPreferences')setSheet({mode:'settings'});else setSheet(null);}else if(episode)setEpisode(null);else setDetail(null);}}>
    <ModalInsets style={s.modal}><View style={[s.frame,width>760&&{maxWidth:700}]}>{sheet?.mode==='settings'?<View style={s.settingsHeader}>
     <Txt accessibilityRole="header" style={s.settingsTitle}>SETTINGS</Txt><Pressable accessibilityRole="button" accessibilityLabel="Close settings" onPress={()=>setSheet(null)} style={({pressed})=>[s.settingsClose,pressed&&s.pressed]}><Txt accessible={false} style={s.settingsCloseText}>×</Txt></Pressable>
    </View>:<View style={[s.space,s.modalBar]}>
     <Btn text="‹  Back" label="Back" onPress={()=>{if(sheet){if(sheet.mode==='showPreferences')setSheet({mode:'settings'});else setSheet(null);}else if(episode)setEpisode(null);else setDetail(null);}}/>{useDetailMenu?<DetailMenu groups={groups} onAction={detailAction} accent={accent} mode={systemColorScheme(mode)}/>:<Meta>TRAKY</Meta>}
    </View>}
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.contents,sheet?.mode==='settings'&&s.settingsContents]} alwaysBounceVertical={sheet?.mode==='calendar'?true:undefined} refreshControl={sheet?.mode==='calendar'?refreshControl:undefined}>
     {!!sheet?renderSheet():detail&&<>
      <EpisodeHeading episode={episode} style={[s.row,{alignItems:'flex-start',gap:14}]}>
       <Poster media={detail} art={episode?.image} episode={episode} style={{width:86,height:124}}/><View style={{flex:1,gap:6}}>
        <Meta>{episode?code(episode):[isMovie(detail)?'MOVIE':'TV SERIES',detail.year,detail.genre,isMovie(detail)&&detail.runtime?detail.runtime+' min':null].filter(Boolean).join(' · ')}</Meta>
        <Txt style={s.detailTitle}>{episode?.name??detail.title}</Txt>
        {episode&&<Meta>{detail.title}{episode.runtime?` · ${episode.runtime} min`:''}</Meta>}
        {!!episodeAirDate&&<Meta>{episodeAirDate}</Meta>}{isMovie(detail)&&detail.released&&<Meta>{detail.released>today()?'Releases':'Released'} {detail.released}</Meta>}
        {!!(episode?.summary||(!episode&&detail.summary))&&<Meta numberOfLines={5}>{episode?.summary||detail.summary}</Meta>}
       </View>
      </EpisodeHeading>
      {!episode&&isMovie(detail)&&<View style={s.actions}>{useDetailMenu&&<Btn text={isSaved(detail)?'✓ Saved':'+ Watchlist'} onPress={()=>save(detail)}/>}<Btn text={watchCount(state,detail)>0?'✓  Log rewatch':'✓  Mark as watched'} primary disabled={syncBusy||!!(detail.released&&detail.released>today())} onPress={()=>{setWatchedDay(today());setSheet({mode:'log',item:detail,ep:null});}}/></View>}
      {!useDetailMenu&&!episode&&<View style={s.actions}><Btn text={isSaved(detail)?'✓  Saved':'+  Watchlist'} primary onPress={()=>save(detail)}/>{Platform.OS==='android'&&isSeries(detail)?<><Btn text={detailPreference==='hidden'?'Unhide show':'Hide show'} onPress={()=>preferenceAction('hidden')}/><Btn text={detailPreference==='dropped'?'Resume show':'Drop show'} onPress={()=>preferenceAction('dropped')}/></>:<Btn text="+  Add to list" onPress={()=>setSheet({mode:'pickList',item:detail})}/>}</View>}
      {episodeNotReleased&&<Meta>This episode hasn’t aired yet.</Meta>}
      {!useDetailMenu&&episode&&!episodeNotReleased&&<View style={s.actions}><Btn text="✓  Log watch" primary onPress={()=>{setWatchedDay(today());setSheet({mode:'log',item:detail,ep:episode});}}/><Btn text="▶  Check in" onPress={()=>{change({type:'checkIn',item:detail,episode,at:new Date().toISOString()});setDetail(null);setEpisode(null);go('Home');}}/></View>}
      {!useDetailMenu&&<View style={s.actions}><Btn text={displayedRating(detail,episode)?`★ ${displayedRating(detail,episode)}/10`:'☆  Rate'} onPress={()=>setSheet({mode:'rating',item:detail,ep:episode})}/><Btn text="✎  Private review" onPress={()=>openReview(detail,episode)}/><Btn text="↗  Share" onPress={()=>share(detail,episode?.name||'').then(ok=>setNotice(ok?'Share prepared':'Sharing unavailable'))}/></View>}
      {noteTarget&&<View style={s.note}><Txt style={{fontWeight:'800'}}>Your private review</Txt>
       {noteTarget.spoiler&&!reveal?<Btn text="Reveal spoiler" onPress={()=>setReveal(true)}/>:<Meta>{noteTarget.text}</Meta>}</View>}
      {!useDetailMenu&&!episode&&<View style={s.actions}><Btn text="Where to watch ↗" onPress={()=>Linking.openURL(`https://www.justwatch.com/in/search?q=${encodeURIComponent(detail.title)}`).catch(()=>setNotice('Could not open JustWatch'))}/><Btn text="Find on Trakt ↗" onPress={()=>Linking.openURL(`https://trakt.tv/search?query=${encodeURIComponent(detail.title)}`)}/></View>}
      {!episode&&detail.kind==='show'&&<>
       <Head>Episodes</Head>{!!episodeStatus&&<Meta>{episodeStatus}</Meta>}{!!seasons.length&&<Choices values={seasons.map(n=>`Season ${n}`)} active={`Season ${currentSeason}`} set={label=>setSeason(Number(label.split(' ')[1]))}/>}
       {!useDetailMenu&&currentSeason!=null&&<Btn text="☆  Rate this season" onPress={()=>setSheet({mode:'rating',item:detail,season:currentSeason})}/>}
       {detailEp.filter(e=>e.season===currentSeason).map(e=>{const watched=watchCount(state,detail,e);const future=e.airdate&&e.airdate>today();return <EpisodeCard key={epKey(detail,e)} style={s.episodeRow}>
         <Pressable accessibilityRole="button" accessibilityLabel={`Open ${e.name}`} onPress={()=>{setReveal(false);setEpisode(e);}} style={[s.row,{gap:10,flex:1}]}><Poster media={detail} banner art={e.image} episode={e} style={{width:62,height:38}}/><View style={{flex:1}}><Meta>{code(e)}{watched?` · ✓ Watched${watched>1?' ×'+watched:''}`:future?` · ${e.airdate}`:''}</Meta><Txt style={{fontWeight:'700'}}>{e.name}</Txt></View></Pressable>
         <Btn text={watched?'↻':'✓'} label={`Log ${e.name}`} disabled={future} onPress={()=>log(detail,e)} style={s.tick}/>
       </EpisodeCard>})}
      </>}
      {!episode&&<>{!useDetailMenu&&<Btn text={castVisible?'Hide cast':'Show cast'} onPress={toggleCast}/>}
       {castVisible&&(cast.some(x=>x.mediaKey===detail.key)?cast.filter(x=>x.mediaKey===detail.key).map((x,i)=><View key={i} style={s.mediaLine}><Txt>{x.name}</Txt><Meta>{x.role}</Meta></View>):<Meta>No cast details are available right now.</Meta>)}</>}
      {!useDetailMenu&&!!detail.url&&!episode&&<Btn text="View source ↗" onPress={()=>Linking.openURL(searchLink(detail))}/>}
     </>}
    </ScrollView>{!!notice&&<View accessibilityRole="alert" style={s.toast}><Txt style={{color:'#fff'}}>{notice}</Txt></View>}
    </View></ModalInsets>
   </Modal>
 </LinearGradient></Theme.Provider>;
}
const HeadText=({title})=><Txt style={{fontSize:29,fontWeight:'850',color:'#fff',letterSpacing:-.8}}>{title}</Txt>;
function makeStyles(p){
const {ink,dim,paper,card,accent,forest,line}=p;
return StyleSheet.create({
 root:{flex:1},frame:{width:'100%',alignSelf:'center',flex:1},tabletFrame:{maxWidth:1280},tabletContents:{paddingHorizontal:26,paddingTop:22},tabletColumns:{flexDirection:'row',alignItems:'flex-start',gap:18},tabletSection:{backgroundColor:card,borderRadius:20,padding:16,gap:12,minWidth:0},tabletMain:{flex:5},tabletAside:{flex:4,minWidth:0,gap:14},posterGrid:{flexDirection:'row',flexWrap:'wrap',marginHorizontal:-6},header:{flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:15,paddingTop:15,paddingBottom:15},
 iosButton:{minHeight:48,borderRadius:15,backgroundColor:card,paddingHorizontal:14,paddingVertical:10,justifyContent:'center',alignItems:'center'},iosButtonEmphasis:{backgroundColor:p.tint},iosButtonText:{fontWeight:'750'},iosChip:{minHeight:44,borderRadius:12,paddingHorizontal:11},iosHeaderButton:{width:44,height:44,borderRadius:14,backgroundColor:'#ffffff1d',alignItems:'center',justifyContent:'center'},
 tabHeaderTitle:{flex:1,color:p.headerText,fontSize:29,fontWeight:'700',letterSpacing:-0.5,lineHeight:42},searchCancel:{paddingHorizontal:4,paddingVertical:10},searchCancelText:{color:p.headerText,fontSize:15,fontWeight:'650'},
 searchBox:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:8},search:{flex:1,minWidth:0,color:'#fff',fontSize:16,outlineStyle:'none',height:42},
 round:{width:36,height:36,borderRadius:18,backgroundColor:'#ffffff1d',alignItems:'center',justifyContent:'center'},whiteIcon:{color:'#fff',fontSize:21},
 surface:{backgroundColor:paper,borderTopLeftRadius:24,borderTopRightRadius:24,overflow:'hidden',flex:1},contents:{gap:14,paddingHorizontal:15,paddingTop:15,paddingBottom:25},
 text:{color:ink,fontSize:14},meta:{color:dim,fontSize:12},heading:{fontSize:20,fontWeight:'780',letterSpacing:-.5},btn:{paddingHorizontal:12,paddingVertical:9,minHeight:40,borderRadius:15,justifyContent:'center',alignItems:'center',backgroundColor:card},primary:{backgroundColor:accent},btnText:{fontWeight:'700',textAlign:'center'},pressed:{opacity:.75},chip:{borderRadius:12,paddingHorizontal:10,minHeight:44,justifyContent:'center',backgroundColor:card,alignSelf:'flex-start'},chipSel:{backgroundColor:p.tint},chipText:{fontWeight:'650',fontSize:12},chips:{gap:7,paddingVertical:1},row:{flexDirection:'row',alignItems:'center'},space:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
 movieBookmark:{position:'absolute',right:12,top:11,width:32,height:32,borderRadius:16,alignItems:'center',justifyContent:'center'},mediaSegment:{flexDirection:'row',padding:segmentInset,borderWidth:segmentBorder,borderColor:p.episodeEdge,borderRadius:24,backgroundColor:p.episodeCard,gap:segmentGap,overflow:'hidden'},mediaSegmentHighlight:{position:'absolute',left:segmentInset,top:segmentInset,bottom:segmentInset,borderRadius:21},mediaTransition:{gap:14},mediaSegmentItem:{flex:1,minHeight:42,borderRadius:21,justifyContent:'center',alignItems:'center'},mediaSegmentText:{fontSize:12,fontWeight:'750'},
 section:{gap:9},
 poster:{borderRadius:10,overflow:'hidden',backgroundColor:'#252525',justifyContent:'flex-end'},artRing:{position:'absolute',top:'11%',right:'-20%',width:'95%',aspectRatio:1,borderWidth:15,borderColor:mintAccent+'26',borderRadius:200},artSlash:{position:'absolute',width:'112%',height:'20%',backgroundColor:mintAccent+'22',top:'25%',left:'-20%',transform:[{rotate:'-32deg'}]},artTitle:{color:'#fff',fontSize:17,fontWeight:'840',lineHeight:18,paddingHorizontal:7,paddingBottom:9,letterSpacing:-.35},railTitle:{fontWeight:'740',marginTop:5,lineHeight:17},
 dock:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:line,backgroundColor:paper,paddingTop:4,paddingBottom:6},dockItems:{flexDirection:'row',width:'100%',alignSelf:'center',alignItems:'center'},tabletDock:{maxWidth:680},tab:{flex:1,minHeight:49,alignItems:'center',justifyContent:'center',gap:3},tabIcon:{color:p.tabInactive,fontSize:21,lineHeight:23},active:{color:p.tabActive,fontWeight:'850'},empty:{backgroundColor:p.subtle,borderRadius:16,padding:20,alignItems:'center',gap:11},emptyMark:{height:44,width:44,borderRadius:22,backgroundColor:p.tint,alignItems:'center',justifyContent:'center'},
 settingsHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,paddingTop:14,paddingBottom:6,gap:12},
 settingsTitle:{fontSize:34,fontWeight:'850',letterSpacing:-.7,flex:1},
 settingsClose:{width:44,height:44,borderRadius:22,backgroundColor:p.selection,alignItems:'center',justifyContent:'center'},
 settingsCloseText:{fontSize:29,lineHeight:32,fontWeight:'500'},
 settingsContents:{paddingHorizontal:16,paddingTop:12,paddingBottom:28,gap:20},
 settingsSection:{gap:9},settingsSectionTitle:{fontSize:13,fontWeight:'800',letterSpacing:.8,color:dim,marginLeft:5},
 settingsCard:{backgroundColor:p.episodeCard,borderColor:p.episodeEdge,borderWidth:1,borderRadius:18,paddingHorizontal:12,overflow:'hidden'},
 settingsRow:{minHeight:54,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:12},
 settingsDivider:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:p.edge},
 settingsIcon:{width:24,height:24,tintColor:ink,resizeMode:'contain'},settingsRowText:{flex:1,minWidth:0,gap:3},
 settingsLabel:{fontWeight:'750',fontSize:14},settingsDescription:{fontSize:12,lineHeight:17},settingsChevron:{fontSize:26,color:dim,lineHeight:28},
 settingsValue:{fontSize:14,flexShrink:1,textAlign:'right'},settingsAccountTop:{flexDirection:'row',alignItems:'center',paddingVertical:14,gap:11},
 settingsAccountMark:{width:32,height:32,borderRadius:16,alignItems:'center',justifyContent:'center'},
 settingsAccountName:{fontWeight:'800',fontSize:17},settingsStatus:{fontWeight:'700',fontSize:13,textAlign:'right',flexShrink:1},
 settingsAccountHint:{paddingBottom:10,lineHeight:17},settingsAccountActions:{flexDirection:'row',alignItems:'stretch',borderTopColor:p.edge,borderTopWidth:StyleSheet.hairlineWidth},
 settingsAccountAction:{flex:1,minHeight:50,justifyContent:'center',alignItems:'center',paddingVertical:12},
 settingsActionDivider:{borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:p.edge},settingsConnect:{marginBottom:12},
 settingsThemeGrid:{flexDirection:'row',gap:8,padding:12},settingsThemeTile:{flex:1,minWidth:0,position:'relative',borderWidth:1,borderColor:p.episodeEdge,borderRadius:14,padding:8,alignItems:'center',gap:9,justifyContent:'center'},
 settingsThemeSwatch:{width:'100%',height:42,borderRadius:9,borderWidth:StyleSheet.hairlineWidth,borderColor:p.edge},
 settingsThemeCheck:{position:'absolute',top:5,right:5,width:20,height:20,borderRadius:10,alignItems:'center',justifyContent:'center'},
 settingsThemeLabel:{fontSize:11,fontWeight:'800',textAlign:'center',minHeight:26,textAlignVertical:'center'},

 episodeCard:{backgroundColor:p.episodeCard,borderColor:p.episodeEdge,borderWidth:1,borderRadius:26,padding:14,gap:10,minWidth:0},
 episodeRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 calendarCountdownRow:{flexDirection:'row',alignItems:'center',gap:10},calendarMain:{flex:1,minWidth:0,gap:10},
 countdown:{minWidth:45,alignItems:'center',justifyContent:'center'},countdownNumber:{fontSize:24,fontWeight:'800',fontVariant:['tabular-nums']},
 calendarEpisodeLine:{gap:9},calendarEpisodeText:{flex:1,minWidth:0,gap:4},calendarShowPoster:{width:30,height:43,borderRadius:7},
 calendarSection:{gap:12},calendarSectionTitle:{fontSize:13,fontWeight:'800',letterSpacing:0.8,color:dim,marginTop:4},
  calendarDateRow:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:6},
  calendarTimeChip:{alignSelf:'flex-start',borderRadius:8,paddingHorizontal:7,paddingVertical:4,backgroundColor:p.tint,borderColor:p.episodeEdge,borderWidth:StyleSheet.hairlineWidth},
  calendarTimeText:{color:accent,fontSize:11,fontWeight:'750',fontVariant:['tabular-nums']},
  calendarEpisodePoster:{width:92,height:52,borderRadius:8},calendarShowTitle:{fontSize:15,fontWeight:'650'},calendarEpisodeTitle:{fontSize:15,fontWeight:'760'},
 mediaLine:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:7,paddingVertical:7,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:line},watchTitle:{fontSize:15,fontWeight:'730',marginBottom:6},progressRail:{height:4,borderRadius:2,backgroundColor:p.track,overflow:'hidden'},progressFill:{height:'100%',backgroundColor:p.accent,borderRadius:2},tick:{borderWidth:1,borderColor:p.edge,backgroundColor:'transparent',minWidth:iosButtons?44:39,paddingHorizontal:6},episodeTick:{backgroundColor:p.tint,borderColor:p.accent},episodeTickText:{color:p.accent,fontSize:17,fontWeight:'750'},
 exploreShowCard:{flex:1,padding:5,paddingBottom:8},exploreCardPoster:{width:'100%',aspectRatio:2/3,borderRadius:13},exploreChipSelected:{borderColor:accent},
 outlinedTile:{backgroundColor:p.episodeCard,borderColor:p.episodeEdge,borderWidth:1,borderRadius:18},
 profileSettings:{minHeight:44},profileContents:{paddingTop:8},
 profileCard:{backgroundColor:p.episodeCard,borderColor:p.episodeEdge,borderWidth:1,borderRadius:26,paddingHorizontal:17,paddingVertical:22,gap:10},
 profileHistoryFooter:{backgroundColor:p.episodeCard,borderColor:p.episodeEdge,borderWidth:1,borderRadius:20,padding:14,gap:8},
 profileIdentity:{flexDirection:'row',alignItems:'center',gap:15},
 profileAvatar:{width:70,height:70,borderRadius:35,backgroundColor:p.tint},
 profileAvatarFallback:{alignItems:'center',justifyContent:'center',gap:3},
 profileAvatarHead:{backgroundColor:accent,width:20,height:20,borderRadius:10},
 profileAvatarShoulders:{backgroundColor:accent,width:35,height:16,borderTopLeftRadius:18,borderTopRightRadius:18,borderBottomLeftRadius:5,borderBottomRightRadius:5},
 profileText:{flex:1,minWidth:0,gap:4},
 profileName:{fontSize:20,fontWeight:'750',letterSpacing:-0.3},profileBio:{fontSize:13},
 statValue:{fontWeight:'800',fontSize:22,maxWidth:'100%'},statLabel:{textAlign:'center'},
 feature:{backgroundColor:forest,padding:17,borderRadius:18,gap:8},stats:{flexDirection:'row',gap:8},stat:{flex:1,minWidth:0,alignItems:'center',paddingHorizontal:4,paddingVertical:13,backgroundColor:p.episodeCard,borderColor:p.episodeEdge,borderWidth:1,borderRadius:18},note:{backgroundColor:card,borderRadius:15,padding:14,gap:6},actions:{flexDirection:'row',flexWrap:'wrap',gap:7},
 triangle:{width:0,height:0,borderTopWidth:7,borderBottomWidth:7,borderLeftWidth:11,borderTopColor:'transparent',borderBottomColor:'transparent'},
 modal:{flex:1,backgroundColor:paper},modalBar:{padding:13,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:line},detailTitle:{fontWeight:'850',fontSize:25,letterSpacing:-.7},input:{fontSize:15,color:ink,paddingHorizontal:12,paddingVertical:11,borderRadius:12,backgroundColor:p.input,borderWidth:1,borderColor:line},ratingGrid:{flexDirection:'row',flexWrap:'wrap',gap:7},toast:{position:'absolute',alignSelf:'center',bottom:64,backgroundColor:forest,borderRadius:18,padding:11},undoToast:{bottom:110,flexDirection:'row',alignItems:'center',gap:22,borderWidth:1,borderColor:line},
});
}
const themes=Object.fromEntries(Object.entries(palettes).map(([mode,p])=>[mode,{mode,p,s:makeStyles(p)}]));
