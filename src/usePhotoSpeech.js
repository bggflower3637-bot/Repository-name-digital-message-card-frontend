import {useEffect,useRef,useState} from 'react';

export function speechLanguage(text){
 if(/[가-힣]/.test(text))return 'ko-KR';
 if(/[ぁ-ヿ]/.test(text))return 'ja-JP';
 if(/[一-鿿]/.test(text))return 'zh-CN';
 if(/[А-Яа-я]/.test(text))return 'ru-RU';
 if(/[\u0600-\u06ff]/.test(text))return 'ar';
 if(/[¿¡ñ]|\b(feliz|cumpleaños|gracias|querida|quiero|para|siempre)\b/i.test(text))return 'es-US';
 if(/\b(joyeux|anniversaire|merci|bonjour|amour)\b/i.test(text))return 'fr-FR';
 return 'en-US';
}

// iOS can ignore HTMLMediaElement.volume. Attenuate the music source itself.
export function quietMusic(track,mixer){
 if(!track)return;
 if(mixer.current)return mixer.current.resume();
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(Audio){
  const ctx=new Audio();
  try{
   const gain=ctx.createGain();
   gain.gain.value=.12;
   ctx.createMediaElementSource(track).connect(gain).connect(ctx.destination);
   mixer.current=ctx;
   return ctx.resume();
  }catch{ctx.close().catch(()=>{});}
 }
 track.volume=.12;
 if(track.volume>.2)track.muted=true;
}

export default function usePhotoSpeech(enabled,text){
 const active=useRef(),mixer=useRef(),[notice,setNotice]=useState('');
 function stop(){
  if(!active.current)return;
  active.current=null;
  window.speechSynthesis?.cancel();
 }
 useEffect(()=>()=>{stop();mixer.current?.close().catch(()=>{});mixer.current=null;},[]);
 function start(track,finish){
  if(!enabled)return;
  const synth=window.speechSynthesis;
  const unavailable='Voice preview is unavailable. Check your device’s speech settings or try another browser.';
  if(!synth||!window.SpeechSynthesisUtterance)setNotice(unavailable);
  else{
   setNotice('');
   if(active.current&&synth.paused){synth.resume();}
   else{
    stop();
    const line=new window.SpeechSynthesisUtterance(text);
    line.lang=speechLanguage(text);
    line.onend=()=>{if(active.current===line){active.current=null;finish();}};
    line.onerror=()=>{if(active.current===line){active.current=null;setNotice(unavailable);}};
    active.current=line;
    try{synth.speak(line);}catch{active.current=null;setNotice(unavailable);}
   }
  }
  return quietMusic(track,mixer);
 }
 return {notice,start,stop,pause(){if(active.current)window.speechSynthesis.pause();}};
}
