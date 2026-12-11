import React, {useEffect, useLayoutEffect, useRef, useState} from "react";
import PhoneHero from "./PhoneHero";
import BrandLogo from "./BrandLogo";
import CardConcierge from "./CardConcierge";
import SenderCardReview from "./SenderCardReview";
import MediaChoices, {backgroundFor, backgrounds} from "./MediaChoices";
import VoiceInput from "./VoiceInput";
import {collection} from "./CollectionStudio";
import "./App.css";
import "./SimpleStudio.css";
import "./PastelTheme.css";
import "./WatercolorTheme.css";
import "./StudioPalette.css";

function readDraft(){try{return JSON.parse(sessionStorage.getItem("dmc:simple-draft")||"null")||{};}catch{return {};}}
function reviewAccess(){try{const params=new URLSearchParams(window.location.hash.slice(1)),voice=params.get("voice_review");if(/^[a-f0-9]{64}$/.test(voice||""))sessionStorage.setItem("dmc:voice-review",voice);const token=params.get("review");if(/^[a-f0-9]{64}$/.test(token||""))sessionStorage.setItem("dmc:review-token",token);return sessionStorage.getItem("dmc:review-token")||"";}catch{return "";}}
export default function SimpleStudio({apiBase}){
 const [reviewToken]=useState(reviewAccess);
 const externalOrder=!reviewToken||new URLSearchParams(window.location.search).get("source")==="doordash";
 const activeKey=externalOrder?"dmc:doordash-active":"dmc:active-card",attemptKey=externalOrder?"dmc:doordash-attempt":"dmc:generation-attempt";
 const [saved]=useState(readDraft);
 const [consultations,setConsultations]=useState(saved.consultations||{});
 const [mode,setMode]=useState(["quick","photo"].includes(saved.mode)?saved.mode:"");
 const [choosing,setChoosing]=useState(!["quick","photo"].includes(saved.mode));
 const [draft,setDraft]=useState(saved.draft||null);
 const [editing,setEditing]=useState(false);
 const [reviewEditing,setReviewEditing]=useState(false);
 const [photo,setPhoto]=useState(null),[photoUrl,setPhotoUrl]=useState("");
 const [consent,setConsent]=useState(false),[error,setError]=useState("");
 const [sender,setSender]=useState(saved.sender||""),[recipient,setRecipient]=useState(saved.recipient||""),[email,setEmail]=useState(saved.email||"");
 const [orderReference,setOrderReference]=useState(saved.orderReference||""),[customerName,setCustomerName]=useState(saved.customerName||"");
 const [phone,setPhone]=useState(saved.phone||"");
 const [complete,setComplete]=useState(false);
 const [submitting,setSubmitting]=useState(false),[order,setOrder]=useState(()=>{try{if(externalOrder){const p=new URLSearchParams(window.location.hash.slice(1)),orderId=p.get("request"),accessToken=p.get("access");if(/^dd_[a-f0-9-]{36}$/.test(orderId||"")&&/^[a-f0-9]{64}$/.test(accessToken||"")){const active={orderId,accessToken};sessionStorage.setItem(activeKey,JSON.stringify(active));return active;}}return JSON.parse(sessionStorage.getItem(activeKey)||"null");}catch{return null;}}),[job,setJob]=useState(null),[pollRetry,setPollRetry]=useState(0);
 const attempt=useRef((()=>{try{return JSON.parse(sessionStorage.getItem(attemptKey)||"null");}catch{return null;}})());
 useEffect(()=>{if(!order)return;let stopped=false,timer,controller;async function poll(){controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);try{const r=await fetch(apiBase+"/orders/"+encodeURIComponent(order.orderId),{headers:{Authorization:"Bearer "+order.accessToken},cache:"no-store",signal:controller.signal});const data=await r.json();if(!r.ok)throw Error(data.error||"Could not check your card. Do not submit another order.");if(stopped)return;setJob(data);setError("");if(!["pending","rejected"].includes(data.intakeStatus)&&!["error","interrupted"].includes(data.status)&&!(data.status==="completed"&&data.emailSent))timer=setTimeout(poll,5000);}catch(e){if(!stopped)setError("We could not check delivery. Your order is saved; do not create another one. Use Check again below.");}finally{clearTimeout(timeout);}}poll();return()=>{stopped=true;clearTimeout(timer);controller?.abort();};},[apiBase,order,pollRetry]);
 useEffect(()=>{if(!photo){setPhotoUrl("");return;}const url=URL.createObjectURL(photo);setPhotoUrl(url);return()=>URL.revokeObjectURL(url);},[photo]);
 useEffect(()=>{try{sessionStorage.setItem("dmc:simple-draft",JSON.stringify({mode,draft,sender,recipient,email,phone,orderReference,customerName,consultations}));}catch{}},[mode,draft,sender,recipient,email,phone,orderReference,customerName,consultations]);
 const [destination,setDestination]=useState(null);
 useLayoutEffect(()=>{
  if(!destination)return;const target=document.getElementById(destination.id);if(!target)return;
  target.focus({preventScroll:true});
  if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){target.scrollIntoView({behavior:"instant",block:"start"});return;}
  const start=window.scrollY,offset=(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0)+(parseFloat(getComputedStyle(target).scrollMarginTop)||0);
  const end=Math.max(0,Math.min(start+target.getBoundingClientRect().top-offset,document.documentElement.scrollHeight-window.innerHeight));
  const duration=520,started=performance.now();let frame;
  const cancel=()=>cancelAnimationFrame(frame);
  const step=now=>{const progress=Math.min(1,(now-started)/duration),eased=1-Math.pow(1-progress,3);window.scrollTo({top:start+(end-start)*eased,behavior:"instant"});if(progress<1)frame=requestAnimationFrame(step);};
  frame=requestAnimationFrame(step);
  window.addEventListener("wheel",cancel,{passive:true});window.addEventListener("touchstart",cancel,{passive:true});window.addEventListener("keydown",cancel);
  return()=>{cancel();window.removeEventListener("wheel",cancel);window.removeEventListener("touchstart",cancel);window.removeEventListener("keydown",cancel);};
 },[destination]);
 function showChoices(event){event.preventDefault();setChoosing(true);setDestination({id:"create-with-ai"});}
 function previous(){if(order||submitting)return;if(choosing){setDestination({id:"top"});return;}if(complete){setComplete(false);}else if(draft&&!editing){setReviewEditing(false);setEditing(true);}else{setChoosing(true);}setError("");setDestination({id:"create-with-ai"});}
 function choose(next){if(mode&&mode!==next){setDraft(null);setEditing(false);}setChoosing(false);setMode(next);setError("");setComplete(false);setDestination({id:"create-with-ai"});}
 function apply(plan){setDraft({...plan,backgroundId:backgroundFor(plan)});setEditing(false);setReviewEditing(false);setComplete(false);setError("");setDestination({id:"create-with-ai"});}
 function update(key,value){setDraft(d=>({...d,...(key==="message"&&d.script===d.message?{script:value}:{}),[key]:value}));setComplete(false);}
 function selectPhoto(file){setError("");if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){setError("Choose a JPG, PNG or WebP photo up to 10 MB.");return;}setPhoto(file);setConsent(false);setComplete(false);}
 function review(){
  setError("");
  const showError=message=>{setError(message);setComplete(false);setDestination({id:"studio-review-error"});};
  if(!draft?.script?.trim()||!draft?.message?.trim())return showError("Add the words you’d like to send.");
  if(mode==="photo"&&(!photo||!consent))return showError("Choose a portrait and confirm permission to use it.");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return showError("Enter your email address for this request.");
  if(phone.trim()&&(!/^[+\d() .-]+$/.test(phone.trim())||phone.replace(/\D/g,"").length<7||phone.replace(/\D/g,"").length>15))return showError("Enter a valid phone number, including the country code when needed.");
  if(externalOrder&&(!/^[a-zA-Z0-9][a-zA-Z0-9 #_-]{3,99}$/.test(orderReference.trim())||!customerName.trim()))return showError("Enter your order number and the name used on that order.");
  if(externalOrder&&draft.script.length>(mode==="photo"?160:500))return showError(mode==="photo"?"Keep the spoken photo message within 160 characters.":"Keep the spoken message within 500 characters.");
  setReviewEditing(false);setComplete(true);setDestination({id:"message-preview"});
 }
 async function createCard(){
  if(submitting||order)return;setError("");setSubmitting(true);
  try{
   const body={mode,tone:draft.tone,backgroundId:backgroundFor(draft),...(draft.musicPreference?{musicPreference:draft.musicPreference}:{}),...(draft.visualPreference?{visualPreference:draft.visualPreference}:{}),musicEnabled:draft.musicEnabled,inputMode:"exact",customText:draft.script,finalMessage:draft.script,voiceMode:"manual",voiceStyle:draft.voiceStyle,photoConsent:consent,senderPhone:phone.trim(),senderName:sender.trim(),recipientName:recipient.trim(),card:{id:"pink-poppy",version:1,title:draft.title||"Just for you",message:draft.message}};
   if(externalOrder)body.situation=draft.originalStory||"";
   const fingerprint=JSON.stringify({body,email,...(externalOrder?{orderReference,customerName}:{})})+(photo?photo.name+photo.size+photo.lastModified:"");
   if(attempt.current?.fingerprint!==fingerprint){attempt.current={fingerprint,id:crypto.randomUUID(),...(externalOrder?{token:Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("")}:{})};sessionStorage.setItem(attemptKey,JSON.stringify(attempt.current));}
   const form=new FormData();form.append("email",email.trim());form.append("type",mode);form.append("messageData",JSON.stringify(body));form.append("requestId",attempt.current.id);form.append("senderReview","true");if(mode==="photo"&&photo)form.append("photo",photo);
   if(externalOrder){form.append("orderReference",orderReference.trim());form.append("customerName",customerName.trim());form.append("accessToken",attempt.current.token);}
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),70000);let response;try{response=await fetch(apiBase+(externalOrder?"/doordash-submissions":"/review-card"),{method:"POST",headers:!externalOrder&&reviewToken?{Authorization:"Bearer "+reviewToken}:{},body:form,signal:controller.signal});}finally{clearTimeout(timeout);}
   const data=await response.json();if(!response.ok)throw Error(data.error||"Could not start your card. Please retry the same request.");
   {if(!data.orderId||!data.accessToken)throw Error("Missing order reference. Please retry the same request.");const active={orderId:data.orderId,accessToken:data.accessToken};sessionStorage.setItem(activeKey,JSON.stringify(active));sessionStorage.setItem("dmc:order:"+data.orderId,data.accessToken);setOrder(active);}

  }catch(e){setError(e.name==="AbortError"?"The request timed out. Retry this same submission; do not submit a new order.":e.message);}finally{setSubmitting(false);}
 }
 return <div className="simple-app" style={{"--poppy-art":"url(/occasions-watercolor/single-bloom.webp)","--violet-art":"url(/occasions-watercolor/violet-stems.webp)"}}>
  <div className="simple-preview-note">{externalOrder?"CARD STUDIO · Create something personal":reviewToken?"PRIVATE REVIEW · Limited test generation to the approved email · No payment":"CARD STUDIO · Create something personal"}</div>
  <header className="simple-header"><BrandLogo/><span>Something personal.</span><a href="#create-with-ai" onClick={showChoices}>Create a message <span aria-hidden="true">↗</span></a></header>
  <main id="top" className="simple-main" tabIndex={-1}><PhoneHero onCreate={showChoices}/>
   <section id="create-with-ai" className="simple-create" data-card-mode={mode||"quick"} aria-labelledby={choosing&&!order?"simple-create-title":undefined} aria-label={!choosing||order?"Create your card":undefined} tabIndex={-1}>
    <div className="simple-step-back"><button type="button" className="text-button" onClick={previous} disabled={!!order||submitting} aria-label="Back" title="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></button></div>
    <nav className="simple-steps" aria-label="Card creation progress"><ol>{["Choose your card","Tell your story","Review your message","Preview & send"].map((label,index)=><li key={label} aria-current={index===(order?3:choosing?0:(!draft||editing)?1:2)?"step":undefined}><span>{index+1}</span>{label}</li>)}</ol></nav>
    {choosing&&!order&&<div className="simple-section-heading"><p>STEP 1 / CHOOSE YOUR CARD</p><h2 id="simple-create-title">One story. Two ways to tell it.</h2><span>You bring the feeling. We help bring it to life.</span>{mode&&<button type="button" className="simple-start-over" onClick={()=>{setMode("");setChoosing(true);setConsultations({});setDraft(null);setPhoto(null);setConsent(false);setEditing(false);setComplete(false);setError("");setSender("");setRecipient("");setEmail("");setPhone("");if(!order||job?.status==="completed"||job?.needsHelp||job?.intakeStatus==="rejected"){setOrder(null);setJob(null);attempt.current=null;sessionStorage.removeItem(activeKey);sessionStorage.removeItem(attemptKey);}}}>Start a new message</button>}</div>}
    {choosing&&!order&&<div className="simple-paths" role="group" aria-label="Choose how to create">
     <button type="button" className={mode==="quick"?"selected":""} aria-pressed={mode==="quick"} onClick={()=>choose("quick")}><span className="simple-path-number">01 / CLASSIC</span><svg viewBox="0 0 64 48" fill="none" aria-hidden="true"><rect x="3" y="3" width="58" height="42" rx="5"/><path d="M16 16h32M16 24h22M16 32h28"/></svg><h3>Start with your words.</h3><p>Tell your story. We pair your message with a voice, subtitles, music, and a moving backdrop.</p><span className="simple-path-action">Create a message video <b aria-hidden="true">↗</b></span></button>
     <button type="button" className={mode==="photo"?"selected":""} aria-pressed={mode==="photo"} onClick={()=>choose("photo")}><span className="simple-path-number">02 / TALKING PHOTO</span><svg viewBox="0 0 64 48" fill="none" aria-hidden="true"><rect x="12" y="3" width="36" height="42" rx="5"/><circle cx="30" cy="18" r="7"/><path d="M19 36c0-12 22-12 22 0M53 18c5 3 5 9 0 12M57 12c9 6 9 18 0 24"/></svg><h3>Let your photo speak.</h3><p>Add a portrait and your words. The person in your photo speaks, with subtitles and music.</p><span className="simple-path-action">Create a talking photo <b aria-hidden="true">↗</b></span></button>
    </div>}
    {mode&&!choosing&&!order&&<div className="simple-making" id="create-card" tabIndex={-1} role="region" aria-label={mode==="photo"?"Create your talking photo":"Create your message video"}>
     <div className="simple-mode-line"><span>{mode==="photo"?"TALKING PHOTO":"CLASSIC MESSAGE"}</span><p>{(!draft||editing)?"Step 2 / Tell your story":"Step 3 / Review your message"}</p></div>
     {mode==="photo"&&(!draft||editing||!photo||!consent)&&<div className="simple-photo-upload">
      {photoUrl&&<img src={photoUrl} alt="Your selected portrait"/>}
      <div><label htmlFor="simple-photo" className="simple-upload-label">{photo?"Change your portrait":"Add your portrait"}</label><input id="simple-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>selectPhoto(e.target.files?.[0])}/><p>One person, facing the camera. JPG, PNG or WebP · Up to 10 MB.</p><label className="simple-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I have permission to use this photo and create an AI video of the person shown.</label></div>
     </div>}
     {(!draft||editing)&&<CardConcierge apiBase={apiBase} mode={mode} onApply={apply} simple initialPlan={editing?draft:null} initialState={consultations[mode]} onStateChange={state=>setConsultations(previous=>({...previous,[mode]:state}))}/>}
     {draft&&editing&&<button type="button" className="primary-button simple-resume-review" onClick={()=>{setEditing(false);setReviewEditing(false);setComplete(false);setDestination({id:"create-with-ai"});}}>Continue to message review ↗</button>}
     {draft&&!editing&&<section className="simple-review" aria-labelledby="simple-review-title">
      <div className="simple-review-top"><div><span className="simple-kicker">YOUR PERSONAL MESSAGE</span><h2 id="simple-review-title">A little more you.</h2><p>Read your message and preview the music and background.</p></div><button type="button" className="simple-edit-toggle" aria-expanded={reviewEditing} aria-controls="message-review-content" onClick={()=>setReviewEditing(value=>!value)}>{reviewEditing?"Done":"Edit"}</button></div>
      <div className="simple-review-grid" id="message-review-content"><div>{reviewEditing?<>
       <label className="field">Message inside your card<textarea rows={4} maxLength={1500} value={draft.message} onChange={e=>update("message",e.target.value)}/></label>
       <VoiceInput apiBase={apiBase} value={draft.message} onChange={v=>update("message",v)} label="Speak your card message"/>
       <details className="simple-script"><summary>Edit the words spoken in your video</summary><label className="field">Your message<textarea rows={4} maxLength={1500} value={draft.script} onChange={e=>update("script",e.target.value)}/></label><VoiceInput apiBase={apiBase} value={draft.script} onChange={v=>update("script",v)} label="Speak your video script"/></details>
       <p className="simple-help">The written message and spoken script can be different. Once you edit the script separately, it stays independent.</p></>:<div className="simple-message-reading"><span className="simple-kicker">Message inside your card</span><p className="simple-written-message" role="region" aria-label="Message inside your card">{draft.message}</p>{draft.script!==draft.message&&<details className="simple-script"><summary>Words spoken in your video</summary><p className="simple-written-message">{draft.script}</p></details>}</div>}
      </div><aside className="simple-atmosphere"><span className="simple-kicker">THE FEELING</span><h3>{collection[draft.tone]?.name||"Olive & Ivory"}</h3><p>{draft.musicReason}</p><MediaChoices readOnly={!reviewEditing} plan={draft} onChange={p=>{setDraft(p);setComplete(false);}}/><p>Finished card: spoken message, music and timed subtitles.</p><p>{draft.visualReason}</p></aside></div>
      {externalOrder&&<div className="simple-delivery"><div><label className="field">Order number<input maxLength={100} aria-describedby="order-number-hint" value={orderReference} onChange={e=>setOrderReference(e.target.value)} placeholder="Order number"/></label><p id="order-number-hint">Enter the number from your order confirmation or receipt.</p></div><label className="field">Name on your order<input maxLength={100} value={customerName} onChange={e=>setCustomerName(e.target.value)}/></label><p>The store will check your order before starting production. No payment is taken here.</p></div>}
      <div className="simple-delivery"><label className="field">From<input maxLength={100} value={sender} onChange={e=>setSender(e.target.value)} placeholder="Your name"/></label><label className="field">To<input maxLength={100} value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="Their name"/></label><div><label className="field">Your email<input type="email" autoComplete="email" aria-describedby="delivery-email-hint" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><p id="delivery-email-hint">Your contact email for this request. Choose the delivery email after reviewing your finished card.</p></div><div><label className="field">Phone number (optional)<input type="tel" autoComplete="tel" maxLength={40} aria-describedby="contact-phone-hint" value={phone} onChange={e=>{setPhone(e.target.value);setComplete(false);}} placeholder="+1 555 123 4567"/></label><p id="contact-phone-hint">For order-related contact only. Card links are sent by email; SMS delivery is not available.</p></div></div>
      <div className="simple-review-bottom"><p>A private link, ready to share.<br/><small>Review your words and request details. You will see the finished card before sending it.</small></p><button type="button" className="primary-button" onClick={review}>Review my message <span aria-hidden="true">↗</span></button></div>
      {complete&&<div className="simple-confirmation" id="message-preview" tabIndex={-1} role="status" aria-label="Message preview"><strong>Your message preview is ready.</strong><p>{recipient?"For "+recipient:"For someone special"}{sender?" · From "+sender:""}</p><blockquote>{draft.message}</blockquote><p>{mode==="photo"?"Talking photo":"Classic message"} · {draft.musicEnabled?"With music":"Voice only"} · Subtitles</p><p>Music: {draft.musicEnabled?collection[draft.tone]?.name:"No background music"} · Background: {backgrounds[backgroundFor(draft)].name}</p>{phone.trim()&&<p>Contact phone: {phone.trim()} · Email delivery only</p>}<p>Contact email: {email}. {order?"Your creation request has been saved.":externalOrder?"Request your finished card preview. Production starts after order confirmation, and email delivery waits for your approval.":"Your video will be created after the next step."}</p><button type="button" className="primary-button" disabled={submitting||!!order} onClick={createCard}>{submitting?(externalOrder?"Saving your request…":"Starting your card…"):order?(externalOrder?"Request submitted":"Your card is being prepared"):externalOrder?"Request my card preview":"Create my card preview"}</button></div>}
     </section>}
     {error&&<p className="simple-error" id="studio-review-error" tabIndex={-1} role="alert">{error}</p>}
    </div>}
    {order&&<section className="simple-confirmation simple-review" aria-label="Card generation status"><h2>{externalOrder&&!job?"Checking your request.":job?.intakeStatus==="pending"?"Your request is saved.":job?.intakeStatus==="rejected"?"Please contact the store.":job?.status==="completed"?"Your finished card is ready to review.":job?.needsHelp?"Your card needs our attention.":"Your card is being prepared."}</h2>{externalOrder&&<p><a href={"/card-studio#request="+encodeURIComponent(order.orderId)+"&access="+encodeURIComponent(order.accessToken)} target="_blank" rel="noreferrer">Your private request status link</a><br/><small>Keep this link private. Save it to check this request from another device.</small></p>}<p>Request reference: {order.orderId.slice(-8)}{job?.orderReference&&" · Order: "+job.orderReference}</p><p>{externalOrder&&!job?"Checking whether the store has reviewed your order. Production starts only after approval.":job?.intakeStatus==="pending"?"The store will check your order before starting your card. Nothing has been charged here.":job?.intakeStatus==="rejected"?(job.rejectionReason||"Please contact the store about your order."):job?.emailSent?"Your finished card has been emailed.":job?.status==="completed"?(job?.senderReview?.required?"Review the finished card below. No card email is sent until you confirm and send.":"Your video is ready. Email delivery is pending; do not generate it again."):"Preparing your voice, music, video and subtitles. You can return to this tab to check progress."}</p>{job?.senderReview?.ready?<SenderCardReview key={job.senderReview.revision+":"+job.senderReview.jobId} apiBase={apiBase} order={order} status={job} onRefresh={()=>setPollRetry(value=>value+1)}/>:<>{job?.videoUrl&&<video controls playsInline preload="metadata" src={new URL(job.videoUrl,apiBase.startsWith("http")?apiBase:"https://digital-message-card-server.onrender.com").href} aria-label="Your generated card video" style={{width:"100%",maxHeight:"65vh"}}/>}{job?.cardUrl&&<a className="primary-button" href={job.cardUrl} target="_blank" rel="noreferrer">Open your finished card ↗</a>}</>}{(error||["pending","rejected"].includes(job?.intakeStatus))&&<button type="button" className="text-button" onClick={()=>setPollRetry(v=>v+1)}>Check again</button>}</section>}
   </section>
  </main><footer className="simple-footer"><BrandLogo/><p>Your words. A little closer.</p></footer>
 </div>;
}
