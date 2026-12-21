import LoopBlend from './LoopBlend';
import React,{useState,useRef,useEffect} from "react";
import MusicLibrary,{musicFor,musicSource,MusicCredit,soloMusic} from "./MusicLibrary";
import useMediaVisible from './useMediaVisible';
import tracks from "./music-catalog.json";
import flights from "./drone-catalog.json";
import landscapes from "./scenic-catalog.json";
import scenes from "./video-catalog.json";
import {collection} from "./CollectionStudio";
const scenic=[...flights,...landscapes];
export const backgrounds={blossoms:{name:"Pink blossoms",file:"blossoms.mp4"},butterflies:{name:"Butterfly garden",file:"butterflies.mp4",category:"garden"},...Object.fromEntries([...scenes,...scenic].map(s=>[s.id,{...s,src:"/video-library/"+s.file,poster:"/video-library/"+s.poster}]))};
backgrounds.blossoms.category="flowers";
export function backgroundSource(id){return backgrounds[id]?.src||"/backgrounds/"+backgrounds[id].file;}
export function backgroundFor(plan){return backgrounds[plan.backgroundId]?plan.backgroundId:["romantic","sympathy","calm"].includes(plan.tone)?"butterflies":"blossoms";}
function SceneSample({id,poster}){
 const ref=useRef(null);
 const visible=useMediaVisible(ref);
 React.useLayoutEffect(()=>{
  const clip=ref.current;
  if(!visible)return;
  if(!clip.autoplay)clip.play().catch(()=>{});
  return ()=>clip.pause();
 },[visible]);
 return <><video ref={ref} data-assistant-scene={id} aria-hidden="true" muted playsInline loop preload="none" autoPlay={typeof IntersectionObserver==='undefined'} poster={poster} src={backgroundSource(id)}/><LoopBlend video={ref} small/></>;
}
export default function MediaChoices({classic=false,talkingPhoto=false,photoUrl,plan,onChange,audioLabel="Your background music",readOnly=false}){
 const background=backgroundFor(plan),music=musicFor(plan);
 const galleryMode=classic||talkingPhoto;
 const [showLayout,setShowLayout]=useState(false);
 const [sceneCategory,setSceneCategory]=useState("all");
 const [sample,setSample]=useState(talkingPhoto?background:flights[0].id);
 function selectScene(id,visualReason,tile){
  const list=gallery.current;
  if(talkingPhoto&&tile&&list&&(tile.offsetLeft<list.scrollLeft||tile.offsetLeft+tile.offsetWidth>list.scrollLeft+list.clientWidth)){
   list.scrollLeft=tile.offsetLeft;
  }
  if(galleryMode){
   const clip=gallery.current?.querySelector('video');
   if(id===background&&clip?.paused)clip.play().catch(()=>{});
   setSample(id);
  }
  onChange({...plan,backgroundId:id,visualReason});
 }
 const gallery=useRef(null),menuTarget=useRef(null);
 const choices=galleryMode?[...scenic.map(s=>[s.id,backgrounds[s.id]]),...Object.entries(backgrounds).filter(([,s])=>!s.scenic)]:Object.entries(backgrounds).filter(([id,s])=>!s.scenic||id===background);
 const visible=choices.filter(([,s])=>sceneCategory==='all'||s.category===sceneCategory);
 useEffect(()=>{
  const list=gallery.current;
  if(!galleryMode||!list)return;
  if(sceneCategory==='all'){list.scrollLeft=0;return;}
  const selected=list.querySelector('[aria-pressed="true"]');
  list.scrollLeft=selected?selected.offsetLeft:0;
 },[sceneCategory,galleryMode]);
 // Menu changes reveal the new selection after filters reset.
 useEffect(()=>{
  const list=gallery.current;
  if(!galleryMode||!list||menuTarget.current!==background)return;
  menuTarget.current=null;
  const selected=list.querySelector('[aria-pressed="true"]');
  if(selected)list.scrollLeft=selected.offsetLeft;
 },[background,galleryMode]);
 function browse(direction){
  const list=gallery.current;
  const step=list.children[1]?.offsetLeft||list.clientWidth;
  list.scrollBy({left:direction*step,behavior:'smooth'});
 }
 const scene=backgrounds[background];
 const explanation=talkingPhoto&&<div className="photo-scene-intro">
  <h3>Background for your talking photo</h3>
  <p>This video plays behind your photo. Your photo stays in the center, with subtitles below.</p>
 </div>;
 const credit=talkingPhoto&&scene.category==='drone'&&<p>Drone footage by {scene.artist} · <a href={'/flights.html#'+background} target="_blank" rel="noreferrer">CC BY 3.0 · Edited excerpt</a></p>;
 if(readOnly)return <div className="media-choices"><p><strong>Music</strong> · {plan.musicEnabled?music.name:"No background music"}</p>{plan.musicEnabled&&<audio key={music.id} controls preload="none" src={musicSource(music)} aria-label={audioLabel} onPlay={soloMusic}/>}{plan.musicEnabled&&<MusicCredit track={music}/>}{explanation}<p><strong>Background sample</strong> · {backgrounds[background].name}</p><video data-assistant-scene={background} key={background} controls playsInline muted loop preload="none" src={backgroundSource(background)} aria-label="Selected background video" style={{width:"100%",maxHeight:240,borderRadius:14}}/>{credit}<p className="concierge-disclosure">This is a background-only sample, not your finished card. Your finished card includes the spoken message, music and timed subtitles. Production starts after your order is confirmed.</p></div>;
 return <div className="media-choices" data-photo-scenes={talkingPhoto||undefined}>
 {classic&&<div className="classic-section" data-classic-music=""><span className="simple-kicker">THE SOUND</span><h3>Music</h3></div>}
 <label className="field">Choose background music<select value={plan.musicId||plan.tone} onChange={e=>onChange({...plan,...(classic?{musicEnabled:true}:{}),...(collection[e.target.value]?{tone:e.target.value,musicId:""}:{musicId:e.target.value}),musicReason:"You selected this instrumental from our collection."})}>{Object.entries(collection).map(([id,item])=><option key={id} value={id}>{item.name} · {item.label}</option>)}<optgroup label="Music library">{tracks.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</optgroup></select></label><MusicLibrary plan={plan} onChange={onChange}/><label><input type="checkbox" checked={plan.musicEnabled} onChange={e=>onChange({...plan,musicEnabled:e.target.checked})}/> Include background music</label>{plan.musicEnabled&&<audio key={music.id} controls preload="none" src={musicSource(music)} aria-label={audioLabel} onPlay={soloMusic}/>}
 {classic&&<div className="classic-section" data-classic-background=""><span className="simple-kicker">THE SCENE</span><h3>Background</h3></div>}
 {explanation}
 <label className="field">Choose background video<select value={background} onChange={e=>{menuTarget.current=e.target.value;setSceneCategory("all");selectScene(e.target.value,"You selected this nature scene from our collection.");}}>{choices.map(([id,item])=><option key={id} value={id}>{item.name}</option>)}</select></label><div className="media-category-buttons" role="group" aria-label="Video themes">{Object.entries({all:"All scenes",...(galleryMode?{drone:"Drone flights",mountain:"Mountains",ocean:"Ocean"}:{}),flowers:"Flowers",garden:galleryMode?"Meadows & gardens":"Gardens",water:"Water & rivers",sky:"Sky & sunset",forest:"Forests"}).filter(([id])=>id==="all"||Object.values(backgrounds).some(s=>s.category===id)).map(([id,label])=><button type="button" key={id} aria-pressed={sceneCategory===id} onClick={()=>setSceneCategory(id)}>{label}</button>)}</div>
 {galleryMode&&<div className="scenic-nav">
  <span>{visible.length} {visible.length===1?'scene':'scenes'} · Tap to select</span>
  {visible.length>1&&<><button type="button" aria-label="Previous scenes" onClick={()=>browse(-1)}>‹</button>
  <button type="button" aria-label="Next scenes" onClick={()=>browse(1)}>›</button></>}
 </div>}
 <div ref={gallery} className="scene-grid">{visible.map(([id,s])=>{
  const poster=s.poster||'/backgrounds/'+id+'.jpg';
  return <button type="button" className="scene-choice" aria-label={s.name} key={id} aria-pressed={id===background}
   onClick={e=>selectScene(id,"You selected this background scene.",e.currentTarget)}>
   {galleryMode&&id===background&&sample===id&&!(talkingPhoto&&photoUrl&&showLayout)
    ?<SceneSample id={id} poster={poster}/>
    :(s.poster||galleryMode)&&<img src={poster} alt="" loading="lazy" decoding="async"/>}
   {s.category==="drone"&&<span className="flight-tag">DRONE</span>}{s.name}
  </button>;
 })}</div>
 {talkingPhoto&&<>
  <p><strong>Selected background · {scene.name}</strong></p>
  {credit}
  {photoUrl&&<>
   <button type="button" className="text-button" aria-expanded={showLayout} onClick={()=>setShowLayout(!showLayout)}>{showLayout?'Close layout preview':'Preview with my photo'}</button>
   {showLayout&&<>
    <div className="photo-scene-layout">
     <SceneSample key={background} id={background} poster={scene.poster||'/backgrounds/'+background+'.jpg'}/>
     <img src={photoUrl} alt="Your photo over the selected background"/>
     <span>Subtitles appear here</span>
    </div>
    <p>Layout preview only. Your photo will speak in the finished video.</p>
   </>}
  </>}
 </>}
 {!galleryMode&&<><video data-assistant-scene={background} key={background} controls playsInline muted loop preload="none" src={backgroundSource(background)} aria-label="Selected background video" style={{width:"100%",maxHeight:240,borderRadius:14}}/><p className="concierge-disclosure">Watch the scene and listen to the music before choosing. These are separate samples without narration or subtitles; your finished card combines them with your spoken message and timed subtitles. Other settings can be requested, and we’ll suggest the closest available scene.</p></>}</div>;
}
