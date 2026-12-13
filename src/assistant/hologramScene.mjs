export function advanceHologram(state,dt,speaking,reduced=false){
 const step=Math.max(0,Math.min(.05,dt));
 const velocity=speaking&&!reduced?state.velocity+(.33-state.velocity)*Math.min(1,step*2):0;
 return {angle:state.angle+velocity*step,velocity,time:state.time+step,glow:state.glow+((speaking?1:0)-state.glow)*Math.min(1,step*2)};
}
export function drawHologram(ctx,state,reduced=false){
 const {angle,time,glow}=state,cx=90,cy=87+(reduced?0:Math.sin(time*.8)*3.5),r=47;
 function project(lat,lon){const x=Math.cos(lat)*Math.cos(lon+angle),z=Math.cos(lat)*Math.sin(lon+angle),y=Math.sin(lat),tilt=.28;return {x:x*Math.cos(tilt)-y*Math.sin(tilt),y:x*Math.sin(tilt)+y*Math.cos(tilt),z};}
 function line(points){for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],front=(a.z+b.z)/2>0;ctx.beginPath();ctx.moveTo(cx+a.x*r,cy+a.y*r);ctx.lineTo(cx+b.x*r,cy+b.y*r);ctx.strokeStyle=front?`rgba(10,104,255,${.78+glow*.22})`:'rgba(16,112,244,.19)';ctx.lineWidth=front?1.05+glow*.2:.65;ctx.shadowBlur=front?2+glow*3:0;ctx.shadowColor='#24cfff';ctx.stroke();}}
 ctx.clearRect(0,0,180,180);const fill=ctx.createRadialGradient(cx-12,cy-14,3,cx,cy,r);fill.addColorStop(0,'rgba(131,224,255,.06)');fill.addColorStop(.7,'rgba(35,148,255,.05)');fill.addColorStop(1,'rgba(5,106,242,.15)');ctx.shadowBlur=0;ctx.fillStyle=fill;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
 for(let l=0;l<14;l++){const points=[];for(let k=0;k<=48;k++)points.push(project(-Math.PI/2+k*Math.PI/48,l*Math.PI*2/14));line(points);}
 for(let l=-4;l<=4;l++){const points=[];for(let k=0;k<=64;k++)points.push(project(l*Math.PI/10,k*Math.PI*2/64));line(points);}
 ctx.shadowBlur=4+glow*5;ctx.shadowColor='#20caff';ctx.strokeStyle=`rgba(13,135,255,${.55+glow*.3})`;ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;
}
