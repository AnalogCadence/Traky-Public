import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {tabLabel} from './tab-layout.mjs';
import {menuLabel} from './menu-style.mjs';
import {palettes} from './theme.mjs';

const images={
 Home:require('../assets/android-tabs/home.png'),
 Watchlist:require('../assets/android-tabs/calendar.png'),
 Explore:require('../assets/android-tabs/explore.png'),
 Profile:require('../assets/android-tabs/profile.png'),
 Search:require('../assets/android-tabs/search.png'),
};
export default function AndroidDock({tabs,selected,onSelect,onSearch,searchActive,mode,reduceMotion=false}){
 const p=palettes[mode]??palettes.dark,light=mode==='light';
 const bg=light?['#fffffff4','#e9e9e9e8']:mode==='black'?['#191919e8','#111111e8']:['#373737e8','#252525e8'];
 const iconColor=active=>active?p.tabActive:p.tabInactive;
 const itemWidth=useRef(0),[groupWidth,setGroupWidth]=useState(0);
 itemWidth.current=Math.max(0,(groupWidth-8-2*StyleSheet.hairlineWidth)/tabs.length);
 const idx=tabs.findIndex(([name])=>name===selected),slide=useRef(new Animated.Value(Math.max(0,idx))).current;
 const pulse=useRef(new Animated.Value(0)).current,previous=useRef(idx);
 useEffect(()=>{
  const changed=previous.current!==idx;previous.current=idx;
  if(reduceMotion||!changed){slide.setValue(Math.max(0,idx));pulse.setValue(0);return;}
  pulse.setValue(0);
  const a=Animated.spring(slide,{toValue:Math.max(0,idx),stiffness:310,damping:27,mass:.72,useNativeDriver:true});
  const b=Animated.sequence([Animated.timing(pulse,{toValue:1,duration:105,useNativeDriver:true}),Animated.spring(pulse,{toValue:0,stiffness:340,damping:21,mass:.7,useNativeDriver:true})]);
  a.start();b.start();return()=>{a.stop();b.stop();};
 },[idx,reduceMotion,pulse,slide]);
 return <View style={s.wrap}><View style={s.row}>
  <LinearGradient colors={bg} onLayout={e=>setGroupWidth(e.nativeEvent.layout.width)} style={[s.group,s.surface,{borderColor:p.edge}]}>
   {idx>=0&&itemWidth.current>0&&<Animated.View pointerEvents="none" style={[s.highlight,{width:itemWidth.current,backgroundColor:light?'#00000013':'#00000066',transform:[{translateX:Animated.multiply(slide,itemWidth.current)}]}]}/>}
   {tabs.map(([name])=>{
    const active=selected===name,label=tabLabel('android',name);
    return <Pressable key={name} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={()=>onSelect(name)} style={({pressed})=>[s.tab,pressed&&s.pressed]}>
      <Animated.Image accessible={false} source={images[name]} style={[s.icon,{tintColor:iconColor(active)},active&&{transform:[{scale:pulse.interpolate({inputRange:[0,1],outputRange:[1,1.13]})}]}]}/>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.75} style={[s.label,{color:iconColor(active)}]}>{menuLabel(label)}</Text>
     </Pressable>;
   })}
  </LinearGradient>
  <Pressable accessibilityRole="tab" accessibilityLabel="Search" accessibilityState={{selected:searchActive}} onPress={onSearch} style={({pressed})=>[pressed&&s.pressed]}>
   <LinearGradient colors={bg} style={[s.search,s.surface,{borderColor:p.edge},searchActive&&{backgroundColor:p.selection}]}><Image accessible={false} source={images.Search} style={[s.searchIcon,{tintColor:iconColor(searchActive)}]}/></LinearGradient>
  </Pressable>
 </View></View>;
}
const s=StyleSheet.create({
 wrap:{paddingHorizontal:12,paddingTop:4,paddingBottom:6},
 row:{width:'100%',maxWidth:560,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:8},
 surface:{borderWidth:StyleSheet.hairlineWidth,overflow:'hidden'},
 group:{flex:1,minWidth:0,borderRadius:33,padding:4,minHeight:62,flexDirection:'row'},
 highlight:{position:'absolute',left:4,top:4,bottom:4,borderRadius:28},
 tab:{flex:1,minWidth:0,minHeight:52,borderRadius:28,alignItems:'center',justifyContent:'center',gap:2,paddingHorizontal:1,paddingVertical:4},
 search:{height:62,width:62,borderRadius:31,alignItems:'center',justifyContent:'center'},
 icon:{width:25,height:25},searchIcon:{width:30,height:30},label:{fontSize:10,fontWeight:'700'},pressed:{opacity:.72},
});
