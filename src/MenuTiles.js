import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import CalendarIcon from './CalendarIcon';
import MenuGlass from './MenuGlass';
import {menuLabel,menuStyle,menuColors} from './menu-style.mjs';

export default function MenuTiles({actions,palette,mode}){
 const colors=menuColors(palette);
 return <View style={styles.row}>
  {actions.map(({label,kind,onPress,selected})=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={selected===undefined?undefined:{selected}} onPress={onPress}
    style={({pressed})=>[styles.tile,{backgroundColor:palette.card},pressed&&styles.pressed]}>
    <MenuGlass tintColor={colors.wash[0]} mode={mode} radius={menuStyle.radius}/>
    <LinearGradient pointerEvents="none" colors={selected?colors.selectedWash:colors.wash}
      start={{x:0,y:0}} end={{x:0.8,y:1}} style={StyleSheet.absoluteFill}/>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.edge,{borderColor:selected?colors.selectedEdge:colors.edge}]}/>
    <CalendarIcon kind={kind} color={palette.accent}/>
    <Text style={[styles.label,{color:palette.ink}]}>{menuLabel(label)}</Text>
  </Pressable>)}
 </View>;
}
const styles=StyleSheet.create({
 row:{flexDirection:'row',gap:8,alignItems:'stretch',justifyContent:'flex-start'},
 tile:{width:menuStyle.tileWidth,flexShrink:1,minWidth:44,minHeight:menuStyle.tileHeight,borderRadius:menuStyle.radius,overflow:'hidden',flexDirection:'row',
  gap:6,paddingHorizontal:7,paddingVertical:5,alignItems:'center',justifyContent:'center'},
 edge:{borderWidth:1,borderRadius:menuStyle.radius},
 label:{fontSize:14,fontWeight:'700',flexShrink:1},
 pressed:{opacity:.82},
});
