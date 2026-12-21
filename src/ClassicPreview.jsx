import React,{useEffect,useRef,useState} from 'react';
import {backgroundFor,backgrounds,backgroundSource} from './MediaChoices';
import {musicFor,musicSource} from './MusicLibrary';
import './ClassicPreview.css';

function PreviewPlayer({scene,videoSrc,song,message}){
 const frame=useRef(null),video=useRef(null),audio=useRef(null),attempt=useRef(0);
 const [expanded,setExpanded]=useState(false);
 function toggleSize(){
  const box=frame.current;
  if(box.showModal&&box.show){
   box.close();
   if(expanded)box.show();
   else box.showModal();
  }
  setExpanded(!expanded);
 }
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
 function align(){
  const clip=video.current,track=audio.current;
  if(!track||!clip||!track.duration||!clip.duration)return;
  const position=track.currentTime%clip.duration;
  if(Math.abs(clip.currentTime-position)>.4&&!clip.seeking)clip.currentTime=position;
 }
 async function play(){
  const clip=video.current,track=audio.current,token=++attempt.current;
  clip.closest('[data-classic-scroll]')?.querySelectorAll('.media-choices audio').forEach(a=>{if(!a.paused)a.pause();});
  setPlaying(true);
  setError(false);
  try{
   // Start both within the tap, before yielding user activation on mobile.
   await Promise.all([clip.play(),track?.play()]);
   if(token===attempt.current)align();
  }catch{
   if(token!==attempt.current)return;
   pause();
   setError(true);
  }
 }
 function interrupted(event){
  if(playing&&event.currentTarget.paused)pause();
 }
 return <dialog open ref={frame} style={{'--poster':'url('+(scene.poster||videoSrc.replace('.mp4','.jpg'))+')'}} aria-label="Card player" onCancel={e=>{e.preventDefault();toggleSize();}} data-expanded={expanded} className="classic-frame" data-card-preview="true" data-playing={playing}>
  <video ref={video} preload="metadata" playsInline muted loop poster={scene.poster}
   src={videoSrc} aria-label="Preview background" onPause={interrupted}/>
  {song&&<audio ref={audio} preload="none" loop src={song} onPause={interrupted} onTimeUpdate={align}/>}
  <button className="classic-expand" type="button" onClick={toggleSize}>
   <span aria-hidden="true">{expanded?'✕':'⛶'}</span> {expanded?'Close':'Full screen'}
  </button>
  <blockquote tabIndex={0} dir="auto">{message}</blockquote>
  {error&&<span role="alert">Couldn’t play the preview. Tap to retry.</span>}
  <button type="button" className="classic-play" onClick={playing?pause:play}>
   <span aria-hidden="true">{playing?'Ⅱ':'▶'}</span> {playing?'Pause preview':'Play preview'}
  </button>
 </dialog>;
}

export default function ClassicPreview({plan}){
 const id=backgroundFor(plan),scene=backgrounds[id],music=musicFor(plan);
 const song=plan.musicEnabled?musicSource(music):null;
 return <section className="classic-preview" aria-labelledby="classic-preview-title">
  <span className="simple-kicker">YOUR CARD</span>
  <h3 id="classic-preview-title">Preview</h3>
  <PreviewPlayer key={id+':'+song} scene={scene} videoSrc={backgroundSource(id)} song={song} message={plan.message}/>
  <div className="classic-summary">
   <div><small>Music</small><strong>{song?music.name:'No background music'}</strong></div>
   <div><small>Background</small><strong>{scene.name}</strong></div>
  </div>
  {scene.category==='drone'&&<p className="classic-caption">Drone footage by {scene.artist} · <a href={'/flights.html#'+id} target="_blank" rel="noreferrer">CC BY 3.0 · Edited excerpt</a></p>}
  {plan.message!==plan.script&&<details><summary>Spoken words</summary><p dir="auto">{plan.script}</p></details>}
  <p className="classic-caption">{song?'Play your message and background with the selected music.':'Music is off for this preview.'} Narration and timed subtitles are added during production.</p>
 </section>;
}
