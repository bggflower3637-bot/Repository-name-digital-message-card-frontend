import {useClassicPurchase} from './ClassicPurchase';
import LoopBlend from './LoopBlend';
import React,{useEffect,useRef,useState} from 'react';
import {backgroundFor,backgrounds,backgroundSource} from './MediaChoices';
import {musicFor,musicSource} from './MusicLibrary';
import './ClassicPreview.css';

function PreviewPlayer({scene,videoSrc,song,message,buy}){
 const frame=useRef(null),video=useRef(null),audio=useRef(null),attempt=useRef(0);
 const [expanded,setExpanded]=useState(false);
 const returnPoint=useRef(null);
 function toggleSize(){
  if(expanded&&playing)pause();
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
  video.current?.pause();
  audio.current?.pause();
  setPlaying(false);
 }
 useEffect(()=>{
  const clip=video.current,track=audio.current;
  const root=clip.closest('[data-classic-scroll]');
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
   clip.pause();
   track?.pause();
  };
 },[]);
 async function play(){
  if(!expanded)toggleSize();
  const clip=video.current,track=audio.current,token=++attempt.current;
  clip.closest('[data-classic-scroll]')?.querySelectorAll('.media-choices audio').forEach(a=>{if(!a.paused)a.pause();});
  setPlaying(true);
  setError(false);
  try{
   // Start both within the tap, before yielding user activation on mobile.
   await Promise.all([clip.play(),track?.play()]);
  }catch{
   if(token!==attempt.current)return;
   pause();
   setError(true);
  }
 }
 function interrupted(event){
  if(playing&&event.currentTarget.paused)pause();
 }
 return <div className="classic-player-slot"><dialog open ref={frame} style={{'--poster':'url('+(scene.poster||videoSrc.replace('.mp4','.jpg'))+')'}} aria-label="Card player" onCancel={e=>{e.preventDefault();toggleSize();}} data-expanded={expanded} className="classic-frame" data-card-preview="true" data-playing={playing}>
  <video ref={video} preload="none" playsInline muted loop poster={scene.poster}
   src={videoSrc} aria-label="Preview background" onPause={interrupted}/>
  <LoopBlend video={video}/>
  {song&&<audio ref={audio} preload="none" loop src={song} onPause={interrupted}/>}
  <button className="classic-expand" type="button" onClick={toggleSize}>
   <span aria-hidden="true">{expanded?'✕':'⛶'}</span> {expanded?'Close':'Full screen'}
  </button>
  <blockquote tabIndex={0} dir="auto">{message}</blockquote>
  {error&&<span role="alert">Couldn’t play the preview. Tap to retry.</span>}
  {expanded&&buy&&<div className="classic-modal-buy">{buy(pause)}</div>}
  <button type="button" className="classic-play" onClick={playing?pause:play}>
   <span aria-hidden="true">{playing?'Ⅱ':'▶'}</span> {playing?'Pause preview':'Play preview'}
  </button>
 </dialog></div>;
}

export default function ClassicPreview({plan,checkoutApi}){
 const buy=useClassicPurchase(checkoutApi,plan);
 const id=backgroundFor(plan),scene=backgrounds[id],music=musicFor(plan);
 const song=plan.musicEnabled?musicSource(music):null;
 return <section className="classic-preview" aria-labelledby="classic-preview-title">
  <span className="simple-kicker">YOUR CARD</span>
  <h3 id="classic-preview-title">Preview</h3>
  <PreviewPlayer buy={buy} key={id+':'+song} scene={scene} videoSrc={backgroundSource(id)} song={song} message={plan.message}/>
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
