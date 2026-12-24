import PhotoTime from './PhotoTime';
import {photoTime} from './photo-time.mjs';
import React, {forwardRef, useEffect, useId, useImperativeHandle, useRef, useState} from "react";
import MediaChoices from "./MediaChoices";
import VoiceInput from "./VoiceInput";
import LiveConsultation from "./LiveConsultation";
import {collection} from "./CollectionStudio";
import {musicFor} from "./MusicLibrary";
import "./CardConcierge.css";

function historyPlan(p){return JSON.stringify({reply:"Previous draft",stage:p.stage,brief:p.brief,title:p.title,message:p.message,script:p.script,tone:p.tone,backgroundId:p.backgroundId,voiceStyle:p.voiceStyle,musicEnabled:p.musicEnabled,...(p.musicId?{musicId:p.musicId}:{}),musicReason:(p.musicReason||"").slice(0,200),visualReason:(p.visualReason||"").slice(0,200),question:""});}

export default forwardRef(function CardConcierge({prior,apiBase, mode, photoSubject="person", onApply, simple=false, initialPlan=null,initialState=null,onStateChange,voiceManaged=false,selfDirected=false,followParentMode=false,incomingVoiceDraft=null,scrollClassic=false,stageReview=false},ref) {
 const [aiHelp,setAiHelp]=useState(initialState?.aiHelp??!selfDirected);
 useEffect(()=>{if(followParentMode)setAiHelp(!selfDirected);},[followParentMode,selfDirected]);
 const manual=selfDirected&&!aiHelp;
 const spokenLimit=mode==='photo'?(photoSubject==='pet'?80:160):500;
 const [story,setStory]=useState(initialState?.story??(manual&&initialPlan?.message?initialPlan.message:""));
 const timed=manual&&mode==='photo';
 const tooLong=timed&&photoTime(story,photoSubject).over;
 const [music,setMusic]=useState(initialState?.music??initialPlan?.musicPreference??"");
 const [visual,setVisual]=useState(initialState?.visual??initialPlan?.visualPreference??"");
 const [history,setHistory]=useState(()=>initialState?.history||(initialPlan?[{role:"user",content:initialPlan.originalStory||initialPlan.message},{role:"assistant",content:historyPlan(initialPlan)}]:[]));
 const [plan,setPlan]=useState(initialPlan||initialState?.plan||null);
 const [method,setMethod]=useState(!voiceManaged&&initialState?.method==="talk"?"talk":"type");
 const methodId=useId();
 const lastVoiceDraft=useRef(null);
 useEffect(()=>{if(!incomingVoiceDraft){if(lastVoiceDraft.current){setPlan(null);setStory(initialState?.story||"");}lastVoiceDraft.current=null;return;}lastVoiceDraft.current=incomingVoiceDraft;setStory(incomingVoiceDraft.plan.message);if(manual||stageReview)setPlan(incomingVoiceDraft.plan);setMethod("type");},[incomingVoiceDraft]);
 const stateCallback=useRef(onStateChange);stateCallback.current=onStateChange;
 useEffect(()=>{stateCallback.current?.({story,music,visual,history,plan,method,aiHelp});},[story,music,visual,history,plan,method,aiHelp]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [applied,setApplied]=useState(false);
 const [liveActive,setLiveActive]=useState(false);
 const request=useRef(null);
 const voiceDraft=useRef(false);
 useImperativeHandle(ref,()=>({setMessage(text){if(busy||liveActive||typeof text!=="string"||!text.trim()||text.length>spokenLimit)return false;setStory(text);setPlan(previous=>previous?{...previous,message:text,script:text}:previous);setMethod("type");return true;},review(){if(busy||liveActive)return;if(manual)return useWords();if(plan&&plan.stage!=='clarify'&&plan.message&&plan.script){onApply(plan);return true;}setError('Prepare a draft before continuing to message review.');}}));
 useEffect(()=>{if(simple&&!stageReview&&voiceDraft.current&&!liveActive&&plan?.stage==="draft"){voiceDraft.current=false;onApply(plan);}},[simple,liveActive,plan,onApply]);
 const storyField=useRef(null);
 function requireStory(){
  if(story.trim())return true;
  setError("Tell us a little about your message first — type it or use the microphone above.");
  storyField.current?.focus();
  return false;
 }
 function requireExactWords(){
  if(!requireStory())return false;
  if(mode==='photo'&&story.trim().length<=spokenLimit&&photoTime(story,photoSubject).over){setError('Shorten the spoken message to fit the video time limit.');storyField.current?.focus();return false;}
  if(story.trim().length<=spokenLimit)return true;
  setError(`Keep the video message within ${spokenLimit} characters. Shorten it, or use AI help to shape your story.`);
  storyField.current?.focus();return false;
 }
 useEffect(()=>()=>request.current?.abort(),[]);
 function useWords(){if(!requireExactWords())return false;onApply({...(initialPlan||plan||{}),title:initialPlan?.title||plan?.title||"Just for you",originalStory:story,message:story,script:story,tone:initialPlan?.tone||plan?.tone||"warm",voiceStyle:initialPlan?.voiceStyle||plan?.voiceStyle||"female_soft",musicEnabled:initialPlan?.musicEnabled??plan?.musicEnabled??true,backgroundId:initialPlan?.backgroundId||plan?.backgroundId||"blossoms",musicReason:"Your selected background music.",visualReason:"Your selected background."});return true;}
 async function ask(event){
  event.preventDefault();if(manual){useWords();return;}if(busy||liveActive||!requireStory())return;
  const controller=new AbortController();request.current=controller;
  const timer=setTimeout(()=>controller.abort(),75000);
  setBusy(true);setError("");setApplied(false);
  try{
   const response=await fetch(apiBase+"/card-concierge",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({story,brief:plan?.brief||initialPlan?.brief,originalStory:plan?.originalStory||initialPlan?.originalStory||story,music,visual,mode,photoSubject,history:plan?[...history.slice(0,-1),{role:"assistant",content:historyPlan(plan)}].slice(-12):history}),signal:controller.signal});
   const result=await response.json();
   if(!response.ok||!result.ok)throw Error(result.error||"We could not prepare a draft. Please try again.");
   const p=result.plan;
   if(!p||!collection[p.tone]||typeof p.script!=="string"||typeof p.message!=="string")throw Error("The recommendation was incomplete. Please try again.");
   if(simple&&p.stage==="draft"){onApply({...p,originalStory:plan?.originalStory||initialPlan?.originalStory||story,...(music?{musicPreference:music}:{}),...(visual?{visualPreference:visual}:{})});return;}
   setPlan({...p,originalStory:plan?.originalStory||initialPlan?.originalStory||story,...(music?{musicPreference:music}:{}),...(visual?{visualPreference:visual}:{})});
   setHistory([...history,{role:"user",content:story},{role:"assistant",content:historyPlan(p)}].slice(-12));
  }catch(e){if(request.current===controller)setError(e.name==="AbortError"?"The assistant took too long. Your story is saved here; please try again.":e.message);}
  finally{clearTimeout(timer);if(request.current===controller){setBusy(false);request.current=null;}}
 }
 return <section className={"card-concierge"+(simple?" card-concierge--simple":"")} id={simple?"story-assistant":"create-with-ai"} aria-labelledby="concierge-title">
  <div className="concierge-intro">{manual?<><p className="eyebrow">YOUR WORDS. YOUR WAY.</p><h2>Write your message.</h2><p>Use your own words, then choose the music and background. AI help is here whenever you want it.</p></>:<><p className="eyebrow">A LITTLE HELP. A LOT OF HEART.</p><h2 id="concierge-title">Tell us the story.<br/><em>We’ll help you shape the gift.</em></h2><p>Start with a memory, a celebration, or something you find hard to say. Your AI card assistant helps with the words, music, and feeling.</p></>}</div>
  {!manual&&<div className="concierge-methods" role="tablist" aria-label="How would you like to share your story?">{(voiceManaged?[["type","Type your story"]]:[["type","Type your story"],["talk","Talk with AI"]]).map(([value,label])=><button key={value} type="button" role="tab" id={methodId+value} aria-selected={method===value} tabIndex={method===value?0:-1} onKeyDown={event=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;event.preventDefault();if(voiceManaged)return;const next=event.key==="Home"?"type":event.key==="End"?"talk":method==="type"?"talk":"type";setMethod(next);document.getElementById(methodId+next)?.focus();}} aria-controls={methodId+"panel"} disabled={busy} onClick={()=>setMethod(value)}>{label}</button>)}</div>}
  <div className="concierge-workspace">
   <form onSubmit={ask} role={manual?"form":"tabpanel"} aria-label={manual?"Write your message":undefined} id={methodId+"panel"} aria-labelledby={manual?undefined:methodId+method}>
    {!manual&&method==="talk"&&<LiveConsultation disabled={busy} apiBase={apiBase} context={{story,originalStory:plan?.originalStory||"",music,visual,mode,photoSubject,brief:plan?.brief,history}} onActiveChange={setLiveActive} onPlan={result=>{const p=result.plan;if(!p||!collection[p.tone]||typeof p.script!=="string"||typeof p.message!=="string")return;voiceDraft.current=true;setPlan({...p,originalStory:result.originalStory,musicPreference:music,visualPreference:visual});setHistory(result.history);setStory(result.transcript);setApplied(false);setError("");}}/>}
    {(manual||method==="type")&&<>
    <div className="field"><label htmlFor={methodId+"story"}>{manual?"Your message":plan?.stage==="clarify"?"Tell us a little more":plan?"Tell us what you’d like to change":"Who is it for, and what would you like them to feel?"}</label><div className="concierge-story-control"><textarea id={methodId+"story"} ref={storyField} maxLength={manual&&!timed?spokenLimit:2000} aria-describedby={manual?methodId+"limit":undefined} rows={4} value={story} disabled={busy||liveActive} aria-invalid={!!error&&!story.trim()} onChange={e=>{setStory(e.target.value);if(error)setError("");}} placeholder="It’s my mom’s birthday. I live far away and want her to know how grateful I am…"/>{!busy&&!liveActive&&<VoiceInput compact recordingLimit={timed?(photoSubject==="pet"?10:17):0} maxLength={manual&&!timed?spokenLimit:2000} apiBase={apiBase} value={story} onChange={setStory} label="Dictate your story"/>}</div>{timed&&<div id={methodId+"limit"}><PhotoTime value={story} subject={photoSubject} apiBase={apiBase} onEdit={()=>storyField.current?.focus()} onApply={v=>{setStory(v);setError("");}}/></div>}{manual&&!timed&&<p id={methodId+"limit"} className="concierge-disclosure">{story.length} / {spokenLimit} characters for your video message. For a longer story, choose AI help.</p>}<p className="concierge-disclosure">Type, or tap the microphone to dictate. Supported browsers show words as you speak using their speech service and device language; otherwise text appears after recording.</p></div>
    {prior&&!story.trim()&&!plan&&(!manual||timed||prior.text.length<=spokenLimit)&&
     <button type="button" data-reuse-words className="text-button" disabled={busy||liveActive}
      onClick={()=>{setStory(prior.text);setError("");storyField.current?.focus();}}>Use my {prior.card} words</button>}
    {!manual&&!scrollClassic&&<><label className="field">Music you have in mind <span className="concierge-optional">(optional)</span><input maxLength={300} value={music} disabled={busy||liveActive} onChange={e=>setMusic(e.target.value)} placeholder="Gentle and hopeful, with a little piano feeling…"/></label>
    <label className="field">Background you have in mind <span className="concierge-optional">(optional)</span><input maxLength={300} value={visual} disabled={busy||liveActive} onChange={e=>setVisual(e.target.value)} placeholder="Flowers, a calm garden, or a setting that matters to you…"/></label>
    <p className="concierge-disclosure">Your text is sent to our AI provider to prepare a suggestion. We currently recommend from our existing music collection. Named songs are not used, and custom music generation is not available yet.</p></>}
    {scrollClassic&&!manual&&<p className="concierge-disclosure">Your story is sent to our AI provider when you request a draft.</p>}
    {scrollClassic&&manual&&story.trim()&&<p className="classic-scroll-cue">Music, background and preview are below ↓</p>}
    <div className="concierge-actions"><button data-assistant-wording-review={manual?"true":undefined} className={scrollClassic&&manual?"text-button":"primary-button"} type="submit" disabled={busy||liveActive||tooLong}>{manual?"Review wording":busy?"Thinking about your card…":plan?.stage==="clarify"?(scrollClassic?"Send my answer":"Continue with my answer"):plan?(scrollClassic?"Update my message":"Refine my recommendation"):"Help me create something personal"}</button>{!manual&&simple&&!plan&&<button type="button" className="text-button" disabled={busy||liveActive} onClick={()=>{if(requireExactWords())onApply({title:"Just for you",originalStory:story,message:story,script:story,tone:"warm",voiceStyle:"female_soft",musicEnabled:true,backgroundId:"blossoms",...(music?{musicPreference:music}:{}),...(visual?{visualPreference:visual}:{}),musicReason:"A gentle instrumental from our existing collection.",visualReason:"A warm, understated setting for your words."});}}>Use my words as written</button>}{!scrollClassic&&!manual&&plan&&<button type="button" className="text-button" disabled={busy||liveActive} onClick={()=>{setPlan(null);setHistory([]);setApplied(false);setError("");}}>Start a new idea</button>}</div>
    {selfDirected&&<button type="button" className="text-button" disabled={busy||liveActive} onClick={()=>{if(aiHelp&&plan?.message)setStory(plan.message);setAiHelp(!aiHelp);setMethod("type");}}>{manual?"Help me polish this":"Continue on my own"}</button>}
    {busy&&<p role="status">Preparing your words and a matching atmosphere…</p>}{error&&<p className="concierge-error" role="alert">{error}</p>}
    </>}
   </form>
   {!manual&&<div className="concierge-result" aria-live="polite" aria-busy={busy}>
    {!plan?<div className="concierge-empty"><span aria-hidden="true">✦</span><h3>Your story comes first.</h3><p>We’ll prepare a written message, words for the video, and a suggested music and visual atmosphere. You make the final choices.</p><ol><li>Your message</li><li>The music & mood</li><li>The finishing touches</li></ol></div>:plan.stage==="clarify"?<div className="concierge-clarify"><p className="concierge-reply">{plan.reply}</p><h3>{plan.question}</h3><p className="concierge-disclosure">Share just what feels relevant. You can answer by typing or using the microphone.</p></div>:<>
     <p className="concierge-reply">{plan.reply}</p>
     <h3>{plan.title}</h3><p className="concierge-written">{plan.message}</p>
     <details><summary>Words for the video</summary><p className="concierge-written">{plan.script}</p></details>
     <h4>Music & atmosphere · {plan.musicEnabled?musicFor(plan).name:'No background music'}</h4><p>{plan.musicReason}</p>
     <MediaChoices plan={plan} onChange={p=>{setPlan(p);setApplied(false);}} audioLabel="Recommended music sample"/>
     <p>{plan.visualReason}</p><p className="concierge-voice">Suggested voice: {(plan.voiceStyle||"female_soft").replaceAll("_"," ")}</p>
     {plan.question&&<p className="concierge-question">{plan.question}</p>}
     <button className="primary-button" type="button" disabled={busy||liveActive} onClick={()=>{onApply(plan);setApplied(true);}}>Use this draft in my card</button><p className="concierge-disclosure">Applies these words, voice and atmosphere to your editor. Review and edit them before ordering. No payment or video generation starts here.</p>
     {applied&&<p role="status">Draft applied. Your editor is ready below.</p>}
    </>}
   </div>}
  </div>
 </section>;
});
