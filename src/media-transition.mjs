// The same geometry applies to the two- and three-option selectors.
export const segmentGap=3,segmentInset=3,segmentBorder=1;
export function segmentGeometry(width,count){
 if(!Number.isFinite(width)||!Number.isInteger(count)||count<1)return {width:0,step:0};
 const item=Math.max(0,(width-2*(segmentInset+segmentBorder)-(count-1)*segmentGap)/count);
 return {width:item,step:item+segmentGap};
}
export const segmentIndex=(values,selected)=>Math.max(0,values.indexOf(selected));
