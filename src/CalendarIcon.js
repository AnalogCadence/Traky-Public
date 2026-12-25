import React from 'react';
import {menuStyle} from './menu-style.mjs';
import {Text} from 'react-native';

const icons={history:'↶',upcoming:'▣',genres:'◈'};
export default function CalendarIcon({kind,color}){
 return <Text accessible={false} style={{color,fontSize:menuStyle.iconSize,fontWeight:'700'}}>{icons[kind]}</Text>;
}
