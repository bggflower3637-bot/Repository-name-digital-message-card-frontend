import ConversationInput from './assistant/ConversationInput';
import {traceFlow} from './assistant/flowTrace.mjs';
import React,{useEffect,useLayoutEffect,useRef,useState,forwardRef,useImperativeHandle} from "react";
import {createPortal} from 'react-dom';
import "./LiveConsultation.css";
import {sanitizeDmc,interactionSelectors} from "./assistant/dmcAdapter.mjs";
import {viewportContext} from './assistant/viewportContext.mjs';
import controls from './assistant/viewport-controls.json';

function spokenHint(text,screen){
 if(!/(?:tap|press|click|scroll|choose|select|눌러|누르|스크롤|선택|터치|タップ|押して|スクロール|pulsa|toca)/i.test(text))return;
 const targets=screen?.product==='unselected'
  ?{classic_choice:/classic|클래식|クラシック/i,photo_choice:/talking photo|토킹|말하는 사진|トーキング/i,singing_choice:/singing|싱잉|노래하는|シンギング/i}
  :screen?.product==='classic'?{music:/music|음악|音楽/i,backgrounds:/background|배경|背景/i,classic_preview:/preview|미리보기|プレビュー/i,story:/story field|text box|입력란|입력창|入力欄/i}:{};
 const matches=Object.keys(targets).filter(id=>targets[id].test(text));
 if(matches.length===1)return matches[0];
}
import {StepGuideAudio,guideLanguage} from './assistant/stepGuide.mjs';
import {VoicePlayback} from "./voicePlayback";
import HologramVoiceGuide from "./assistant/HologramVoiceGuide";
import {voiceReviewCode,rememberVoiceAccess,clearVoiceAccess,voiceDeviceLink} from "./voiceAccess";
export default forwardRef(function LiveConsultation({resumeGreeting,compact=false,onTextBusy,revision,apiBase,context,onPlan,onActiveChange,onTranscript,onHandoff,onNotice,onNavigate,disabled=false,guided=false},ref){
 const [phase,setPhase]=useState("idle"),[message,setMessage]=useState(""),[lines,setLines]=useState([]),[remaining,setRemaining]=useState(null);
 useEffect(()=>{onNotice?.(message);},[message,onNotice]);
 const dock=useRef(null);const [launchOrigin,setLaunchOrigin]=useState(null);
 useLayoutEffect(()=>{const node=dock.current;if(!node||!launchOrigin||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;const box=node.getBoundingClientRect(),x=launchOrigin.x-(box.left+box.width/2),y=launchOrigin.y-(box.top+box.height/2);const animation=node.animate?.([{transform:`translateX(-50%) translate(${x}px,${y}px)`,opacity:.8},{transform:'translateX(-50%) translate(0,0)',opacity:1}],{duration:850,easing:'cubic-bezier(.22,.65,.3,1)'});return()=>animation?.cancel();},[launchOrigin,phase==='idle']);
 const [speaking,setSpeaking]=useState(false);
 const [paused,setPaused]=useState(false);
 const closingUntil=useRef(0);
 const [navigationProposal,setNavigationProposal]=useState(null);
 const [deviceLink,setDeviceLink]=useState('');
 const [verifiedViewport,setVerifiedViewport]=useState(null);
 const lastLine=lines.at(-1);
 const hint=context.manualNavigation&&phase!=='idle'&&lastLine?.role==='assistant'&&spokenHint(lastLine.text,context.screen);
 useEffect(()=>{
  if(!hint||!verifiedViewport?.visible?.includes(hint)||verifiedViewport.disabled?.includes(hint))return;
  const el=document.querySelector('.simple-app '+controls[hint].selector);
  if(!el||el.disabled||!viewportContext().visible.includes(hint))return;
  el.setAttribute('data-voice-hint','true');
  return ()=>el.removeAttribute('data-voice-hint');
 },[hint,verifiedViewport,context.screen?.classicStep]);
 const [outputRevision,setOutputRevision]=useState(0);
 useEffect(()=>{if(phase==='idle'){setSpeaking(false);return;}const timer=setInterval(()=>{setSpeaking(current.current?.playback?.isAudible()===true||current.current?.stepPlayback?.isAudible()===true);},30);return()=>clearInterval(timer);},[phase]);
 const contextRef=useRef(context);contextRef.current=context;
 const cardMode=()=>contextRef.current.assistantVersion===1&&contextRef.current.product==='singing'?'singing':contextRef.current.mode;
 const screenKey=JSON.stringify(context.screen?.schemaVersion===1?{...sanitizeDmc(context.screen),schemaVersion:1}:{stage:context.screen?.stage,photo:context.screen?.photo===true,consent:context.screen?.consent===true});
 const conversationMemory=useRef("");
 const current=useRef(null),callbacks=useRef({onPlan,onActiveChange,onTranscript,onHandoff,onNavigate});callbacks.current={onPlan,onActiveChange,onTranscript,onHandoff,onNavigate};
 useEffect(()=>{
  if(phase==='idle'||!guided||context.assistantVersion!==1)return;
  let timer,lastTarget='';
  const inspect=event=>{const node=event.target;if(!(node instanceof Element)||!node.closest('.simple-app')||node.closest('.golden-guide-dock'))return;const target=Object.keys(interactionSelectors).find(key=>node.closest(interactionSelectors[key]))||'';clearTimeout(timer);timer=setTimeout(()=>{const s=current.current;if(target===lastTarget||!s?.ready||s.socket?.readyState!==1)return;lastTarget=target;s.socket.send(JSON.stringify({type:'control_context',target}));},2100);};
  document.addEventListener('pointerover',inspect);document.addEventListener('focusin',inspect);
  return()=>{clearTimeout(timer);document.removeEventListener('pointerover',inspect);document.removeEventListener('focusin',inspect);};
 },[phase,guided,context.assistantVersion]);
 function stop(reason="manual_or_cleanup"){setNavigationProposal(null);const s=current.current;if(!s)return;if(s.ready)closingUntil.current=Date.now()+11000;traceFlow("voice_stop",{reason,stage:contextRef.current.screen?.stage,revision:s.viewRevision||0});current.current=null;s.cancelled=true;clearTimeout(s.settledViewport);clearTimeout(s.pickerTimer);clearTimeout(s.connectTimer);clearTimeout(s.timer);clearInterval(s.clock);clearTimeout(s.drainTimer);clearTimeout(s.viewTimer);clearTimeout(s.viewTimeout);clearTimeout(s.photoGuideTimer);setRemaining(null);s.controller.abort();s.stream?.getTracks().forEach(t=>t.stop());s.worklet?.disconnect();s.source?.disconnect();s.playback?.clear();s.stepPlayback?.clear();s.stepGuides?.close();s.audio?.close().catch(()=>{});if(s.socket?.readyState===1)s.socket.send(JSON.stringify({type:"stop"}));s.socket?.close();callbacks.current.onActiveChange?.(false);setPhase("idle");}
 function finish(){const s=current.current;if(!s||s.finishing)return;s.finishing=true;s.ready=false;if(s.socket?.readyState===1)s.socket.send(JSON.stringify({type:"stop"}));s.stream?.getTracks().forEach(t=>t.stop());s.worklet?.disconnect();clearTimeout(s.timer);clearInterval(s.clock);const complete=()=>{stop("session_finished");callbacks.current.onHandoff?.();};setMessage("This short voice preview has ended. Your conversation and any suggested draft remain on screen. Review and apply the draft, or continue with the text assistant below.");const delay=Math.min(3000,Math.max(s.playback?.remaining()||0,s.stepPlayback?.remaining()||0)*1000);if(delay>0)s.drainTimer=setTimeout(complete,delay);else complete();}
 useEffect(()=>{
  // Android's native photo picker temporarily hides the page. This is still
  // the same creation session, not a request to end the voice conversation.
  const picker=event=>{if(event.target instanceof HTMLInputElement&&event.target.type==='file'&&current.current){const s=current.current;s.filePickerOpen=true;clearTimeout(s.pickerTimer);s.pickerTimer=setTimeout(()=>{if(current.current===s&&document.hidden){setMessage('Photo selection took a while. Your work is kept. Tap Voice guide to reconnect.');stop();}else s.filePickerOpen=false;},90000);}};
  const selected=event=>{if(event.target instanceof HTMLInputElement&&event.target.type==='file'&&!document.hidden&&current.current){current.current.filePickerOpen=false;clearTimeout(current.current.pickerTimer);}};
  const hide=()=>{const s=current.current;if(!s)return;if(document.hidden){if(s.filePickerOpen){s.pickerAway=true;s.source?.disconnect();s.playback?.fadeOutAndClear(.1);s.stepPlayback?.clear();setSpeaking(false);return;}setMessage("Voice paused while you were away. Your work is kept. Tap Voice guide to reconnect.");stop();}else if(s.pickerAway){s.pickerAway=false;s.filePickerOpen=false;clearTimeout(s.pickerTimer);if(s.ready)s.source?.connect(s.worklet);s.audio?.resume().catch(()=>{if(current.current===s){setMessage('Tap Voice guide to resume audio. Your photo and message are kept.');stop();}});reportScreen(s);reportViewport(s);}};
  document.addEventListener('click',picker,true);document.addEventListener('change',selected,true);document.addEventListener('cancel',selected,true);document.addEventListener('visibilitychange',hide);
  return()=>{document.removeEventListener('click',picker,true);document.removeEventListener('change',selected,true);document.removeEventListener('cancel',selected,true);document.removeEventListener('visibilitychange',hide);stop();};
 },[]);
 useImperativeHandle(ref,()=>({start,stop}));
 function syncPause(s){
  const hold=!!(s.sample||s.manualPause);
  s.paused=hold;
  s.stream?.getTracks().forEach(track=>{track.enabled=!hold;});
  if(hold){
   s.playback?.clear();s.stepPlayback?.clear();setSpeaking(false);
  }else if(s.audio?.state==='suspended')s.audio.resume().catch(()=>{});
  setPaused(hold);
 }
 function togglePause(){
  const s=current.current;if(!s)return;
  s.manualPause=!s.paused;
  if(s.sample){const sample=s.sample;s.sample=null;sample.pause();}
  syncPause(s);
 }
 useEffect(()=>{
  if(!compact||phase==='idle'){setPaused(false);return;}
  const startSample=e=>{
   const s=current.current;
   if(!s||!e.target.matches?.('.media-choices audio,.classic-preview audio'))return;
   s.sample=e.target;syncPause(s);
  };
  const release=target=>{
   const s=current.current;
   if(s?.sample===target&&target){s.sample=null;syncPause(s);}
  };
  const endSample=e=>release(e.target);
  const removed=new MutationObserver(()=>{
   const sample=current.current?.sample;
   if(sample&&!sample.isConnected){sample.pause();release(sample);}
  });
  removed.observe(document.body,{subtree:true,childList:true});
  document.addEventListener('play',startSample,true);
  const ends=['pause','ended','emptied','error'];
  ends.forEach(name=>document.addEventListener(name,endSample,true));
  return ()=>{
   removed.disconnect();document.removeEventListener('play',startSample,true);
   ends.forEach(name=>document.removeEventListener(name,endSample,true));
  };
 },[compact,phase==='idle']);
 useEffect(()=>{if(!guided){stop();return;}const s=current.current;if(s?.socket?.readyState===1&&s.ready)s.socket.send(JSON.stringify({type:"card_mode",mode:context.modeSelected?cardMode():null}));},[context.mode,context.modeSelected,context.product,guided]);
 function queueViewChange(s,structural=false){
  if(contextRef.current.manualNavigation||!s?.ready||s.finishing||s.socket?.readyState!==1||contextRef.current.assistantVersion!==1)return;
  if(structural)s.viewSettleUntil=performance.now()+950;
  s.viewRevision=(s.viewRevision||0)+1;traceFlow('view_transition',{stage:contextRef.current.screen?.stage,revision:s.viewRevision});s.viewMuted=true;s.awaitingCustomer=false;setOutputRevision(-s.viewRevision);s.playback?.fadeOutAndClear(.16);s.stepPlayback?.fadeOutAndClear(.08);setSpeaking(false);s.transcriptBreak=true;
  // Prepare voice while the unchanged page animation is running.
  s.socket.send(JSON.stringify({type:'view_transition',revision:s.viewRevision,settled:false,screen:{...sanitizeDmc(contextRef.current.screen),schemaVersion:1},viewport:viewportContext()}));
  clearTimeout(s.viewTimer);clearTimeout(s.viewTimeout);
  const revision=s.viewRevision;
  s.viewTimer=setTimeout(()=>{
   if(current.current!==s||s.cancelled||!s.ready||revision!==s.viewRevision)return;
   const screen={...sanitizeDmc(contextRef.current.screen),schemaVersion:1},viewport=viewportContext();
   const guide=!s.drafting&&performance.now()-(s.lastUserAt||-Infinity)>800?s.stepGuides?.get(screen,viewport,s.guideLanguage):null;
   traceFlow('view_arrived',{stage:screen.stage,revision});s.socket.send(JSON.stringify({type:'view_arrived',revision,screen,viewport,...(guide?{localGuide:{id:guide.id,language:guide.language}}:{})}));
   if(guide){try{s.awaitingCustomer=true;s.stepPlayback.clear();s.stepPlayback.appendBuffer(guide.buffer);setLines(previous=>[...previous,{role:'assistant',text:guide.text}].slice(-6));s.socket.send(JSON.stringify({type:'local_guide_started',revision,id:guide.id,language:guide.language}));}catch{s.awaitingCustomer=false;s.socket.send(JSON.stringify({type:'local_guide_failed',revision}));}}
  },Math.max(260,(s.viewSettleUntil||0)-performance.now()));
  s.viewTimeout=setTimeout(()=>{if(current.current===s&&s.viewMuted&&revision===s.viewRevision){setMessage('The voice guide could not catch up with this screen. Your work is saved here; restart voice or continue on screen.');stop('view_sync_timeout');}},10000);
 }
 function reportViewport(s){if(!guided||contextRef.current.assistantVersion!==1||!s?.ready||s.finishing||s.socket?.readyState!==1)return;const view=viewportContext(),visible=view.visible.filter(id=>!id.startsWith('hero_')&&id!=='back').sort().join(',');s.lastVisible=visible;const value=JSON.stringify({type:'viewport_context',...view});if(value!==s.lastViewport){s.lastViewport=value;s.socket.send(value);}}
 useEffect(()=>{
  if(phase==='idle'||!guided||context.assistantVersion!==1)return;
  let timer;const update=()=>{if(timer)return;timer=setTimeout(()=>{timer=null;reportViewport(current.current);},120);};
  const observer=new MutationObserver(update);const app=document.querySelector('.simple-app');if(app)observer.observe(app,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','style','aria-pressed','disabled','src','data-assistant-photo-action','data-expanded']});
  // Scrolling updates factual visibility only. Keep the sentence and microphone alive.
  // Only a changed workflow stage/product redirects output via reportScreen.
  const scroll=()=>update();
  window.addEventListener('conversation-layout',update);window.addEventListener('scroll',scroll,true);window.addEventListener('resize',update);window.visualViewport?.addEventListener('resize',update);window.visualViewport?.addEventListener('scroll',scroll);document.addEventListener('change',update);document.addEventListener('animationend',update,true);document.addEventListener('transitionend',update,true);update();
  return()=>{clearTimeout(timer);observer.disconnect();window.removeEventListener('conversation-layout',update);window.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',update);window.visualViewport?.removeEventListener('resize',update);window.visualViewport?.removeEventListener('scroll',scroll);document.removeEventListener('change',update);document.removeEventListener('animationend',update,true);document.removeEventListener('transitionend',update,true);};
 },[phase,guided,context.assistantVersion]);
 function reportScreen(s){const screen=contextRef.current.screen;if(!guided||!screen||!s?.ready||s.finishing||s.socket?.readyState!==1)return;const stage=screen.stage+':'+screen.product+':'+(screen.classicStep||'');if(!contextRef.current.manualNavigation&&s.lastStage&&s.lastStage!==stage)queueViewChange(s,true);const sameStage=s.lastStage===stage,photoAdded=s.lastPhoto===false&&screen.photo===true;s.lastPhoto=screen.photo===true;s.lastStage=stage;
 if(!contextRef.current.manualNavigation&&sameStage&&photoAdded){clearTimeout(s.photoGuideTimer);s.photoGuideTimer=setTimeout(()=>{if(current.current!==s||s.cancelled||!s.ready||s.viewMuted||s.drafting)return;const latest={...sanitizeDmc(contextRef.current.screen),schemaVersion:1},viewport=viewportContext(),guide=s.stepGuides?.get(latest,viewport,s.guideLanguage);if(guide?.id!=='photo_permission')return;try{s.playback?.fadeOutAndClear(.08);s.stepPlayback.clear();s.stepPlayback.appendBuffer(guide.buffer);s.awaitingCustomer=true;setLines(previous=>[...previous,{role:'assistant',text:guide.text}].slice(-6));s.socket.send(JSON.stringify({type:'local_guide_started',revision:s.viewRevision||0,id:guide.id,language:guide.language}));}catch{s.awaitingCustomer=false;}},450);}
 // Share the last card on a product transition, never editor keystrokes or DOM values.
 const {previousCard,manualNavigation}=contextRef.current;
 const source=manualNavigation&&previousCard?{previousCard:{card:previousCard.card,text:previousCard.text.slice(0,2000)}}:{};
 const value=JSON.stringify(screen.schemaVersion===1?{type:"screen_context",...source,...sanitizeDmc(screen),schemaVersion:1}:{type:"screen_context",stage:screen.stage,photo:screen.photo===true,consent:screen.consent===true});if(s.lastScreen===value)return;
 if(screen.classicPlayback==='review')reportViewport(s);
 s.lastScreen=value;s.socket.send(value);
 if(contextRef.current.manualNavigation){
  reportViewport(s);
  // Recheck after the studio's entrance animation, even without a scroll event.
  clearTimeout(s.settledViewport);
  s.settledViewport=setTimeout(()=>{if(current.current===s)reportViewport(s);},1150);
 }
 if(!contextRef.current.manualNavigation&&screen.product==='classic'&&screen.nextTarget&&screen.nextControl){const viewport=viewportContext();if(screen.classicStep&&screen.classicReady||!viewport.visible.includes(screen.nextControl))s.socket.send(JSON.stringify({type:"workflow_navigation",target:screen.nextTarget,stage:screen.stage,control:screen.nextControl}));}}
 useEffect(()=>{reportScreen(current.current);},[screenKey,guided]);
 async function start(overrides){
  const prior=lines.filter(line=>line.text?.trim()).slice(-6).map(line=>({role:line.role,content:line.text.slice(-2000)}));
  const {previousCard:unusedPreviousCard,...voiceContext}=contextRef.current;
  const startingContext={...voiceContext,...(overrides||{}),...(conversationMemory.current?{resuming:true,history:prior,story:contextRef.current.story||conversationMemory.current}:{})};
  if(current.current)return;
  if(compact)document.querySelectorAll('.media-choices audio,.classic-preview audio').forEach(a=>{if(!a.paused)a.pause();});
  const s={controller:new AbortController(),nextAudio:0,nodes:new Set(),userTranscript:conversationMemory.current?conversationMemory.current+"\n":""};current.current=s;setLaunchOrigin(overrides?.launchOrigin||null);setMessage("");setVerifiedViewport(null);setOutputRevision(0);setPhase("connecting");callbacks.current.onActiveChange?.(true);
  s.connectTimer=setTimeout(()=>{if(current.current===s&&!s.ready){setMessage("Voice could not connect in time. Your work is kept. Tap Voice guide to try again.");stop();}},25000);
  try{
   // Resume audio within this button gesture; microphone is requested only after preview admission.
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio||!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode)throw Error("Live voice is not supported in this browser. You can still record or type below.");
   s.audio=new Audio({sampleRate:24000,latencyHint:"interactive"});s.playback=new VoicePlayback(s.audio);s.stepPlayback=new VoicePlayback(s.audio);if(!startingContext.manualNavigation)s.stepGuides=new StepGuideAudio(s.audio,apiBase);s.guideLanguage='en';await s.audio.resume();if(s.cancelled||current.current!==s)return;
   // Only retry admission after a user restart while our previous socket settles.
   // Never retry a provider session, budget refusal or other failure.
   let response,result;
   for(const delay of [0,500,1000,2000,3000,4000]){
    if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
    if(s.cancelled||current.current!==s)return;
    response=await fetch(apiBase+"/live-concierge/ticket",{method:"POST",headers:{"Content-Type":"application/json"},signal:s.controller.signal,body:JSON.stringify({reviewCode:voiceReviewCode(),context:{...startingContext,screenInterruptions:!startingContext.manualNavigation&&guided&&startingContext.assistantVersion===1}})});
    result=await response.json().catch(()=>null);if(s.cancelled||current.current!==s)return;
    if(response.status!==429||result?.code!=='VOICE_BUSY'||Date.now()>=closingUntil.current)break;
   }
   if(!response.ok||!result?.ticket){if(["VOICE_ACCESS_INVALID","VOICE_ACCESS_EXPIRED"].includes(result?.code)){clearVoiceAccess();setDeviceLink('');}if(result?.code==='VOICE_BUDGET_LIMIT')throw Error('Voice test budget reached. More test allowance is needed to restart voice. You can keep creating with Myself.');const accessRequired=['VOICE_ACCESS_REQUIRED','VOICE_TRIAL_EXHAUSTED','VOICE_DAILY_LIMIT'].includes(result?.code);throw Error(accessRequired?'Voice trial access is unavailable on this device. Open your approved voice test link on this phone, then try again.':response.status===404?(window.location.hostname==="127.0.0.1"||window.location.hostname==="localhost"?"Voice is available on dmcgreetings.com. This is a design preview.":"Voice consultation is not enabled on this server yet."):result?.error||"The voice server could not be reached. Please retry in a moment.");}
   if(result.accessExpiresAt)rememberVoiceAccess(voiceReviewCode(),result.accessExpiresAt);
   s.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
   if(s.cancelled){s.stream.getTracks().forEach(t=>t.stop());return;}
   if(s.paused)syncPause(s);
   if(s.audio.sampleRate!==24000)throw Error("This device cannot use live voice here. Please use the recording button or type below.");
   await s.audio.audioWorklet.addModule("/live-audio-worklet.js");if(s.cancelled)return;
   s.source=s.audio.createMediaStreamSource(s.stream);s.worklet=new AudioWorkletNode(s.audio,"dmc-microphone");
   const url=new URL(apiBase+"/live-concierge/socket",window.location.href);url.protocol=url.protocol==="https:"?"wss:":"ws:";
   s.socket=new WebSocket(url);
   s.socket.onopen=()=>{if(!s.cancelled)s.socket.send(JSON.stringify({ticket:result.ticket}));};
   s.worklet.port.onmessage=event=>{if(s.paused||s.socket.readyState!==1||!s.ready)return;const bytes=new Uint8Array(event.data);let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);if(s.socket.bufferedAmount<80000)s.socket.send(JSON.stringify({type:"audio",audio:btoa(binary)}));else{setMessage("The connection is slow. Please try again later.");stop();}};
   s.socket.onmessage=event=>{
    if(s.cancelled)return;let data;try{data=JSON.parse(event.data);}catch{return;}
    if(contextRef.current.manualNavigation&&data.type?.startsWith('navigation_'))return;
    if(data.type==='navigation_proposal'){if(typeof data.id==='string'&&['choose_classic','choose_photo','choose_singing','photo','message','music','review','choices','up','down','advance_classic'].includes(data.target))setNavigationProposal(data);}
    else if(data.type==='navigation_failed'){setNavigationProposal(null);setMessage('The page move could not be confirmed. Your work is kept. You can ask to try again or continue on screen.');}
    else if(data.type==='navigation_clear')setNavigationProposal(null);
    else if(data.type==='navigation_command'){s.navigationIds??=new Set();if(typeof data.id!=='string'||s.navigationIds.has(data.id))return;s.navigationIds.add(data.id);if(s.navigationIds.size>100)s.navigationIds.delete(s.navigationIds.values().next().value);setNavigationProposal(null);Promise.resolve(callbacks.current.onNavigate?.(data.target)).then(moved=>{if(!s.cancelled&&current.current===s&&s.socket.readyState===1)s.socket.send(JSON.stringify({type:'navigation_result',id:data.id,moved:moved===true}));}).catch(()=>{if(!s.cancelled&&s.socket.readyState===1)s.socket.send(JSON.stringify({type:'navigation_result',id:data.id,moved:false}));});}
    else if(data.type==="ready"){clearTimeout(s.connectTimer);s.ready=true;s.stepGuides?.prefetch('en');reportScreen(s);reportViewport(s);if(guided&&contextRef.current.modeSelected)s.socket.send(JSON.stringify({type:"card_mode",mode:cardMode()}));setPhase("listening");s.source.connect(s.worklet);s.worklet.connect(s.audio.destination);const seconds=Math.min(600,Math.max(1,Number(data.maxSeconds)||90)),endsAt=Date.now()+seconds*1000;setRemaining(seconds);s.clock=setInterval(()=>setRemaining(Math.max(0,Math.ceil((endsAt-Date.now())/1000))),1000);s.timer=setTimeout(finish,seconds*1000);}
    else if(data.type==='audio_reset'){if(data.revision>=(s.viewRevision||0)){s.viewRevision=data.revision;s.viewMuted=true;s.awaitingCustomer=false;setOutputRevision(-s.viewRevision);s.playback.fadeOutAndClear(.16);setSpeaking(false);s.transcriptBreak=true;}}
    else if(data.type==='playback_ready'){if(data.revision===s.viewRevision){traceFlow('playback_ready',{revision:data.revision});s.viewMuted=false;setOutputRevision(data.revision);clearTimeout(s.viewTimeout);}}
    else if(data.type==="viewport_ack"){setVerifiedViewport({visible:data.visible,above:data.above,below:data.below,disabled:data.disabled});}
    else if(data.type==="transcript"){if(data.role!=="user"&&(s.viewMuted||s.awaitingCustomer||s.stepPlayback?.remaining()>0||(data.revision??0)<(s.viewRevision||0)))return;const breakLine=s.transcriptBreak&&data.role!=="user";if(data.role!=="user")s.transcriptBreak=false;if(data.role==="user"){if(/[\p{L}\p{N}]/u.test(data.delta||''))s.awaitingCustomer=false;s.lastUserAt=performance.now();s.stepPlayback?.fadeOutAndClear(.06);s.guideTurn=s.lastTranscriptRole==='user'?(s.guideTurn||'')+data.delta:data.delta;if(!/^(yes|yeah|ok|okay|sure|yes please)[.!?, ]*$/i.test(s.guideTurn.trim()))s.guideLanguage=guideLanguage(s.guideTurn);s.stepGuides?.prefetch(s.guideLanguage);s.userTranscript=((s.userTranscript||"")+data.delta).slice(-2000);conversationMemory.current=s.userTranscript;callbacks.current.onTranscript?.(s.userTranscript,data.delta);}s.lastTranscriptRole=data.role;setLines(previous=>{const next=[...previous],last=next.at(-1);if(last?.role===data.role&&!breakLine&&!last.plan)next[next.length-1]={...last,text:(last.text+data.delta).slice(-2000)};else next.push({role:data.role,text:data.delta});return next.slice(-6);});}
    else if(data.type==="wrapping_up"){setMessage("We’re wrapping up. Your story will carry over to the next step.");}
    else if(data.type==="recommendation_cancelled"){s.drafting=false;setPhase("listening");setMessage(data.message);}
    else if(data.type==="thinking"){s.drafting=true;setPhase("thinking");}
    else if(data.type==="plan"){s.drafting=false;Promise.resolve(callbacks.current.onPlan?.(data)).then(applied=>{if(current.current===s&&data.draftId&&s.socket.readyState===1)s.socket.send(JSON.stringify({type:"draft_applied",draftId:data.draftId,applied:applied?.applied===true,target:applied?.target}));}).catch(()=>{if(current.current===s&&data.draftId&&s.socket.readyState===1)s.socket.send(JSON.stringify({type:'draft_applied',draftId:data.draftId,applied:false}));});setPhase("listening");}
    else if(data.type==="audio"){
     if(s.paused)return;
     if(s.viewMuted||s.awaitingCustomer||s.stepPlayback?.remaining()>0||(data.revision??0)<(s.viewRevision||0))return;
     try{s.playback.append(data.audio);}catch{setMessage("Audio playback could not keep up. Your conversation is saved; continue with text.");finish();}
    }else if(data.type==="error"){setMessage(data.message);stop("provider_error");}
    else if(data.type==="closed")finish();
   };
   s.socket.onerror=()=>{if(s.cancelled||current.current!==s)return;setMessage("The voice connection was interrupted. Your text consultation is still here.");stop("socket_error");};
   s.socket.onclose=()=>{if(!s.cancelled)finish();};
  }catch(error){if(!s.cancelled){setMessage(error.name==="NotAllowedError"?"Microphone access was not allowed. You can still type or use the recording button.":error.message);stop();}}
 }
 const active=phase!=="idle";
 const transcript=useRef(null);
 const [usingDraft,setUsingDraft]=useState(false);
 function addReply(story,answer){
  setLines(previous=>[...previous,{role:'user',text:story},answer].slice(-6));
  conversationMemory.current=[conversationMemory.current,story].filter(Boolean).join('\n').slice(-2000);
 }
 async function applyTypedDraft(line){
  if(usingDraft||active||line.revision!==revision)return;
  setUsingDraft(true);
  try{
   const result=await onPlan({plan:line.plan,mode:context.mode,product:line.product});
   setMessage(result?.applied?'Draft added to your editor.':'This editor is unavailable. Your draft is still here.');
  }finally{setUsingDraft(false);}
 }
 useLayoutEffect(()=>{
  const log=transcript.current;
  if(log)log.scrollTop=log.scrollHeight;
 },[lines,active,message]);
 if(compact)return <>
  {active&&<div className="conversation-session" data-speaking={speaking||undefined}>
   <span>{paused?'Paused':phase==='connecting'?'Connecting…':phase==='thinking'?'Thinking…':speaking?'Speaking':'Listening'} {remaining!=null&&Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')}</span>
   {phase!=='connecting'&&<button type="button" onClick={togglePause} aria-label={paused?'Resume voice':'Pause voice'}>{paused?'Resume':'Pause'}</button>}
   <button type="button" onClick={()=>stop()} aria-label="End voice conversation">End voice</button>
  </div>}
  {!active&&!lines.length&&!message&&resumeGreeting&&<div className="conversation-log" role="status"><p dir="auto">{resumeGreeting}</p></div>}
  {(lines.length>0||message)&&<div ref={transcript} className="conversation-log" role="log" aria-label="Conversation text" aria-live="polite" tabIndex={0}>
   {lines.map((line,i)=><p key={i} className={line.role==='user'?'from-customer':'from-assistant'} dir="auto"><b>{line.role==='user'?'You':'AI'}</b> {line.text}
    {line===lastLine&&!active&&line.plan?.stage==='draft'&&line.product===context.product&&line.photoSubject===context.photoSubject&&line.revision===revision&&
     <button type="button" disabled={usingDraft} onClick={()=>applyTypedDraft(line)}>Use this draft</button>}
   </p>)}
   {message&&<p role="status">{message}</p>}
  </div>}
  <ConversationInput cardResume={context.cardResume} originalStory={context.originalStory} active={active} apiBase={apiBase} screen={context.screen} revision={revision} lines={lines} onBusy={onTextBusy} onReply={addReply} onType={()=>stop()} onClear={()=>setMessage("")}/>
 </>;

 return <div className="live-consultation" data-guide-output-revision={outputRevision} data-guide-visible={verifiedViewport?.visible?.join(",")} data-guide-above={verifiedViewport?.above?.join(",")} data-guide-below={verifiedViewport?.below?.join(",")}>
  {active&&navigationProposal&&createPortal(<aside className="voice-navigation-confirm" role="dialog" aria-label="AI navigation confirmation"><p>Go to {navigationProposal.label}?</p><button type="button" onClick={()=>{current.current?.socket?.send(JSON.stringify({type:'navigation_confirm',id:navigationProposal.id,accepted:true}));setNavigationProposal(null);}}>Go there</button><button type="button" onClick={()=>{current.current?.socket?.send(JSON.stringify({type:'navigation_confirm',id:navigationProposal.id,accepted:false}));setNavigationProposal(null);}}>Stay here</button></aside>,document.body)}
  {active&&!context.manualNavigation&&createPortal(<div ref={dock} className="golden-guide-dock" role="region" aria-label="AI voice guide"><HologramVoiceGuide phase={phase} speaking={speaking}/><button type="button" className="hologram-stop-hitarea" aria-label="Stop AI voice guide" title="End voice consultation" onClick={stop}/></div>,document.body)}
  <button type="button" className="live-consultation-button" disabled={!active&&disabled} onClick={active?stop:()=>start()} aria-pressed={active}>{active?"End voice conversation":"Talk to the card assistant"}</button>
  {context.assistantVersion!==1&&<p>Have a conversation about your story, words and music. AI voice consultation · The available session time is shown when connected. Your microphone audio is sent to our AI provider only after you choose to start.</p>}
  {active&&context.assistantVersion!==1&&<p role="status">{phase==="connecting"?"Connecting your voice assistant…":phase==="thinking"?"Preparing your card and music recommendation…":"Listening — speak naturally. You can interrupt or end at any time."}</p>}
  {active&&remaining!==null&&<p role={remaining<=25?"status":undefined}>{remaining<=25?`Wrapping up — ${remaining}s left in this short preview. Finish your thought. We’ll carry your story into the next step.`:`Voice preview · ${remaining}s remaining`}</p>}
  {message&&context.assistantVersion===1&&!active?createPortal(<aside className="voice-navigation-confirm" role="alert" aria-label="Voice consultation unavailable"><p>{message}</p><button type="button" onClick={()=>setMessage("")}>Continue without voice</button></aside>,document.body):message&&<p role="status">{message}</p>}
  {!active&&voiceReviewCode()&&<details className="voice-device-access" onToggle={event=>{if(event.currentTarget.open)setDeviceLink(voiceDeviceLink());}}><summary>Use voice on my phone</summary><p>Private test access · uses the same expiry and approved budget. Share only with your own device.</p>{deviceLink&&<input aria-label="Private voice test link" readOnly value={deviceLink} onFocus={event=>event.target.select()}/>}</details>}
  {!!lines.length&&<details open><summary>Voice conversation text</summary>{lines.map((line,i)=><p key={i}><strong>{line.role==="user"?"You":"Assistant"}:</strong> {line.text}</p>)}</details>}
 </div>;
});
