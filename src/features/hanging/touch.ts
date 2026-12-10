export type TouchPoint = {x:number;y:number};
export function pinchZoom(zoom:number,before:number,after:number):number {
 if(!Number.isFinite(before)||!Number.isFinite(after)||before<4||after<4)return zoom;
 return Math.max(.2,Math.min(5,zoom*after/before));
}
export function stickVector(x:number,y:number):{f:number;s:number}{
 const d=Math.hypot(x,y);
 if(d<.12)return {f:0,s:0};
 const magnitude=Math.min(1,(d-.12)/.88);
 return {f:-y/d*magnitude,s:x/d*magnitude};
}
