// Keep the painted body at its formation scale. Only the distance travelled between
// poses can shorten when a compact field cannot contain the full source stride.
function fitAxis(low,high,before,after,screen,pad,anchor,desired){
  const room=Math.max(0,screen-2*pad-before-after);
  const scale=high>low?Math.min(1,room/(high-low)):1;
  const first=pad+before+(anchor-low)*scale,last=screen-pad-after-(high-anchor)*scale;
  const start=first<=last?Math.min(last,Math.max(first,desired)):(first+last)*.5;
  return value=>start+(value-anchor)*scale;
}

export function primeFieldRoute(field,{first,last,contact,w,h,height,mirror,target}){
  const worldX=x=>mirror?w-x:x;
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,left=0,right=0,top=0;
  for(let frame=Math.max(157,first);frame<last;frame++){
    const p=field.place(frame,w,h,height),x=worldX(p.bx),y=p.box[3];
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    left=Math.max(left,x-worldX(p.box[mirror?2:0]));
    right=Math.max(right,worldX(p.box[mirror?0:2])-x);
    top=Math.max(top,y-p.box[1]);
  }
  const strike=field.place(contact,w,h,height),tip=strike.point(4);
  const startX=worldX(strike.bx),startY=strike.box[3],pad=Math.min(w,h)*.018;
  const x=fitAxis(minX,maxX,left,right,w,pad,startX,startX+target.x-worldX(tip[0]));
  const y=fitAxis(minY,maxY,top,0,h,pad,startY,startY+target.y-tip[1]);
  return {height,mirror,offset(pose,weight,home){
    const footX=worldX(pose.bx),footY=pose.box[3];
    return {dx:home.x+(x(footX)-home.x)*weight-footX,dy:home.y+(y(footY)-home.y)*weight-footY};
  }};
}
