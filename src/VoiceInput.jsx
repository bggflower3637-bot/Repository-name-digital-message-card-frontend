import React,{useEffect,useRef,useState} from "react";
import "./VoiceInput.css";
let microphoneOwner=null;

export default function VoiceInput({apiBase,value,onChange,label="Speak instead of typing",onStart,onBusyChange,compact=false,recordingLimit=0,maxLength=3000}) {
 const [phase,setPhase]=useState("idle"),[message,setMessage]=useState("");
 useEffect(()=>{
  if(!recordingLimit||phase!=="recording"||!session.current?.recorder)return;
  const start=Date.now();
  const tick=()=>{const elapsed=Math.floor((Date.now()-start)/1000);setMessage("Recorded "+elapsed+" / "+recordingLimit+" sec of speech. Video estimate updates after transcription.");};
  tick();const timer=setInterval(tick,500);return ()=>clearInterval(timer);
 },[phase,recordingLimit]);
 useEffect(()=>{onBusyChange?.(phase!=="idle");},[onBusyChange,phase]);
 const current=useRef({value,onChange,onStart});current.current={value,onChange,onStart};
 const session=useRef(null),mounted=useRef(false),browserFailed=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;const s=session.current;if(!s)return;s.cancelled=true;clearTimeout(s.timer);s.controller?.abort();s.recognition?.abort();if(s.recorder?.state==="recording")s.recorder.stop();s.stream?.getTracks().forEach(t=>t.stop());if(microphoneOwner===s)microphoneOwner=null;};},[]);
 const stop=()=>{const s=session.current;if(s?.recognition){clearTimeout(s.timer);s.recognition.stop();return;}if(s?.recorder?.state==="recording"){setPhase("transcribing");setMessage("Turning your recording into text…");s.recorder.stop();}};
 const start=async()=>{
  if(microphoneOwner){setMessage("Finish the other recording first.");return;}
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(Recognition&&!browserFailed.current){
   const s={cancelled:false,base:current.current.value,lastWritten:current.current.value};session.current=s;microphoneOwner=s;
   const done=()=>{clearTimeout(s.timer);if(microphoneOwner===s)microphoneOwner=null;if(mounted.current&&!s.cancelled)setPhase("idle");};
   try{
    const recognition=new Recognition();s.recognition=recognition;recognition.lang=navigator.language||"en-US";recognition.continuous=true;recognition.interimResults=true;recognition.maxAlternatives=1;
    recognition.onstart=()=>{if(s.cancelled)return;current.current.onStart?.();setPhase("recording");setMessage("Listening… your words appear as you speak. Review them when you finish.");};
    recognition.onresult=event=>{
     if(s.cancelled)return;
     if(current.current.value!==s.lastWritten){s.cancelled=true;recognition.abort();done();if(mounted.current){setPhase("idle");setMessage("Dictation paused to keep your typed edits. Tap the microphone to continue.");}return;}
     const spoken=Array.from(event.results,result=>result[0]?.transcript||"").join(" ").trim();if(!spoken)return;
     const next=(s.base.trimEnd()?s.base.trimEnd()+"\n":"")+spoken;
     if(next.length>maxLength){setMessage("The message limit was reached. Your words are kept; shorten the message to continue.");recognition.stop();return;}
     s.lastWritten=next;current.current.onChange(next);
    };
    recognition.onerror=event=>{if(s.cancelled)return;s.failed=true;if(!["not-allowed","service-not-allowed"].includes(event.error))browserFailed.current=true;setMessage(["not-allowed","service-not-allowed"].includes(event.error)?"Microphone access was denied. Allow it in your browser settings, then try again.":"Live dictation is unavailable. Your text is kept. Tap the microphone again to record and convert after stopping.");recognition.abort();done();};
    recognition.onend=()=>{done();if(!s.cancelled&&!s.failed)setMessage(s.lastWritten===s.base?"No speech was detected. Tap the microphone to try again.":"Your words are in the field. Please review them.");};
    setPhase("requesting");setMessage("Allow your browser’s speech service to listen. Words appear while you speak.");recognition.start();s.timer=setTimeout(()=>recognition.stop(),60000);return;
   }catch{browserFailed.current=true;s.cancelled=true;done();if(mounted.current)setPhase("idle");setMessage("Live dictation could not start. Tap the microphone again to record instead.");return;}
  }
  if(!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder==="undefined"){setMessage("Recording is not supported here. Try Safari or Chrome, or use your keyboard’s microphone.");return;}
  const s={cancelled:false};session.current=s;microphoneOwner=s;
  setPhase("requesting");setMessage("Allow microphone access to start. Record up to 60 seconds.");
  try {
   s.stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(s.cancelled){s.stream.getTracks().forEach(t=>t.stop());return;}
   const mime=["audio/webm;codecs=opus","audio/mp4","audio/webm"].find(type=>MediaRecorder.isTypeSupported?.(type));
   s.recorder=new MediaRecorder(s.stream,mime?{mimeType:mime}:undefined);
   const chunks=[];
   s.recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
   s.recorder.onstop=async()=>{
    clearTimeout(s.timer);s.stream.getTracks().forEach(t=>t.stop());
    if(s.cancelled)return;
    setPhase("transcribing");setMessage("Turning your recording into text…");
    try {
     const type=(s.recorder.mimeType||chunks[0]?.type||"audio/webm").split(";")[0];
     const blob=new Blob(chunks,{type});
     if(!blob.size)throw Error("No audio was recorded. Please try again.");
     const form=new FormData();form.append("audio",blob,type.includes("mp4")?"recording.m4a":"recording.webm");
     s.controller=new AbortController();s.timer=setTimeout(()=>s.controller.abort(),70000);
     const response=await fetch(apiBase+"/transcribe-audio",{method:"POST",body:form,signal:s.controller.signal});
     const result=await response.json();
     if(!response.ok||!result.ok||!result.text?.trim())throw Error("We could not convert this recording. Please try again or type your message.");
     if(s.cancelled)return;
     const previous=current.current.value.trim();const next=(previous?previous+"\n":"")+result.text.trim();
     if(next.length>maxLength)throw Error("This recording exceeds the message limit. Shorten your message and record a shorter passage.");
     current.current.onChange(next);
     setMessage("Your recording was added to this field. Please review it.");
    } catch(error){if(!s.cancelled)setMessage(error.name==="AbortError"?"Conversion timed out. Your existing text is safe. Try a shorter recording.":error.message);}
    finally{clearTimeout(s.timer);if(microphoneOwner===s)microphoneOwner=null;if(mounted.current&&!s.cancelled)setPhase("idle");}
   };
   s.recorder.onerror=()=>{setMessage("Recording stopped unexpectedly. Please try again.");if(s.recorder.state==="recording")s.recorder.stop();};
   current.current.onStart?.();s.recorder.start();setPhase("recording");setMessage("Recording… speak now, then choose Stop & add text.");
   s.timer=setTimeout(()=>{if(s.recorder.state==="recording")s.recorder.stop();},60000);
  } catch(error){s.stream?.getTracks().forEach(t=>t.stop());if(microphoneOwner===s)microphoneOwner=null;if(mounted.current&&!s.cancelled){setPhase("idle");setMessage(error.name==="NotAllowedError"?"Microphone access was denied. Allow it in your browser settings, then try again.":"Could not start recording. Check your microphone and try again.");}}
 };
 const action=phase==="recording"?(session.current?.recognition?"Stop dictation":"Stop & add text"):phase==="transcribing"?"Converting recording…":phase==="requesting"?"Waiting for microphone…":label;
 return <div className={"voice-input"+(compact?" voice-input--compact":"")}><button className={phase==="recording"?"voice-input-button recording":"voice-input-button"} type="button" onClick={phase==="recording"?stop:start} disabled={["requesting","transcribing"].includes(phase)} aria-pressed={phase==="recording"} aria-label={compact?action:undefined} title={compact?action:undefined}><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>{!compact&&action}</button>{!compact&&<p className="voice-input-hint">Live dictation uses your browser’s speech service and device language where supported. Other browsers convert after recording. Review the words before continuing.</p>}<p className="voice-input-status" role="status" aria-live="polite">{message}</p></div>;
}
