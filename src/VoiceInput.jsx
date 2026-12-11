import React,{useEffect,useRef,useState} from "react";
import "./VoiceInput.css";
let microphoneOwner=null;

export default function VoiceInput({apiBase,value,onChange,label="Speak instead of typing",onStart,compact=false}) {
 const [phase,setPhase]=useState("idle"),[message,setMessage]=useState("");
 const current=useRef({value,onChange,onStart});current.current={value,onChange,onStart};
 const session=useRef(null),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;const s=session.current;if(!s)return;s.cancelled=true;clearTimeout(s.timer);s.controller?.abort();if(s.recorder?.state==="recording")s.recorder.stop();s.stream?.getTracks().forEach(t=>t.stop());if(microphoneOwner===s)microphoneOwner=null;};},[]);
 const stop=()=>{const s=session.current;if(s?.recorder?.state==="recording"){setPhase("transcribing");setMessage("Turning your recording into text…");s.recorder.stop();}};
 const start=async()=>{
  if(microphoneOwner){setMessage("Finish the other recording first.");return;}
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
     if(next.length>3000)throw Error("This recording exceeds the 3,000-character limit. Shorten your message and record a shorter passage.");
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
 const action=phase==="recording"?"Stop & add text":phase==="transcribing"?"Converting recording…":phase==="requesting"?"Waiting for microphone…":label;
 return <div className={"voice-input"+(compact?" voice-input--compact":"")}><button className={phase==="recording"?"voice-input-button recording":"voice-input-button"} type="button" onClick={phase==="recording"?stop:start} disabled={["requesting","transcribing"].includes(phase)} aria-pressed={phase==="recording"} aria-label={compact?action:undefined} title={compact?action:undefined}><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>{!compact&&action}</button>{!compact&&<p className="voice-input-hint">Speak in your preferred language. Your recording is sent for speech-to-text conversion; review the words before continuing.</p>}<p className="voice-input-status" role="status" aria-live="polite">{message}</p></div>;
}
