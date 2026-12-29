import {lyricsHint} from './dmcAdapter.mjs';
import {viewportContext} from './viewportContext.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {createAssistantEngine} from './core.mjs';
import {dmcAdapter,selectors} from './dmcAdapter.mjs';
import './OnlineAssistant.css';
const METRICS='dmc:assistant-v1:metrics';
export default function OnlineAssistant({compact=false,textBusy=false,intent,mode,snapshot,voiceActive,onEnable,onMyself,onVoice,onStopVoice,onSuggestion}){
 const [consent,setConsent]=useState(false),[analytics,setAnalytics]=useState(false),[message,setMessage]=useState(null),[anchor,setAnchor]=useState(null);
 const [voiceTried,setVoiceTried]=useState(false);
 useEffect(()=>{if(voiceActive)setVoiceTried(true);},[voiceActive]);
 const suggestion=useRef(onSuggestion);suggestion.current=onSuggestion;
 const engine=useRef(null);if(!engine.current)engine.current=createAssistantEngine({adapter:dmcAdapter((target,text)=>suggestion.current?.(target,text))});
 const state=useRef(snapshot);state.current=snapshot;
 const metricsEnabled=useRef(analytics);metricsEnabled.current=analytics;
 useEffect(()=>{try{const saved=JSON.parse(sessionStorage.getItem(METRICS)||'null');if(saved?.expiresAt<=Date.now())sessionStorage.removeItem(METRICS);}catch{sessionStorage.removeItem(METRICS);}},[]);
 useEffect(()=>{engine.current.setMode(mode);if(consent&&mode==='ai')engine.current.update(snapshot);if(mode!=='ai'){setMessage(null);setAnchor(null);}},[snapshot,mode,consent]);
 useEffect(()=>{
  setMessage(null);
  const reviewed=snapshot.classicPlayback==='review';
  if((!consent&&!reviewed)||mode!=='ai'||voiceActive)return;
  if(snapshot.product==='classic'&&snapshot.stage==='message_review'){
   const update=()=>{
    const view=viewportContext();
    if(reviewed){
     const id='classic_buy',ko=navigator.language.startsWith('ko');
     const direction=view.disabled.includes(id)?'':view.visible.includes(id)?(ko?'마음에 드시면 Buy Classic을 눌러주세요.':'If you like it, tap Buy Classic.'):
      view.below.includes(id)?(ko?'아래로 스크롤하면 Buy Classic이 있습니다.':'Scroll down for Buy Classic.'):
      view.above.includes(id)?(ko?'위로 스크롤하면 Buy Classic이 있습니다.':'Scroll up for Buy Classic.'):'';
     setMessage({text:ko?'구매 전 마지막 미리보기를 보셨습니다. '+direction+' 결제 후 완성본을 확인하고 보내실 수 있어요.':
      'That was your last preview before purchase. '+direction+' After payment, review the finished video before sending.'});
     return;
    }
    const hints={
     contacts:'Check your request details. You can still change your card above.',
     classic_preview:'Play the preview. If you like it, choose Buy Classic when shown. Review the finished card before sending it.',
     backgrounds:'Pick a background here. Your preview updates below.',
     music:'Choose music here, or turn it off. Backgrounds follow the music.',
     message:'Review your words here. Scroll down to choose music.'
    };
    const id=Object.keys(hints).find(id=>view.visible.includes(id));
    setMessage(id?{text:hints[id]}:null);
   };
   let frame;
   const refresh=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update);};
   const events=['scroll','resize','conversation-layout','change'];
   events.forEach(event=>window.addEventListener(event,refresh,true));refresh();
   return ()=>{events.forEach(event=>window.removeEventListener(event,refresh,true));cancelAnimationFrame(frame);};
  }
  let lastScroll=0,lastPersist=0;
  const knownTarget=node=>{if(!(node instanceof Element)||node.closest('.online-assistant'))return '';return Object.keys(selectors).find(key=>node.closest(selectors[key]))||'';};
  const click=event=>{const target=knownTarget(event.target);if(target)engine.current.record({type:target==='back'?'back':'click',target});};
  const input=event=>{const target=knownTarget(event.target);if(['story','lyrics','message'].includes(target))engine.current.record({type:'input',target});};
  const scroll=()=>{if(Date.now()-lastScroll<5000)return;lastScroll=Date.now();engine.current.record({type:'scroll'});};
  document.addEventListener('click',click,true);document.addEventListener('input',input,true);window.addEventListener('scroll',scroll,{passive:true});
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){engine.current.record({type:'visible',target:entry.target.dataset.assistantTarget});observer.unobserve(entry.target);}},{threshold:.6}):null;
  for(const [key,selector]of Object.entries(selectors)){const node=document.querySelector(selector);if(node){node.dataset.assistantTarget=key;observer?.observe(node);}}
  const timer=setInterval(()=>{
   const next=engine.current.tick({voiceActive,hidden:document.hidden});if(next)setMessage(next);
   if(metricsEnabled.current&&Date.now()-lastPersist>=10000){lastPersist=Date.now();try{sessionStorage.setItem(METRICS,JSON.stringify({expiresAt:Date.now()+86400000,report:engine.current.report()}));}catch{}}
  },1000);
  return()=>{clearInterval(timer);observer?.disconnect();document.removeEventListener('click',click,true);document.removeEventListener('input',input,true);window.removeEventListener('scroll',scroll);};
 },[consent,mode,voiceActive,snapshot.stage,snapshot.product,snapshot.classicPlayback]);
 function allow(voice){engine.current.allow();engine.current.setMode('ai');engine.current.update(state.current);setConsent(true);setMessage(null);onEnable(voice);}
 function revoke(){engine.current.revoke();setConsent(false);setMessage(null);setAnchor(null);sessionStorage.removeItem(METRICS);onMyself();}
 if(!intent)return null;
 if(compact){
  if(voiceActive)return null;
  return <aside aria-label="AI guidance consent">
   {lyricsHint(snapshot)?<p className="language-intro" role="status">{lyricsHint(snapshot)}</p>:<>
   <p className="language-intro">{snapshot.classicPlayback==='review'&&message?message.text:'We support multiple languages. Type or speak.'}</p>
   {message&&<p role="status">{message.text}</p>}</>}
   <div className="conversation-actions">
    <button type="button" className="conversation-primary" disabled={textBusy} aria-label={consent||voiceTried?"Resume voice guidance":"Use voice guidance"} onClick={()=>consent?onVoice():allow(true)}>
     <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M9 22h6"/></svg>
     {voiceTried?'Resume voice':'Start voice'}
    </button>
    {!consent&&<button type="button" aria-label="Use screen guidance" onClick={()=>allow(false)}>Screen guide</button>}
    {consent&&<button type="button" onClick={revoke}>Myself</button>}
   </div>
  </aside>;
 }
 if(!consent)return <aside className="online-assistant" id="online-assistant-panel" tabIndex={-1} aria-label="AI guidance consent"><p className="assistant-short-disclosure">Speak in your language. AI uses your current step and which controls are on screen to help you. You choose the card and tap to continue. Voice is processed by our AI provider when started.</p><div className="online-assistant-choices" aria-label="Choose your guide"><button className="assistant-choice assistant-choice-screen" type="button" aria-label="Use screen guidance" onClick={()=>allow(false)}><span className="assistant-choice-flower" aria-hidden="true"/><span>Screen guide</span><small>A little direction</small></button><button className="assistant-choice assistant-choice-voice" type="button" aria-label="Use voice guidance" onClick={()=>allow(true)}><span className="assistant-choice-flower" aria-hidden="true"/><span>Voice guide</span><small>Let us talk</small></button><button className="assistant-choice assistant-choice-myself" type="button" aria-label="Continue myself" onClick={onMyself}><span className="assistant-choice-flower" aria-hidden="true"/><span>Myself</span><small>At my own pace</small></button></div></aside>;
 return !voiceActive?<><div className="online-assistant-choices" aria-label="Resume your guide"><button className="assistant-choice assistant-choice-voice" type="button" aria-label="Resume voice guidance" onClick={onVoice}><span className="assistant-choice-flower" aria-hidden="true"/><span>Voice guide</span><small>Continue our conversation</small></button></div>{message&&<p className="online-assistant-inline" role="status"><span>{message.text}</span><button type="button" aria-label="End AI help and erase guidance data" onClick={revoke}>&times;</button></p>}</>:null;
}
