import React,{useEffect,useRef,useState} from 'react';
import {loadDraftPhoto} from './draftPhoto';
import './TalkingPhoto.css';

// Match lib/voices.js on the production server.
export const voices=[
 {id:'male_deep',name:'Ash',label:'Male'},
 {id:'female_soft',name:'Coral',label:'Female'}
];

export function VoiceChoice({value,onChange}){
 const root=useRef(null);
 const [playing,setPlaying]=useState(''),[error,setError]=useState('');
 useEffect(()=>{
  const box=root.current,area=box.closest('.simple-atmosphere')||box;
  function solo(e){
   if(e.target.tagName==='AUDIO')area.querySelectorAll('audio').forEach(a=>{if(a!==e.target&&!a.paused)a.pause();});
  }
  area.addEventListener('play',solo,true);
  return ()=>{area.removeEventListener('play',solo,true);box.querySelectorAll('audio').forEach(a=>a.pause());};
 },[]);
 async function listen(e,voice){
  const audio=e.currentTarget.nextElementSibling;
  setError('');
  if(playing===voice.id){audio.pause();return;}
  try{audio.currentTime=0;await audio.play();}
  catch(err){if(err.name!=='AbortError')setError('Unable to play '+voice.name+'. Tap Listen to retry.');}
 }
 return <fieldset className="tp-voices" ref={root}>
  <legend>Choose your voice</legend>
  <p>Listen to both AI samples, then select the voice for your photo.</p>
  {voices.map(v=><div className="tp-option" key={v.id} data-picked={value===v.id}>
   <label><input type="radio" name="photo-voice" aria-label={v.label+" "+v.name} value={v.id} checked={value===v.id} onChange={()=>onChange(v.id)}/>
    <span>{v.label}<small>{v.name}</small></span></label>
   <button type="button" aria-label={(playing===v.id?'Stop ':'Listen to ')+v.name} onClick={e=>listen(e,v)}>
    {playing===v.id?'■ Stop':'▶ Listen'}
   </button>
   <audio preload="none" src={'https://cdn.openai.com/API/docs/audio/'+v.name.toLowerCase()+'.wav'}
    onPlay={()=>setPlaying(v.id)} onPause={()=>setPlaying(p=>p===v.id?'':p)} onEnded={()=>setPlaying('')}/>
  </div>)}
  {error&&<p role="alert">{error}</p>}
 </fieldset>;
}

export async function portraitDigest(file){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).join('.');
}
function useOrderPhoto(orderId){
 const [url,setUrl]=useState('');
 useEffect(()=>{
  let stale=false,objectUrl;
  async function restore(){
   const record=JSON.parse(sessionStorage.getItem('dmc:photo-attempt'));
   if(!orderId||record?.orderId!==orderId||!record.photoHash)return;
   const photo=await loadDraftPhoto();
   if(!photo?.consent||await portraitDigest(photo.file)!==record.photoHash||stale)return;
   objectUrl=URL.createObjectURL(photo.file);setUrl(objectUrl);
  }
  restore().catch(()=>{});
  return ()=>{stale=true;if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[orderId]);
 return url;
}

export function PhotoProgress({orderId,status}){
 const photo=useOrderPhoto(orderId);
 const paid=status?.paymentStatus==='paid';
 const stage=!paid?0:status.step==='creating_photo_video'?3:
  ['building_message','generating_tts','creating_subtitles','padding_audio'].includes(status.step)?2:1;
 const steps=['Confirming payment','Waiting for production','Preparing your message','Animating your photo and finishing the video'];
 return <section className="tp-progress" aria-label="Talking Photo progress">
  <div className="tp-halo" aria-hidden="true">
   {photo?<img src={photo} alt=""/>:<span>✉</span>}
   <i>✦</i><i>✦</i><i>✦</i>
  </div>
  <h1 role="status">{['Checking your payment…','Your card is in the queue','Preparing your message…','Your photo is coming to life…'][stage]}</h1>
  <ol>{steps.map((s,i)=><li key={s} aria-current={i===stage?'step':undefined} data-done={i<stage}>
   <b aria-hidden="true">{i<stage?'✓':''}</b>{i===0&&paid?'Payment confirmed':i===1&&stage>1?'Production started':s}
  </li>)}</ol>
  <p>This page updates automatically. Keep this private link to come back to your card.</p>
 </section>;
}
