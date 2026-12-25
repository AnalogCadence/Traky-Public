import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import {GlassView,isGlassEffectAPIAvailable,isLiquidGlassAvailable} from 'expo-glass-effect';
import {Host,Image} from '@expo/ui/swift-ui';
import {font} from '@expo/ui/swift-ui/modifiers';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {dockAfterScroll,glassDockInsets,initialDockScroll,nativeIosTabs,tabLabel} from './tab-layout.mjs';

import {menuLabel} from './menu-style.mjs';
import {systemColorScheme} from './theme.mjs';

const symbols={
 Home:'tv',
 Watchlist:'calendar.badge.clock',
 Explore:'star.circle.fill',
 Profile:'person.crop.circle',
};

export default function TabShell(props){
 if(!nativeIosTabs(Platform.OS,Platform.Version)){
  return <>{props.renderContent()}{props.dock}</>;
 }
 return <GlassTabs {...props}/>;
}

const tabSymbolFont=[font({size:23,weight:'semibold'})];
const searchSymbolFont=[font({size:28,weight:'semibold'})];

function GlassTabs({contentKey,renderContent,tabs,selected,onSelect,paper,mode,searchFocused,searchActive,onSearch}){
 const [dockHeight,setDockHeight]=useState(64);
 const [hidden,setHidden]=useState(false);
 const [screenReader,setScreenReader]=useState(true);
 const [reduceMotion,setReduceMotion]=useState(false);
 const progress=useRef(new Animated.Value(0)).current;
 const [dockWidth,setDockWidth]=useState(0);
 const tabWidth=Math.max(0,(dockWidth-8-2*StyleSheet.hairlineWidth)/tabs.length);
 const selectedIndex=tabs.findIndex(([name])=>name===selected);
 const slide=useRef(new Animated.Value(Math.max(0,selectedIndex))).current;
 const pulse=useRef(new Animated.Value(0)).current;
 const previousSelection=useRef(selectedIndex);
 const scrollRef=useRef(initialDockScroll);
 useEffect(()=>{
  let mounted=true;
  let screenEvent=false,motionEvent=false;
  const reader=AccessibilityInfo.addEventListener('screenReaderChanged',enabled=>{
   screenEvent=true;
   setScreenReader(enabled);
   if(enabled){scrollRef.current=initialDockScroll;setHidden(false);}
  });
  const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',enabled=>{motionEvent=true;setReduceMotion(enabled);});
  AccessibilityInfo.isScreenReaderEnabled().then(enabled=>{if(mounted&&!screenEvent)setScreenReader(enabled);}).catch(()=>{});
  AccessibilityInfo.isReduceMotionEnabled().then(enabled=>{if(mounted&&!motionEvent)setReduceMotion(enabled);}).catch(()=>{});
  return ()=>{mounted=false;reader.remove();motion.remove();};
 },[]);
 useLayoutEffect(()=>{
  scrollRef.current=initialDockScroll;
  setHidden(false);
  progress.setValue(0);
 },[contentKey,progress]);
 const isHidden=hidden&&!screenReader&&!searchFocused;
 useEffect(()=>{
  if(reduceMotion||screenReader){progress.setValue(isHidden?1:0);return;}
  const animation=Animated.timing(progress,{
   toValue:isHidden?1:0,duration:isHidden?190:220,easing:Easing.out(Easing.cubic),useNativeDriver:true,
  });
  animation.start();
  return ()=>animation.stop();
 },[isHidden,progress,reduceMotion,screenReader]);
 // The neutral selection capsule glides on the native glass material; icons settle with a small spring.
 useEffect(()=>{
  const changed=previousSelection.current!==selectedIndex;previousSelection.current=selectedIndex;
  const next=Math.max(0,selectedIndex);
  if(reduceMotion||screenReader||!changed){slide.setValue(next);pulse.setValue(0);return;}
  slide.stopAnimation();pulse.stopAnimation();pulse.setValue(0);
  const movement=Animated.spring(slide,{toValue:next,useNativeDriver:true,stiffness:310,damping:27,mass:0.72});
  const bounce=Animated.sequence([
   Animated.timing(pulse,{toValue:1,duration:105,easing:Easing.out(Easing.quad),useNativeDriver:true}),
   Animated.spring(pulse,{toValue:0,useNativeDriver:true,stiffness:340,damping:21,mass:0.7}),
  ]);
  movement.start();bounce.start();
  return ()=>{movement.stop();bounce.stop();};
 },[selectedIndex,reduceMotion,screenReader,slide,pulse]);
 const handleScroll=({nativeEvent:{contentOffset,contentSize,layoutMeasurement}})=>{
  if(screenReader||searchFocused)return;
  const prior=scrollRef.current;
  const next=dockAfterScroll(prior,contentOffset.y,contentSize.height-layoutMeasurement.height);
  scrollRef.current=next;
  if(prior.hidden!==next.hidden)setHidden(next.hidden);
 };
 const {bottom:safeBottom}=useSafeAreaInsets();
 const {bottom,contentBottom}=glassDockInsets(safeBottom,dockHeight);
 const nativeGlass=isGlassEffectAPIAvailable()&&isLiquidGlassAvailable();
 const scheme=systemColorScheme(mode),light=scheme==='light';
 const foreground=light?'#171717':'#f6f6f6';
 const activeFill=light?'rgba(255,255,255,0.50)':'rgba(255,255,255,0.16)';
 const rim=light?'rgba(35,35,35,0.25)':'rgba(255,255,255,0.38)';
 const Shell=nativeGlass?GlassView:View;
 const glassProps=nativeGlass?{glassEffectStyle:'clear',colorScheme:scheme,tintColor:light?'rgba(255,255,255,0.34)':'rgba(20,20,20,0.26)',isInteractive:true}:{};
 const surfaceStyle=[styles.glassEdge,{borderColor:rim},!nativeGlass&&{backgroundColor:light?'rgba(238,238,238,0.94)':'rgba(36,36,36,0.92)'}];
 const iconMotion={transform:[{translateY:pulse.interpolate({inputRange:[0,1],outputRange:[0,-3.5]})},{scale:pulse.interpolate({inputRange:[0,1],outputRange:[1,1.08]})}]};
 return <View style={[styles.root,{backgroundColor:paper}]}>
  {renderContent(contentBottom,handleScroll)}
  {/* Animate the overlay without changing the scroll viewport or its footer inset. */}
  <Animated.View pointerEvents={isHidden?'none':'box-none'} accessibilityElementsHidden={isHidden}
   style={[styles.overlay,{bottom,opacity:progress.interpolate({inputRange:[0,1],outputRange:[1,0]}),
    transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[0,bottom+dockHeight+12]})}]}]}>
   <View style={styles.dockRow} onLayout={e=>setDockHeight(e.nativeEvent.layout.height)}>
   <Shell {...glassProps} onLayout={e=>setDockWidth(e.nativeEvent.layout.width)} style={[styles.dock,surfaceStyle]}>
    {selectedIndex>=0&&tabWidth>0&&<Animated.View pointerEvents="none" accessibilityElementsHidden style={[styles.selection,{width:tabWidth,backgroundColor:activeFill,borderColor:rim,transform:[{translateX:Animated.multiply(slide,tabWidth)}]}]}/>}
    {tabs.map(([name])=>{
     const label=tabLabel(Platform.OS,name);
     const isSelected=selected===name;
     const color=foreground;
     return <Pressable key={name} accessibilityRole="tab" accessibilityLabel={label}
       accessibilityState={{selected:isSelected}} onPress={()=>onSelect(name)}
       style={({pressed})=>[styles.tab,pressed&&styles.pressed]}>
      <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.icon,isSelected&&iconMotion]}>
       <Host style={styles.root} colorScheme={scheme}>
        <Image systemName={symbols[name]} modifiers={tabSymbolFont} color={color}/>
       </Host>
      </Animated.View>
      <Text maxFontSizeMultiplier={1.3} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.label,{color}]}>{menuLabel(label)}</Text>
     </Pressable>;
    })}
   </Shell>
   <Shell {...glassProps} style={[styles.searchOrb,surfaceStyle]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Search TV shows"
     accessibilityState={{selected:!!searchActive}} onPress={onSearch}
     style={({pressed})=>[styles.searchAction,searchActive&&{backgroundColor:activeFill},pressed&&styles.pressed]}>
     <Animated.View accessibilityElementsHidden style={[styles.searchIcon,searchActive&&iconMotion]}>
      <Host style={styles.root} colorScheme={scheme}>
       <Image systemName="magnifyingglass" modifiers={searchSymbolFont} color={foreground}/>
      </Host>
     </Animated.View>
    </Pressable>
   </Shell>
   </View>
  </Animated.View>
 </View>;
}
const styles=StyleSheet.create({
 root:{flex:1},
 overlay:{position:'absolute',left:12,right:12,alignItems:'center'},
 dockRow:{width:'100%',maxWidth:560,flexDirection:'row',alignItems:'center',gap:8},
 dock:{flex:1,minWidth:0,borderRadius:32,padding:4,minHeight:62,flexDirection:'row',alignItems:'stretch'},
 selection:{position:'absolute',left:4,top:4,bottom:4,borderRadius:30,borderWidth:StyleSheet.hairlineWidth},
 glassEdge:{borderWidth:StyleSheet.hairlineWidth,borderColor:'rgba(230, 230, 230, 0.28)'},
 fallbackGlass:{backgroundColor:'rgba(39, 39, 39, 0.96)'},
 searchOrb:{width:62,height:62,borderRadius:31,padding:4},
 searchAction:{flex:1,borderRadius:27,alignItems:'center',justifyContent:'center'},
 searchIcon:{width:30,height:32},
 tab:{flex:1,minWidth:0,minHeight:50,alignItems:'center',justifyContent:'center',gap:3,borderRadius:30,paddingHorizontal:1,paddingVertical:5},
 icon:{width:27,height:25},
 label:{fontSize:11,fontWeight:'650'},
 pressed:{opacity:.72},
});
