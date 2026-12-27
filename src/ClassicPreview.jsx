import usePhotoSpeech from './usePhotoSpeech';
import {useClassicPurchase} from './ClassicPurchase';
import LoopBlend from './LoopBlend';
import React,{useEffect,useRef,useState} from 'react';
import {backgroundFor,backgrounds,backgroundSource} from './MediaChoices';
import {musicFor,musicSource} from './MusicLibrary';
import './ClassicPreview.css';

// Estimate reading time from the script until production supplies actual speech timing.
function PhotoCaptions({script,video,playing,background}){
 const [index,setIndex]=useState(0);
 const cues=React.useMemo(()=>{
  const parts=[],chars=typeof Intl.Segmenter==='function'
   ?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(script),s=>s.segment)
   :Array.from(script);
  let line='',weight=0;
  function flush(){if(line.trim())parts.push({text:line.trim(),seconds:Math.max(2,weight/11)});line='';weight=0;}
  const size=c=>/[\u2e80-\uffff]|\p{Extended_Pictographic}/u.test(c)?2:1;
  for(const [i,c] of chars.entries()){
   if(/\s/.test(c)){
    // Keep a whole word on the current cue when it fits.
    let next=0;
    for(let j=i+1;j<chars.length&&!/\s/.test(chars[j])&&next<=32;j++)next+=size(chars[j]);
    if(c==='\n'||weight+1+next>32)flush();
    if(!line)continue;
   }
   if(weight+size(c)>32)flush();
   line+=c;weight+=size(c);
   if(/[。！？]/.test(c)||(/[.!?]/.test(c)&&/\s/.test(chars[i+1]||'')))flush();
  }
  flush();return parts;
 },[script]);
 useEffect(()=>{
  const clip=video.current;
  if(cues.length<2)return;
  if(!clip){
   if(!playing)return;
   const timer=setTimeout(()=>setIndex(i=>(i+1)%cues.length),cues[index].seconds*1000);
   return ()=>clearTimeout(timer);
  }
  let previous=0,elapsed=0;
  const total=cues.reduce((sum,c)=>sum+c.seconds,0);
  function advance(){
   // The background can loop several times during a longer message.
   if(clip.currentTime<previous&&Number.isFinite(clip.duration))elapsed+=clip.duration;
   previous=clip.currentTime;
   let t=(elapsed+previous)%total;
   setIndex(cues.findIndex(c=>(t-=c.seconds)<0));
  }
  clip.addEventListener('timeupdate',advance);
  return ()=>clip.removeEventListener('timeupdate',advance);
 },[cues,video,background?false:playing,background?0:index]);
 return <span dir="auto" aria-label="Preview subtitles">{cues[index]?.text}</span>;
}

export function PhotoPreview({plan,photoUrl}){
 const id=backgroundFor(plan),song=plan.musicEnabled?musicSource(musicFor(plan)):null;
 if(!photoUrl)return <p>Add your photo above to preview the card.</p>;
 return <section className="photo-preview" aria-label="Talking photo preview">
  <h3>Preview</h3>
  <p>Hear your message in a device voice. Your photo stays still in this preview. The finished video adds lip sync and the final voice.</p>
  <PreviewPlayer key={JSON.stringify([id,song,photoUrl,plan.script,plan.backgroundEnabled,plan.captionsEnabled])} scene={backgrounds[id]} videoSrc={backgroundSource(id)}
   background={!!plan.backgroundEnabled} captions={!!plan.captionsEnabled} photoUrl={photoUrl} song={song} message={plan.script||plan.message}/>
 </section>;
}

