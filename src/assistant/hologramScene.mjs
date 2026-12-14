export function advanceHologram(state,dt,speaking,reduced=false,standby=false){
 const step=Math.max(0,Math.min(.05,dt));
 const target=!reduced?(speaking?1.15:standby?.55:0):0;
 const delta=step*(target?7:12);
 const velocity=reduced?0:state.velocity+Math.sign(target-state.velocity)*Math.min(Math.abs(target-state.velocity),delta);
 return {angle:state.angle+velocity*step,velocity,time:state.time+step,glow:state.glow+((speaking?1:0)-state.glow)*(1-Math.exp(-step*10))};
}
export function drawHologram(ctx,state,reduced=false){
 const {angle,time,glow}=state,cx=90,cy=87+(reduced?0:Math.sin(time*.8)*3.5),r=47;
 function project(lat,lon){const x=Math.cos(lat)*Math.cos(lon+angle),z=Math.cos(lat)*Math.sin(lon+angle),y=Math.sin(lat),tilt=.28;return {x:x*Math.cos(tilt)-y*Math.sin(tilt),y:x*Math.sin(tilt)+y*Math.cos(tilt),z};}
 function line(points){for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],front=(a.z+b.z)/2>0;ctx.beginPath();ctx.moveTo(cx+a.x*r,cy+a.y*r);ctx.lineTo(cx+b.x*r,cy+b.y*r);ctx.strokeStyle=front?`rgba(10,104,255,${.78+glow*.22})`:'rgba(16,112,244,.19)';ctx.lineWidth=front?1.05+glow*.2:.65;ctx.shadowBlur=front?2+glow*3:0;ctx.shadowColor='#24cfff';ctx.stroke();}}
 ctx.clearRect(0,0,180,180);const fill=ctx.createRadialGradient(cx-12,cy-14,3,cx,cy,r);fill.addColorStop(0,'rgba(131,224,255,.06)');fill.addColorStop(.7,'rgba(35,148,255,.05)');fill.addColorStop(1,'rgba(5,106,242,.15)');ctx.shadowBlur=0;ctx.fillStyle=fill;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
 // The inner light belongs to AI playback only. Its orbit follows the same
 // speech-driven angle, so it cannot keep circling while the user speaks.
 if(glow>.015){
  ctx.save();ctx.beginPath();ctx.arc(cx,cy,r-2,0,Math.PI*2);ctx.clip();
  const orbit=angle*1.7,lx=cx+Math.cos(orbit)*r*.32,ly=cy+Math.sin(orbit)*r*.22;
  const light=ctx.createRadialGradient(lx,ly,0,lx,ly,r*.83);
  light.addColorStop(0,`rgba(255,242,210,${glow*.98})`);
  light.addColorStop(.14,`rgba(255,189,99,${glow*.94})`);
  light.addColorStop(.4,`rgba(255,119,36,${glow*.64})`);
  light.addColorStop(1,'rgba(255,98,24,0)');
  ctx.fillStyle=light;ctx.fillRect(cx-r,cy-r,r*2,r*2);
  ctx.shadowBlur=12*glow;ctx.shadowColor='#ff9b3d';ctx.strokeStyle=`rgba(255,207,134,${glow*.7})`;ctx.lineWidth=1.7;
  ctx.beginPath();ctx.ellipse(cx,cy,r*.55,r*.22,orbit,orbit-.6,orbit+2.4);ctx.stroke();ctx.restore();
 }
 for(let l=0;l<14;l++){const points=[];for(let k=0;k<=48;k++)points.push(project(-Math.PI/2+k*Math.PI/48,l*Math.PI*2/14));line(points);}
 for(let l=-4;l<=4;l++){const points=[];for(let k=0;k<=64;k++)points.push(project(l*Math.PI/10,k*Math.PI*2/64));line(points);}
 // A single luminous meridian and unevenly spaced beacons make orientation visible
 // even at the small dock size, without changing the globe silhouette.
 const meridian=[];for(let k=0;k<=64;k++)meridian.push(project(-Math.PI/2+k*Math.PI/64,.4));
 for(let i=1;i<meridian.length;i++){const a=meridian[i-1],b=meridian[i];ctx.beginPath();ctx.moveTo(cx+a.x*r,cy+a.y*r);ctx.lineTo(cx+b.x*r,cy+b.y*r);ctx.strokeStyle=(a.z+b.z)>0?'rgba(173,246,255,.95)':'rgba(76,167,255,.22)';ctx.lineWidth=2.3;ctx.shadowBlur=5+glow*7;ctx.shadowColor='#5ceaff';ctx.stroke();}
 for(const [lat,lon] of [[.35,.4],[-.55,1.9],[.7,3.6]]){const p=project(lat,lon);if(p.z<=0)continue;ctx.fillStyle='#d7fbff';ctx.shadowBlur=7+glow*8;ctx.beginPath();ctx.arc(cx+p.x*r,cy+p.y*r,2.4,0,Math.PI*2);ctx.fill();}
 ctx.shadowBlur=4+glow*5;ctx.shadowColor='#20caff';ctx.strokeStyle=`rgba(13,135,255,${.55+glow*.3})`;ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;
}
