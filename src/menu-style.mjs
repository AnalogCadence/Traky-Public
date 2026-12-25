export const menuStyle=Object.freeze({tileHeight:44,tileWidth:116,triggerSize:44,iconSize:17,radius:13});

export function menuColors({accent}){
 return {
  wash:[accent+'16',accent+'04'],
  selectedWash:[accent+'34',accent+'10'],
  edge:accent+'30',
  selectedEdge:accent+'88',
 };
}

// Presentation only: route keys, selection values and accessible labels stay intact.
export const menuLabel=label=>label.toUpperCase();