function PreviewPlayer({onPlayed,onStopped,scene,videoSrc,song,message,buy,photoUrl,background=true,captions=false}){
 const frame=useRef(null),video=useRef(null),audio=useRef(null),attempt=useRef(0);
 const speech=usePhotoSpeech(!!photoUrl,message);
 const [expanded,setExpanded]=useState(false);
 const returnPoint=useRef(null);
 function toggleSize(){
  if(expanded){speech.stop();pause();}
  if(!expanded)returnPoint.current={top:window.scrollY,focus:document.activeElement};
  setExpanded(!expanded);
 }
 React.useLayoutEffect(()=>{
  const box=frame.current,origin=returnPoint.current;
  if(!origin||!box.showModal)return;
  // Switch dialog modes after sizing the player. Native show() would scroll to its first button.
  box.close();
  if(expanded)box.showModal();
  else{
   box.open=true;
   origin.focus?.focus({preventScroll:true});
   returnPoint.current=null;
  }
  window.scrollTo({top:origin.top,behavior:'instant'});
 },[expanded]);
 const [playing,setPlaying]=useState(false),[error,setError]=useState(false);
 function pause(){
  attempt.current++;
  speech.pause();
  video.current?.pause();
  audio.current?.pause();
  setPlaying(false);
  onStopped?.();
 }
 useEffect(()=>{
  const clip=video.current,track=audio.current;
  const root=frame.current.closest('[data-classic-scroll],.simple-atmosphere');
  function sample(event){
   if(event.target.matches('.media-choices audio'))pause();
  }
  function hide(){if(document.hidden)pause();}
  root?.addEventListener('play',sample,true);
  document.addEventListener('visibilitychange',hide);
  return ()=>{
   attempt.current++;
   root?.removeEventListener('play',sample,true);
   document.removeEventListener('visibilitychange',hide);
   clip?.pause();
   track?.pause();
  };
 },[]);
 async function play(){
  if(!expanded)toggleSize();
  const clip=video.current,track=audio.current,token=++attempt.current;
  frame.current.closest('[data-classic-scroll],.simple-atmosphere')?.querySelectorAll('.media-choices audio').forEach(a=>{if(!a.paused)a.pause();});
  setPlaying(true);
  setError(false);
  try{
   // Start both within the tap, before yielding user activation on mobile.
   const mixing=speech.start(track,()=>{
    pause();
    if(clip)clip.currentTime=0;
    if(track)track.currentTime=0;
   });
   await Promise.all([mixing,clip?.play(),track?.play()]);
   if(token===attempt.current)onPlayed?.();
  }catch{
   if(token!==attempt.current)return;
   speech.stop();pause();
   setError(true);
  }
 }
 function interrupted(event){
  if(playing&&event.currentTarget.paused)pause();
 }
 const media=<><video ref={video} preload="none" playsInline muted loop poster={scene.poster||videoSrc.replace('.mp4','.jpg')}
   src={videoSrc} aria-label="Preview background" onPause={interrupted}/>
  <LoopBlend video={video}/></>;
 return <div className="classic-player-slot"><dialog open ref={frame} style={{'--poster':!background?'none':'url('+(scene.poster||videoSrc.replace('.mp4','.jpg'))+')'}} aria-label="Card player" onCancel={e=>{e.preventDefault();toggleSize();}} data-expanded={expanded} className="classic-frame" data-card-preview="true" data-playing={playing}>
  {photoUrl?<div className="photo-scene-layout" data-background={background} data-captions={captions}>
   {background&&media}
   <img src={photoUrl} alt="Your photo over the selected background"/>
   {captions&&<PhotoCaptions script={message} video={video} playing={playing} background={background}/>}
  </div>:media}
  {song&&<audio ref={audio} preload="none" loop src={song} onPause={interrupted}/>}
  <button className="classic-expand" type="button" onClick={toggleSize}>
   <span aria-hidden="true">{expanded?'✕':'⛶'}</span> {expanded?'Close':'Full screen'}
  </button>
  {!photoUrl&&<blockquote tabIndex={0} dir="auto">{message}</blockquote>}
  {speech.notice&&<span role="alert">{speech.notice}</span>}
  {error&&<span role="alert">Couldn’t play the preview. Tap to retry.</span>}
  {expanded&&buy&&<div className="classic-modal-buy">{buy(pause)}</div>}
  <button type="button" className="classic-play" onClick={playing?pause:play}>
   <span aria-hidden="true">{playing?'Ⅱ':'▶'}</span> {playing?'Pause preview':'Play preview'}
  </button>
 </dialog></div>;
}

export default function ClassicPreview({plan,checkoutApi,onPlayed,onStopped}){
 const buy=useClassicPurchase(checkoutApi,plan);
 const id=backgroundFor(plan),scene=backgrounds[id],music=musicFor(plan);
 const song=plan.musicEnabled?musicSource(music):null;
 return <section className="classic-preview" aria-labelledby="classic-preview-title">
  <span className="simple-kicker">YOUR CARD</span>
  <h3 id="classic-preview-title">Preview</h3>
  <PreviewPlayer onPlayed={onPlayed} onStopped={onStopped} buy={buy} key={id+':'+song} scene={scene} videoSrc={backgroundSource(id)} song={song} message={plan.message}/>
  <div className="classic-summary">
   <div><small>Music</small><strong>{song?music.name:'No background music'}</strong></div>
   <div><small>Background</small><strong>{scene.name}</strong></div>
  </div>
  {scene.category==='drone'&&<p className="classic-caption">Drone footage by {scene.artist} · <a href={'/flights.html#'+id} target="_blank" rel="noreferrer">CC BY 3.0 · Edited excerpt</a></p>}
  {plan.message!==plan.script&&<details><summary>Spoken words</summary><p dir="auto">{plan.script}</p></details>}
  <p className="classic-caption">{song?'Play your message and background with the selected music.':'Music is off for this preview.'} Narration and timed subtitles are added during production.</p>
  {buy&&<div className="classic-buy">{buy()}</div>}
 </section>;
}
