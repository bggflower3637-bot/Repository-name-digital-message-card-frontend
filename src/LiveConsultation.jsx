import React,{useEffect,useRef,useState,forwardRef,useImperativeHandle} from "react";
import "./LiveConsultation.css";
function reviewCode(){try{const value=new URLSearchParams(window.location.hash.slice(1)).get("voice_review");if(/^[a-f0-9]{64}$/.test(value||""))sessionStorage.setItem("dmc:voice-review",value);return sessionStorage.getItem("dmc:voice-review")||"";}catch{return "";}}
export default forwardRef(function LiveConsultation({apiBase,context,onPlan,onActiveChange,onTranscript,disabled=false,guided=false},ref){
 const [phase,setPhase]=useState("idle"),[message,setMessage]=useState(""),[lines,setLines]=useState([]),[remaining,setRemaining]=useState(null);
 const contextRef=useRef(context);contextRef.current=context;
 const current=useRef(null),callbacks=useRef({onPlan,onActiveChange,onTranscript});callbacks.current={onPlan,onActiveChange,onTranscript};
 function stop(){const s=current.current;if(!s)return;current.current=null;s.cancelled=true;clearTimeout(s.timer);clearInterval(s.clock);setRemaining(null);s.controller.abort();s.stream?.getTracks().forEach(t=>t.stop());s.worklet?.disconnect();s.source?.disconnect();s.audio?.close().catch(()=>{});if(s.socket?.readyState===1)s.socket.send(JSON.stringify({type:"stop"}));s.socket?.close();callbacks.current.onActiveChange?.(false);setPhase("idle");}
 function finish(){setMessage("This short voice preview has ended. Your conversation and any suggested draft remain on screen. Review and apply the draft, or continue with the text assistant below.");stop();}
 useEffect(()=>{const hide=()=>{if(document.hidden)stop();};document.addEventListener("visibilitychange",hide);return()=>{document.removeEventListener("visibilitychange",hide);stop();};},[]);
 useImperativeHandle(ref,()=>({start,stop}));
 useEffect(()=>{if(!guided){stop();return;}const s=current.current;if(s?.socket?.readyState===1&&s.ready)s.socket.send(JSON.stringify({type:"card_mode",mode:context.modeSelected?context.mode:null}));},[context.mode,context.modeSelected,guided]);
 async function start(overrides){
  const startingContext={...contextRef.current,...(overrides||{})};
  if(current.current)return;
  const s={controller:new AbortController(),nextAudio:0,nodes:new Set()};current.current=s;setMessage("");setLines([]);setPhase("connecting");callbacks.current.onActiveChange?.(true);
  try{
   // Resume audio within this button gesture; microphone is requested only after preview admission.
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio||!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode)throw Error("Live voice is not supported in this browser. You can still record or type below.");
   s.audio=new Audio({sampleRate:24000});await s.audio.resume();
   const response=await fetch(apiBase+"/live-concierge/ticket",{method:"POST",headers:{"Content-Type":"application/json"},signal:s.controller.signal,body:JSON.stringify({reviewCode:reviewCode(),context:startingContext})});
   const result=await response.json();if(!response.ok||!result.ticket)throw Error(response.status===404?"Voice consultation is being prepared. Please continue with text.":result.error||"Voice consultation is unavailable. Please continue with text.");
   s.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
   if(s.cancelled){s.stream.getTracks().forEach(t=>t.stop());return;}
   if(s.audio.sampleRate!==24000)throw Error("This device cannot use live voice here. Please use the recording button or type below.");
   await s.audio.audioWorklet.addModule("/live-audio-worklet.js");if(s.cancelled)return;
   s.source=s.audio.createMediaStreamSource(s.stream);s.worklet=new AudioWorkletNode(s.audio,"dmc-microphone");
   const url=new URL(apiBase+"/live-concierge/socket",window.location.href);url.protocol=url.protocol==="https:"?"wss:":"ws:";
   s.socket=new WebSocket(url);
   s.socket.onopen=()=>{if(!s.cancelled)s.socket.send(JSON.stringify({ticket:result.ticket}));};
   s.worklet.port.onmessage=event=>{if(s.socket.readyState!==1||!s.ready)return;const bytes=new Uint8Array(event.data);let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);if(s.socket.bufferedAmount<80000)s.socket.send(JSON.stringify({type:"audio",audio:btoa(binary)}));else{setMessage("The connection is slow. Please try again later.");stop();}};
   s.socket.onmessage=event=>{
    if(s.cancelled)return;let data;try{data=JSON.parse(event.data);}catch{return;}
    if(data.type==="ready"){s.ready=true;if(guided&&contextRef.current.modeSelected)s.socket.send(JSON.stringify({type:"card_mode",mode:contextRef.current.mode}));setPhase("listening");s.source.connect(s.worklet);s.worklet.connect(s.audio.destination);const seconds=Math.min(90,Math.max(1,Number(data.maxSeconds)||90)),endsAt=Date.now()+seconds*1000;setRemaining(seconds);s.clock=setInterval(()=>setRemaining(Math.max(0,Math.ceil((endsAt-Date.now())/1000))),1000);s.timer=setTimeout(finish,seconds*1000);}
    else if(data.type==="transcript"){if(data.role==="user"){s.userTranscript=((s.userTranscript||"")+data.delta).slice(-2000);callbacks.current.onTranscript?.(s.userTranscript);}setLines(previous=>{const next=[...previous],last=next.at(-1);if(last?.role===data.role)next[next.length-1]={...last,text:(last.text+data.delta).slice(-2000)};else next.push({role:data.role,text:data.delta});return next.slice(-6);});}
    else if(data.type==="thinking")setPhase("thinking");
    else if(data.type==="plan"){callbacks.current.onPlan?.(data);setPhase("listening");}
    else if(data.type==="audio"){
     const binary=atob(data.audio),buffer=s.audio.createBuffer(1,Math.floor(binary.length/2),24000),channel=buffer.getChannelData(0);for(let i=0;i<channel.length;i++){let v=binary.charCodeAt(i*2)|(binary.charCodeAt(i*2+1)<<8);if(v>=32768)v-=65536;channel[i]=v/32768;}
     if(s.nextAudio>s.audio.currentTime+1){s.nodes.forEach(n=>n.stop());s.nodes.clear();s.nextAudio=s.audio.currentTime;}
     const node=s.audio.createBufferSource();node.buffer=buffer;node.connect(s.audio.destination);s.nodes.add(node);node.onended=()=>s.nodes.delete(node);const startAt=Math.max(s.audio.currentTime+.02,s.nextAudio);node.start(startAt);s.nextAudio=startAt+buffer.duration;
    }else if(data.type==="error"){setMessage(data.message);stop();}
    else if(data.type==="closed")finish();
   };
   s.socket.onerror=()=>{if(s.cancelled||current.current!==s)return;setMessage("The voice connection was interrupted. Your text consultation is still here.");stop();};
   s.socket.onclose=()=>{if(!s.cancelled){setMessage("Voice conversation ended. You can review the draft or continue by typing.");stop();}};
  }catch(error){if(!s.cancelled){setMessage(error.name==="NotAllowedError"?"Microphone access was not allowed. You can still type or use the recording button.":error.message);stop();}}
 }
 const active=phase!=="idle";
 return <div className="live-consultation">
  <button type="button" className="live-consultation-button" disabled={!active&&disabled} onClick={active?stop:()=>start()} aria-pressed={active}>{active?"End voice conversation":"Talk to the card assistant"}</button>
  <p>Have a conversation about your story, words and music. AI voice preview · up to 90 seconds. Your microphone audio is sent to our AI provider only after you choose to start.</p>
  {active&&<p role="status">{phase==="connecting"?"Connecting your voice assistant…":phase==="thinking"?"Preparing your card and music recommendation…":"Listening — speak naturally. You can interrupt or end at any time."}</p>}
  {active&&remaining!==null&&<p role={remaining<=20?"status":undefined}>{remaining<=20?`Wrapping up — ${remaining}s left in this short preview. Finish your thought; then review your draft or continue by typing.`:`Voice preview · ${remaining}s remaining`}</p>}
  {message&&<p role="status">{message}</p>}
  {!!lines.length&&<details open><summary>Voice conversation text</summary>{lines.map((line,i)=><p key={i}><strong>{line.role==="user"?"You":"Assistant"}:</strong> {line.text}</p>)}</details>}
 </div>;
});
