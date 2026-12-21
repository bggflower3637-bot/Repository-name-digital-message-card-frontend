import React,{useLayoutEffect,useRef} from 'react';

// Dissolve into a single cached opening frame. Native looping keeps the
// decoder, music and message running without extra seeks or a second player.
export default function LoopBlend({video,small=false}){
 const layer=useRef(null);
 useLayoutEffect(()=>{
  const clip=video.current,canvas=layer.current;
  let captured=false,frame;
  function capture(){
   if(captured||clip.currentTime>.2||!clip.videoWidth||!clip.videoHeight)return;
   const scale=Math.min(1,(small?480:1280)/Math.max(clip.videoWidth,clip.videoHeight));
   canvas.width=Math.round(clip.videoWidth*scale);
   canvas.height=Math.round(clip.videoHeight*scale);
   try{
    const context=canvas.getContext('2d');
    if(!context)return;
    context.drawImage(clip,0,0,canvas.width,canvas.height);
    captured=true;
   }catch{/* Native playback still works when the frame is unavailable. */}
  }
  function update(){
   cancelAnimationFrame(frame);
   if(!captured||!Number.isFinite(clip.duration))return;
   const remaining=clip.duration-clip.currentTime;
   const fade=Math.min(.7,clip.duration/4);
   const amount=fade>0?Math.max(0,Math.min(1,1-remaining/fade)):0;
   canvas.style.opacity=String(amount*amount*(3-2*amount));
   // Only run animation frames near the seam. timeupdate wakes us each loop.
   if(!clip.paused&&remaining<fade+.35)frame=requestAnimationFrame(update);
  }
  const events={loadeddata:capture,playing:()=>{capture();update();},timeupdate:update,seeked:update,pause:update};
  for(const [name,fn] of Object.entries(events))clip.addEventListener(name,fn);
  if(clip.readyState>=2)capture();
  return ()=>{
   cancelAnimationFrame(frame);
   for(const [name,fn] of Object.entries(events))clip.removeEventListener(name,fn);
  };
 },[video,small]);
 return <canvas ref={layer} className="loop-blend" aria-hidden="true"/>;
}
