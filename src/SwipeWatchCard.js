import React,{useEffect,useRef,useState} from 'react';
import {Animated,PanResponder,Pressable,StyleSheet,Text,View} from 'react-native';
import {settleWatchSwipe,shouldStartWatchSwipe,swipeActionWidth,watchSwipeOffset} from './swipe-watch.mjs';

export default function SwipeWatchCard({children,disabled,onMark,accent,onAccent,surface}){
 const offset=useRef(new Animated.Value(0)).current;
 const position=useRef(0),start=useRef(0),[opened,setOpened]=useState(false);
 const latest=useRef({disabled,onMark});latest.current={disabled,onMark};
 const closeOrOpen=value=>{
  position.current=value;setOpened(value<0);
  Animated.spring(offset,{toValue:value,useNativeDriver:true,bounciness:0,speed:22}).start();
 };
 useEffect(()=>{if(disabled)closeOrOpen(0);},[disabled]);
 const responder=useRef(PanResponder.create({
  onMoveShouldSetPanResponderCapture:(_,g)=>!latest.current.disabled&&shouldStartWatchSwipe(g.dx,g.dy)&&(g.dx<0||position.current<0),
  onPanResponderGrant:()=>{offset.stopAnimation();start.current=position.current;},
  onPanResponderMove:(_,g)=>{offset.setValue(watchSwipeOffset(start.current,g.dx));},
  onPanResponderRelease:(_,g)=>closeOrOpen(settleWatchSwipe(watchSwipeOffset(start.current,g.dx),g.vx)),
  onPanResponderTerminate:()=>closeOrOpen(0),
  onPanResponderTerminationRequest:()=>true,
 })).current;
 const mark=()=>{if(latest.current.disabled)return;closeOrOpen(0);latest.current.onMark();};
 const reveal=()=>{if(!latest.current.disabled)closeOrOpen(-swipeActionWidth);};
 return <View style={[styles.shell,{backgroundColor:surface}]}>
  <View style={[StyleSheet.absoluteFill,{backgroundColor:accent,alignItems:'flex-end'}]} accessibilityElementsHidden={!opened} importantForAccessibility={opened?'auto':'no-hide-descendants'}>
   <Pressable disabled={disabled||!opened} accessibilityRole="button" accessibilityLabel="Mark as watched" onPress={mark} style={[styles.action,{width:swipeActionWidth}]}>
    <Text style={{fontSize:26,fontWeight:'700',color:onAccent}}>✓</Text>
    <Text style={{fontSize:11,fontWeight:'750',color:onAccent,textAlign:'center'}}>MARK{'\n'}WATCHED</Text>
   </Pressable>
  </View>
  <Animated.View {...responder.panHandlers} style={{transform:[{translateX:offset}]}}>
   {children({mark,reveal})}
  </Animated.View>
 </View>;
}
const styles=StyleSheet.create({
 shell:{borderRadius:26,overflow:'hidden',minWidth:0},
 action:{height:'100%',alignItems:'center',justifyContent:'center',gap:5},
});
