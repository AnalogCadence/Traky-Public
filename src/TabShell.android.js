import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,StyleSheet,View} from 'react-native';
import AndroidDock from './AndroidDock';
import {dockAfterScroll,initialDockScroll} from './tab-layout.mjs';

export default function TabShell(props){
 const {contentKey,renderContent,searchFocused}=props;
 const [height,setHeight]=useState(74),[hidden,setHidden]=useState(false),[motion,setMotion]=useState(true),[reader,setReader]=useState(true);
 const scroll=useRef(initialDockScroll),translation=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  let live=true;
  const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',value=>{setMotion(!value);});
  const screen=AccessibilityInfo.addEventListener('screenReaderChanged',setReader);
  AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(live)setMotion(!value)}).catch(()=>{});
  AccessibilityInfo.isScreenReaderEnabled().then(value=>{if(live)setReader(value)}).catch(()=>{});
  return()=>{live=false;sub.remove();screen.remove();};
 },[]);
 useEffect(()=>{scroll.current=initialDockScroll;setHidden(false);translation.setValue(0)},[contentKey,translation]);
 const hide=hidden&&!reader&&!searchFocused;
 useEffect(()=>{
  if(!motion){translation.setValue(hide?1:0);return;}
  const a=Animated.timing(translation,{toValue:hide?1:0,duration:190,useNativeDriver:true});
  a.start();return()=>a.stop();
 },[hide,motion,translation]);
 const handleScroll=({nativeEvent:{contentOffset,contentSize,layoutMeasurement}})=>{
  if(reader||searchFocused)return;
  const state=dockAfterScroll(scroll.current,contentOffset.y,Math.max(0,contentSize.height-layoutMeasurement.height));
  setHidden(state.hidden);scroll.current=state;
 };
 return <View style={s.frame}>
  {renderContent(height+12,handleScroll)}
  <Animated.View pointerEvents={hide?'none':'box-none'} accessibilityElementsHidden={hide} importantForAccessibility={hide?'no-hide-descendants':'auto'} onLayout={e=>setHeight(e.nativeEvent.layout.height)} style={[s.overlay,{transform:[{translateY:translation.interpolate({inputRange:[0,1],outputRange:[0,height+12]})}]}]}>
   <AndroidDock {...props} reduceMotion={!motion||reader}/>
  </Animated.View>
 </View>;
}
const s=StyleSheet.create({frame:{flex:1},overlay:{position:'absolute',bottom:0,left:0,right:0}});
