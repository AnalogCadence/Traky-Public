import React from 'react';
import {menuLabel,menuStyle} from './menu-style.mjs';
import {StyleSheet} from 'react-native';
import {Button,Divider,Host,Image,Menu} from '@expo/ui/swift-ui';
import {accessibilityLabel,controlSize,font,frame,menuOrder,tint} from '@expo/ui/swift-ui/modifiers';

const menuModifiers=[menuOrder('fixed'),accessibilityLabel('More options')];
const triggerModifiers=[font({size:menuStyle.iconSize,weight:'semibold'}),frame({width:menuStyle.triggerSize,height:menuStyle.triggerSize})];

export default function DetailMenu({groups,onAction,accent,mode}){
 return <Host style={styles.trigger} colorScheme={mode}>
  <Menu modifiers={[...menuModifiers,controlSize('small'),tint(accent)]} label={<Image systemName="ellipsis.circle" color={accent} modifiers={triggerModifiers}/>}>
   {groups.flatMap((group,index)=>[
    ...(index?[<Divider key={`divider-${group[0].id}`}/>]:[]),
    ...group.map(({id,label,icon})=><Button key={id} label={menuLabel(label)} systemImage={icon} onPress={()=>onAction(id)}/>),
   ])}
  </Menu>
 </Host>;
}
const styles=StyleSheet.create({trigger:{width:menuStyle.triggerSize,height:menuStyle.triggerSize}});
