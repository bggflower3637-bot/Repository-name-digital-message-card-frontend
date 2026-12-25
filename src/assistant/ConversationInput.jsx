import React,{useEffect,useRef,useState} from 'react';
import {sanitizeDmc} from './dmcAdapter.mjs';
import {viewportContext} from './viewportContext.mjs';

export default function ConversationInput({cardResume,originalStory,active,apiBase,screen,lines,revision,onBusy,onReply,onType,onClear}){
 const [input,setInput]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=useRef(null);
 // Independent of the six displayed turns. Keep intent even on a rejected translation.
 const languageIntent=useRef();
 const key=[screen.product,screen.photoSubject,screen.stage,screen.classicStep].join(':');
 useEffect(()=>()=>{
  const controller=pending.current;
  pending.current=null;
  controller?.abort();
  if(controller)onBusy(false);
 },[onBusy]);
 useEffect(()=>{
  setError('');
  if(pending.current){
   pending.current.abort();
   pending.current=null;
   setBusy(false);onBusy(false);
   setError('Your step changed. Send again when ready.');
  }
 },[key,onBusy]);
 async function send(event){
  event.preventDefault();
  const story=input.trim();
  if(!story||pending.current||active)return;
  const controller=new AbortController();
  pending.current=controller;
  setBusy(true);onBusy(true);setError('');onClear();
  const timeout=setTimeout(()=>controller.abort(),65000);
  try{
   const history=lines.filter(line=>line.text.trim()).slice(-6).map(line=>({role:line.role,content:line.text.slice(-2000)}));
   const response=await fetch(apiBase+'/card-concierge',{
    method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
    body:JSON.stringify({textChat:true,cardResume,story,history,originalStory:originalStory||undefined,languageIntent:languageIntent.current,screen:{...sanitizeDmc(screen),schemaVersion:1},viewport:viewportContext()})
   });
   const data=await response.json();
   if(pending.current!==controller)return;
   if(data.languageIntent)languageIntent.current=data.languageIntent;
   if(!response.ok||!data.ok)throw Error(data.error||'Please try again.');
   const plan=data.plan;
   if(data.textChat!==true||!['clarify','draft'].includes(plan?.stage)||!plan.reply?.trim()||
      (plan.stage==='draft'&&(!plan.message?.trim()||!plan.script?.trim())))throw Error('The chat reply was incomplete. Please try again.');
   const text=[plan.reply,plan.stage==='draft'?plan.message:'',plan.question].filter(Boolean).filter((part,i,all)=>all.indexOf(part)===i).join('\n');
   onReply(story,{role:'assistant',text,revision,product:screen.product,photoSubject:screen.photoSubject,plan});
   setInput('');
  }catch(e){
   if(pending.current===controller)setError(e.name==='AbortError'?'The reply timed out. Please try again.':e.message);
  }finally{
   clearTimeout(timeout);
   if(pending.current===controller){pending.current=null;setBusy(false);onBusy(false);}
  }
 }
 return <>
  {busy&&<span className="conversation-note" role="status">Writing a reply…</span>}
  {error&&<span className="conversation-note" role="alert">{error}</span>}
  <form className="conversation-input" onSubmit={send}>
   <textarea aria-label="Message AI Help" rows={1} maxLength={2000} value={input} readOnly={busy}
    placeholder={active?'Tap to switch to typing':'Type in your language…'}
    onFocus={()=>{if(active)onType();}} onClick={()=>{if(active)onType();}}
    onChange={event=>{if(active)onType();setInput(event.target.value);}}
    onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){send(event);}}}/>
   <button type="submit" disabled={!input.trim()||active||busy}>Send</button>
  </form>
  {!active&&<small className="conversation-note">AI receives your messages and screen context. Your mic stays off until you start voice.</small>}
 </>;
}
