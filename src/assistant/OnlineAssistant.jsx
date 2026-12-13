import React,{useEffect,useRef,useState} from 'react';
import {createAssistantEngine} from './core.mjs';
import {dmcAdapter,selectors} from './dmcAdapter.mjs';
import './OnlineAssistant.css';
const METRICS='dmc:assistant-v1:metrics';
export default function OnlineAssistant({intent,mode,snapshot,voiceActive,onEnable,onMyself,onVoice,onStopVoice,onSuggestion}){
 const [consent,setConsent]=useState(false),[analytics,setAnalytics]=useState(false),[message,setMessage]=useState(null),[anchor,setAnchor]=useState(null),[arrow,setArrow]=useState(null);
 const suggestion=useRef(onSuggestion);suggestion.current=onSuggestion;
 const engine=useRef(null);if(!engine.current)engine.current=createAssistantEngine({adapter:dmcAdapter((target,text)=>suggestion.current?.(target,text))});
 const state=useRef(snapshot);state.current=snapshot;
 const metricsEnabled=useRef(analytics);metricsEnabled.current=analytics;
 useEffect(()=>{try{const saved=JSON.parse(sessionStorage.getItem(METRICS)||'null');if(saved?.expiresAt<=Date.now())sessionStorage.removeItem(METRICS);}catch{sessionStorage.removeItem(METRICS);}},[]);
 useEffect(()=>{engine.current.setMode(mode);if(consent&&mode==='ai')engine.current.update(snapshot);if(mode!=='ai'){setMessage(null);setAnchor(null);}},[snapshot,mode,consent]);
 useEffect(()=>{
  if(!consent||mode!=='ai')return;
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
 },[consent,mode,voiceActive,snapshot.stage]);
 useEffect(()=>{
  if(!anchor)return;const target=document.querySelector(selectors[anchor]);if(!target)return;
  target.classList.add('online-assistant-highlight');
  const place=()=>{const rect=target.getBoundingClientRect();setArrow(rect.top>=25&&rect.top<window.innerHeight?{left:Math.max(24,Math.min(window.innerWidth-24,rect.left+rect.width/2)),top:rect.top-27}:null);};
  place();window.addEventListener('scroll',place,{passive:true});window.addEventListener('resize',place);
  const timer=setTimeout(()=>setAnchor(null),12000);
  return()=>{clearTimeout(timer);target.classList.remove('online-assistant-highlight');setArrow(null);window.removeEventListener('scroll',place);window.removeEventListener('resize',place);};
 },[anchor]);
 function allow(voice){engine.current.allow();engine.current.setMode('ai');engine.current.update(state.current);setConsent(true);setMessage(null);onEnable(voice);}
 function revoke(){engine.current.revoke();setConsent(false);setMessage(null);setAnchor(null);sessionStorage.removeItem(METRICS);onMyself();}
 function showNext(){
  const context=engine.current.context(),next=context.next;if(!next)return;
  const action=engine.current.action({kind:'focus',target:next.target,revision:context.revision});if(!action.ok)return;
  setMessage({...next,revision:context.revision});setAnchor(next.target);
  const target=document.querySelector(selectors[next.target]);if(target){target.scrollIntoView({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});if(['INPUT','TEXTAREA','BUTTON'].includes(target.tagName))target.focus({preventScroll:true});}
 }
 function exportReport(){const report=engine.current.report();if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='assistant-review.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),0);}
 if(!intent)return null;
 if(!consent)return <aside className="online-assistant" id="online-assistant-panel" tabIndex={-1} aria-label="AI guidance consent"><h3>A little help, on your terms.</h3><p>With your permission, the guide uses this card’s step, clicks on card controls, and completion flags. Behavior events include no typed text, photo contents, passwords, or payment details. Words or audio you explicitly submit for AI consultation still go to our AI provider.</p><p>Nothing is ordered, generated or sent automatically. You can stop and erase guidance data at any time.</p><label><input type="checkbox" checked={analytics} onChange={e=>setAnalytics(e.target.checked)}/>Keep anonymous guidance counts in this browser for 24 hours. No server upload.</label><div className="online-assistant-actions"><button type="button" onClick={()=>allow(false)}>Use screen guidance</button><button type="button" onClick={()=>allow(true)}>Use voice guidance</button><button type="button" onClick={onMyself}>Continue myself</button></div></aside>;
 return <aside className="online-assistant" id="online-assistant-panel" tabIndex={-1} aria-label="Your online card assistant"><h3>Your card guide</h3><p role="status" aria-live="polite">{voiceActive?'Your voice guide is connected. You can interrupt, stop, or continue on screen.':message?.text||'I’m here when you need a hand. I’ll keep the next step in view.'}</p><div className="online-assistant-actions"><button type="button" onClick={showNext}>Show next step</button><button type="button" onClick={voiceActive?onStopVoice:onVoice}>{voiceActive?'Use screen guidance':'Talk with AI'}</button><button type="button" onClick={()=>{engine.current.dismiss();setMessage(null);setAnchor(null);}}>Pause hints</button><button type="button" onClick={onMyself}>Continue myself</button><button type="button" onClick={revoke}>End AI help & erase guidance data</button></div>{message&&<div className="online-assistant-feedback"><span>Was this useful?</span>{[['helpful','Yes'],['wrong','Not quite']].map(([rating,label])=><button type="button" key={rating} onClick={()=>{engine.current.record({type:'feedback',rating});setMessage(null);setAnchor(null);}}>{label}</button>)}</div>}{analytics&&<button className="online-assistant-export" type="button" onClick={exportReport}>Download anonymous review</button>}{arrow&&<span className="online-assistant-arrow" aria-hidden="true" style={arrow}>↓</span>}<button className="online-assistant-return" type="button" aria-label="Return to AI guide" onClick={()=>{const panel=document.getElementById('online-assistant-panel');panel?.scrollIntoView({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});panel?.focus({preventScroll:true});}}>AI guide</button></aside>;
}
