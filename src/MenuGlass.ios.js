import React from 'react';
import {StyleSheet} from 'react-native';
import {GlassView,isGlassEffectAPIAvailable,isLiquidGlassAvailable} from 'expo-glass-effect';

export default function MenuGlass({tintColor,mode,radius}){
 if(!isGlassEffectAPIAvailable()||!isLiquidGlassAvailable())return null;
 return <GlassView pointerEvents="none" accessibilityElementsHidden
  style={[StyleSheet.absoluteFill,{borderRadius:radius}]} glassEffectStyle="regular" colorScheme={mode} tintColor={tintColor}/>;
}
