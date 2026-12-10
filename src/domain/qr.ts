import qrcode from 'qrcode-generator';
export function qrMatrix(link:string):boolean[][] {
 const qr=qrcode(0,'M');
 qr.addData(link,'Byte');qr.make();
 const n=qr.getModuleCount();
 return Array.from({length:n},(_,y)=>Array.from({length:n},(_,x)=>qr.isDark(y,x)));
}
export function qrSvg(link:string):string {
 const m=qrMatrix(link),n=m.length+8;
 const d=m.flatMap((row,y)=>row.map((dark,x)=>dark?'M'+(x+4)+' '+(y+4)+'h1v1h-1z':'')).join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges"><rect width="'+n+'" height="'+n+'" fill="white"/><path d="'+d+'" fill="black"/></svg>';
}
