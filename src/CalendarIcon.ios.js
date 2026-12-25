import React from 'react';
import {menuStyle} from './menu-style.mjs';
import {View} from 'react-native';
import {Host,Image} from '@expo/ui/swift-ui';
import {font} from '@expo/ui/swift-ui/modifiers';

const symbols={history:'clock.arrow.circlepath',upcoming:'calendar',genres:'square.grid.2x2'};
const style=[font({size:menuStyle.iconSize,weight:'semibold'})];
export default function CalendarIcon({kind,color}){
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:22,height:22}}>
   <Host style={{flex:1}} colorScheme="dark">
     <Image systemName={symbols[kind]} color={color} modifiers={style}/>
   </Host>
 </View>;
}
