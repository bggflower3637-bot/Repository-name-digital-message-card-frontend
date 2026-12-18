import {classicFlow,createClassicMover} from './assistant/classicFlow.mjs';
import {traceFlow} from './assistant/flowTrace.mjs';
import {requestDetailsError} from './assistant/requestDetails.mjs';
import React, {useEffect, useLayoutEffect, useRef, useState, useImperativeHandle} from "react";
import {voiceReviewCode} from "./voiceAccess";
import {readReviewAccess} from "./reviewAccess";
import CardPathChoices from "./CardPathChoices";
import HologramVoiceGuide from "./assistant/HologramVoiceGuide";
import OnlineAssistant from "./assistant/OnlineAssistant";
import SingingDesign from "./SingingDesign";
import "./SingingDesign.css";
import PhoneHero from "./PhoneHero";
import BrandLogo from "./BrandLogo";
import CardConcierge from "./CardConcierge";
import LiveConsultation from "./LiveConsultation";
import ProductionApproval from "./ProductionApproval";
import ProductionProgress from "./ProductionProgress";
import SenderCardReview from "./SenderCardReview";
import {loadDraftPhoto,saveDraftPhoto} from "./draftPhoto";
import MediaChoices, {backgroundFor, backgrounds} from "./MediaChoices";
import VoiceInput from "./VoiceInput";
import {musicFor} from "./MusicLibrary";
import {collection} from "./CollectionStudio";
import "./App.css";
import "./SimpleStudio.css";
import "./PastelTheme.css";
import "./WatercolorTheme.css";
import "./StudioPalette.css";

function readDraft(){try{
 const saved=JSON.parse(sessionStorage.getItem("dmc:simple-draft")||"null")||{};
 if(window.performance.getEntriesByType?.("navigation")?.[0]?.type!=="reload")return saved;
 // Preserve the id of a submission whose server response is still unknown.
 if(saved.singing?.attemptId&&!saved.singing.job)return saved;
 const cards=[...(saved.singing?.job?[saved.singing]:[]),...(Array.isArray(saved.singingCards)?saved.singingCards:[])].filter(card=>card?.job?.jobId);
 return {resetOnReload:true,singingCards:cards.filter((card,index)=>cards.findIndex(other=>other.job.jobId===card.job.jobId)===index)};
}catch{return {};}}

function reviewAccess(){voiceReviewCode();return readReviewAccess();}
export default function SimpleStudio({apiBase,assistantV1=false,assistantToolsRef=null}){
 const [reviewToken]=useState(reviewAccess);
 const [linkedRequest]=useState(()=>{const p=new URLSearchParams(window.location.hash.slice(1)),orderId=p.get("request"),accessToken=p.get("access");return /^dd_[a-f0-9-]{36}$/.test(orderId||"")&&/^[a-f0-9]{64}$/.test(accessToken||"")?{orderId,accessToken}:null;});
 const externalOrder=!!linkedRequest||!reviewToken||new URLSearchParams(window.location.search).get("source")==="doordash";
 const activeKey=externalOrder?"dmc:doordash-active":"dmc:active-card",attemptKey=externalOrder?"dmc:doordash-attempt":"dmc:generation-attempt";
 const [saved]=useState(readDraft);
 const [singingSelected,setSingingSelected]=useState(saved.singingSelected===true);
 const [singing,setSinging]=useState(saved.singing||{step:"choose"});
 const [singingCards,setSingingCards]=useState(Array.isArray(saved.singingCards)?saved.singingCards.filter(card=>card?.job?.jobId):[]);
 const [singingView,setSingingView]=useState(saved.singing?.job||['library','saved'].includes(saved.singingView)?'library':'create');
 const [viewingSinging,setViewingSinging]=useState(null);
 const savedSingingCards=[...(singing.job?[singing]:[]),...singingCards].filter(card=>card.job?.jobId).filter((card,index,all)=>all.findIndex(other=>other.job.jobId===card.job.jobId)===index);

 useEffect(()=>{let stopped=false;const candidates=[...(saved.singing?.job?[saved.singing]:[]),...(Array.isArray(saved.singingCards)?saved.singingCards:[])].filter(card=>card?.job?.jobId&&card.job.status!=='completed');
  Promise.all(candidates.map(async card=>{try{const r=await fetch(apiBase+'/singing-videos/'+encodeURIComponent(card.job.jobId),{headers:{Authorization:'Bearer '+card.job.accessToken},cache:'no-store',signal:AbortSignal.timeout(15000)});const result=await r.json();return r.ok?{...card,job:{...card.job,status:result.status,videoUrl:result.videoUrl}}:card;}catch{return card;}})).then(cards=>{if(!stopped&&cards.length)setSingingCards(previous=>{const merged=[...cards,...previous];return merged.filter((card,index)=>merged.findIndex(other=>other.job.jobId===card.job.jobId)===index);});});return()=>{stopped=true;};
 },[apiBase]);
 const [assistantIntent,setAssistantIntent]=useState(false);
 const [creationStyle,setCreationStyle]=useState(saved.creationStyle==="manual"?"manual":"ai");
 const guide=useRef(null),voiceStory=useRef(""),voiceCalledInPlace=useRef(false);
 const [voiceHandoffVersion,setVoiceHandoffVersion]=useState(0);
 const [incomingVoiceDraft,setIncomingVoiceDraft]=useState(null);
 const [voiceNotice,setVoiceNotice]=useState("");
 const [voicePaused,setVoicePaused]=useState(false);
 const [voiceEntry,setVoiceEntry]=useState(false),[voiceActive,setVoiceActive]=useState(false),[entryPlan,setEntryPlan]=useState(null);
 const [consultations,setConsultations]=useState(saved.consultations||{});
 const [mode,setMode]=useState(["quick","photo"].includes(saved.mode)?saved.mode:"");
 const [choosing,setChoosing]=useState(saved.choosing??!["quick","photo"].includes(saved.mode));
 const [draft,setDraft]=useState(saved.draft||null);
 const [editing,setEditing]=useState(saved.editing===true);
 const [reviewEditing,setReviewEditing]=useState(saved.reviewEditing===true);
 const [photoSubject,setPhotoSubject]=useState(saved.photoSubject==="pet"?"pet":"person");
 const [photo,setPhoto]=useState(null),[photoUrl,setPhotoUrl]=useState("");
 const [consent,setConsent]=useState(false),[error,setError]=useState("");
 const [sender,setSender]=useState(saved.sender||""),[recipient,setRecipient]=useState(saved.recipient||""),[email,setEmail]=useState(saved.email||"");
 const [orderReference,setOrderReference]=useState(saved.orderReference||""),[customerName,setCustomerName]=useState(saved.customerName||"");
 const [phone,setPhone]=useState(saved.phone||"");
 const [approvedProduction,setApprovedProduction]=useState("");
 const productionSnapshot=JSON.stringify({mode,photoSubject,draft,photo:photo?[photo.name,photo.size,photo.lastModified]:null,consent,sender,recipient,email,phone,orderReference,customerName});
 const productionApproved=approvedProduction===productionSnapshot;
 useEffect(()=>setApprovedProduction(""),[productionSnapshot]);
 const [complete,setComplete]=useState(saved.complete===true);
 const [submitting,setSubmitting]=useState(false),[order,setOrder]=useState(()=>{try{if(linkedRequest){sessionStorage.setItem(activeKey,JSON.stringify(linkedRequest));return linkedRequest;}if(saved.resetOnReload){const active=sessionStorage.getItem(activeKey);if(active){sessionStorage.setItem(activeKey+":previous",active);sessionStorage.removeItem(activeKey);sessionStorage.removeItem(attemptKey);}return null;}return JSON.parse(sessionStorage.getItem(activeKey)||"null");}catch{return null;}}),[job,setJob]=useState(null),[pollRetry,setPollRetry]=useState(0);
 const attempt=useRef((()=>{try{return JSON.parse(sessionStorage.getItem(attemptKey)||"null");}catch{return null;}})());
 const [requestView,setRequestView]=useState("status");
 const photoVersion=useRef(0),messageEditor=useRef(null);
 const [photoRestoring,setPhotoRestoring]=useState(saved.hasPhoto===true),[photoNotice,setPhotoNotice]=useState("");
 useEffect(()=>{if(saved.resetOnReload){saveDraftPhoto(null,false).catch(()=>{});setPhotoRestoring(false);return;}let stopped=false;const version=photoVersion.current;loadDraftPhoto().then(value=>{if(!stopped&&photoVersion.current===version&&value?.file){setPhoto(value.file);setConsent(value.consent===true);}}).catch(()=>{}).finally(()=>{if(!stopped)setPhotoRestoring(false);});return()=>{stopped=true;};},[]);
 function storePhoto(file,permission){photoVersion.current++;saveDraftPhoto(file,permission).then(()=>setPhotoNotice("")).catch(()=>setPhotoNotice("Your browser could not save this photo. If you refresh before submitting, select it again."));}
 const [lastRequest,setLastRequest]=useState(()=>{try{return JSON.parse(sessionStorage.getItem(activeKey+":previous")||"null");}catch{return null;}});
 const showingRequest=!!order&&requestView==="status";
 const showingChoices=choosing&&(!order||requestView==="choices");
 const [classicStep,setClassicStep]=useState("story");
 const stepsReview=(import.meta.env.PROD||new URLSearchParams(window.location.search).get("classic-steps")==="1")&&!singingSelected&&mode==="quick";
 const assistantSinging=singingView==='saved'?viewingSinging:singing;
 const detailsError=requestDetailsError({email,phone,externalOrder,orderReference,customerName});
 const classicStepReady=classicStep==='story'?!!(creationStyle==='manual'?consultations.quick?.story?.trim()&&consultations.quick.story.length<=500:incomingVoiceDraft?.plan?.stage==='draft'||consultations.quick?.plan?.stage==='draft'):classicStep==='message'||classicStep==='music'?!!draft?.message?.trim():classicStep==='details'?!detailsError:false;
 const classicProgress=classicFlow({choosing,editing,draft:!!draft,complete,detailsReady:!detailsError,submitted:showingRequest});
 const classicProgressRef=useRef(classicProgress);classicProgressRef.current=classicProgress;
 const classicMover=useRef(null);if(!classicMover.current)classicMover.current=createClassicMover({getFlow:()=>classicProgressRef.current,find:selector=>document.querySelector(selector),move:node=>{if(!node.id)node.id="classic-navigation";node.tabIndex=-1;setDestination({id:node.id,enterFromBelow:true});}});
 const assistantSnapshot={classicStep:stepsReview?classicStep:"",classicReady:stepsReview&&classicStepReady,photoSubject,performerSource:singingSelected?assistantSinging?.source||'unselected':'unselected',nextTarget:stepsReview?(classicStepReady?'advance_classic':''):!singingSelected&&mode==='quick'?classicProgress.nextTarget:'',nextControl:stepsReview?(classicStepReady?'classic_next':''):!singingSelected&&mode==='quick'?classicProgress.nextControl:'',stage:!singingSelected&&mode==='quick'?classicProgress.stage:showingRequest?'order_status':choosing?'choose':singingSelected?(singingView==='library'?'singing_library':assistantSinging?.job?(assistantSinging.job.status==='completed'?'finished':'generating'):{choose:'singing_source',character:'singing_singer',photo:'singing_photo',song:'singing_lyrics'}[assistantSinging?.step||'choose']):complete?'production_review':draft&&!editing?'message_review':'story',product:choosing?'unselected':singingSelected?'singing':mode==='photo'?'photo':mode==='quick'?'classic':'unselected',photo:!!photo,consent,storyReady:!!(consultations[mode]?.story?.trim()||voiceStory.current),messageReady:!!(singingSelected?assistantSinging?.lyrics?.trim():draft?.message?.trim()),musicSelected:singingSelected?!!assistantSinging?.songId:!!draft?.tone,singerSelected:!!assistantSinging?.gender,lyricsPermission:!!assistantSinging?.lyricsConsent,contactReady:!detailsError,orderNumberReady:!!orderReference.trim(),error:error?'input':''};

 const toolText=draft&&!editing?draft.message:consultations[mode]?.story||'';
 const toolRevision=useRef({signature:'',value:0});const signature=JSON.stringify([assistantSnapshot.stage,assistantSnapshot.classicStep,assistantSnapshot.product,toolText,detailsError,!!order]);if(signature!==toolRevision.current.signature)toolRevision.current={signature,value:toolRevision.current.value+1};
 const toolRead=()=>({product:assistantSnapshot.product,stage:assistantSnapshot.stage,revision:toolRevision.current.value,editable:assistantSnapshot.product==='classic'&&!order&&!submitting&&!complete,targets:Object.keys(classicProgress.targets)});
 const pendingToolWrites=useRef([]);
 useEffect(()=>{for(const item of pendingToolWrites.current){if(item.text===toolText){clearTimeout(item.timer);item.resolve(true);}else continue;}pendingToolWrites.current=pendingToolWrites.current.filter(item=>item.text!==toolText);},[toolText]);
 useEffect(()=>()=>{for(const item of pendingToolWrites.current){clearTimeout(item.timer);item.resolve(false);}pendingToolWrites.current=[];},[]);
 useImperativeHandle(assistantToolsRef,()=>({readState:toolRead,navigate:navigateWithAI,writeMessage(text,revision){const state=toolRead();if(!state.editable||revision!==state.revision||typeof text!=='string'||!text.trim()||text.length>500)return Promise.resolve(false);if(toolText===text)return Promise.resolve(true);return new Promise(resolve=>{const item={text,resolve};item.timer=setTimeout(()=>{pendingToolWrites.current=pendingToolWrites.current.filter(x=>x!==item);resolve(false);},1200);pendingToolWrites.current.push(item);if(draft&&!editing){setDraft(previous=>({...previous,message:text,script:text}));setComplete(false);}else if(!messageEditor.current?.setMessage(text)){clearTimeout(item.timer);pendingToolWrites.current=pendingToolWrites.current.filter(x=>x!==item);resolve(false);}});}}));
 function enableOnlineGuide(voice=false){voiceCalledInPlace.current=false;setCreationStyle('ai');setAssistantIntent(true);if(voice){setVoiceEntry(true);setDestination({id:'create-with-ai',enterFromBelow:true});guide.current?.start({modeSelected:singingSelected||!!mode&&!choosing});}else{guide.current?.stop();setVoiceEntry(false);}}
 function summonVoice(){voiceCalledInPlace.current=true;setVoiceNotice("");const rect=document.querySelector(".studio-ai-launcher button")?.getBoundingClientRect();guide.current?.start({modeSelected:singingSelected||!!mode&&!choosing,launchOrigin:rect?{x:rect.left+rect.width/2,y:rect.top+rect.height/2}:null});}
 const stepRef=useRef(classicStep);stepRef.current=classicStep;
 const advanceRef=useRef(null);
 const arrivalRef=useRef(Promise.resolve(true));
 function advanceClassic(){
  if(!stepsReview||submitting||order||advanceRef.current||!classicStepReady)return Promise.resolve(false);
  const from=stepRef.current,next={story:'message',message:'music',music:'details',details:'confirm'}[from];if(!next)return Promise.resolve(false);
  const pending={from,next};advanceRef.current=pending;
  const result=new Promise(resolve=>{pending.resolve=resolve;pending.timer=setTimeout(()=>{if(advanceRef.current===pending)advanceRef.current=null;resolve(false);},2500);});
  if(from==='story'){if(!messageEditor.current?.review()){clearTimeout(pending.timer);advanceRef.current=null;pending.resolve(false);}}
  else if(from==='details'){if(!review()){clearTimeout(pending.timer);advanceRef.current=null;pending.resolve(false);}}
  else{setReviewEditing(false);setClassicStep(next);setDestination({id:'create-card',enterFromBelow:true});}
  return result;
 }
 useEffect(()=>{const p=advanceRef.current;if(!p||classicStep!==p.next)return;const timer=setTimeout(async()=>{if(!await arrivalRef.current||advanceRef.current!==p)return;const node=document.querySelector('[data-classic-stage="'+p.next+'"]'),box=node?.getBoundingClientRect();const ok=!!node&&!!box?.width&&box.bottom>0&&box.top<window.innerHeight;clearTimeout(p.timer);advanceRef.current=null;p.resolve(ok);},950);return()=>clearTimeout(timer);},[classicStep]);
 useEffect(()=>()=>{const p=advanceRef.current;if(p){clearTimeout(p.timer);p.resolve(false);}},[]);
 function navigateWithAI(target){
  traceFlow("navigation_requested",{target,stage:assistantSnapshot.stage});
  if(target==='advance_classic')return advanceClassic();
  const choices={choose_classic:'quick',choose_photo:'photo',choose_singing:'singing'};
  if(choices[target]){if(!choosing||order||submitting||draft&&mode!==choices[target])return false;if(target==='choose_singing')chooseSinging();else choose(choices[target]);return new Promise(resolve=>setTimeout(async()=>{if(!await arrivalRef.current)return resolve(false);const node=document.getElementById('create-card'),rect=node?.getBoundingClientRect();resolve(!!node&&!!rect?.width&&rect.bottom>0&&rect.top<window.innerHeight&&(target!=='choose_classic'||classicProgressRef.current.stage==='story'));},950));}
  if(!singingSelected&&mode==='quick'&&!choosing){
   if(stepsReview&&['message','music','review'].includes(target)){
    const next={message:'message',music:'music',review:'details'}[target],from=stepRef.current;
    if(submitting||order||advanceRef.current)return Promise.resolve(false);
    if(from==='story')return target==='message'?advanceClassic():Promise.resolve(false);
    if(!['message','music','details','confirm'].includes(from))return Promise.resolve(false);
    if(next===from){const node=document.querySelector('[data-classic-stage="'+next+'"]');return Promise.resolve(!!node&&!!node.getBoundingClientRect().width);}
    const pending={from,next};advanceRef.current=pending;
    const result=new Promise(resolve=>{pending.resolve=resolve;pending.timer=setTimeout(()=>{if(advanceRef.current===pending)advanceRef.current=null;resolve(false);},2500);});
    setReviewEditing(false);setClassicStep(next);setDestination({id:'create-card',enterFromBelow:true});return result;
   }
   return awaitClassicMove(target);
  }
  if(target==='up'||target==='down'){window.scrollBy({top:(target==='up'?-1:1)*window.innerHeight*.7,behavior:'smooth'});return true;}
  const selectors={photo:'.simple-photo-upload, .singing-photo-step',message:'.card-concierge, #message-review-content, #singing-lyrics',music:'.simple-atmosphere, .singing-song-options',review:complete?'#message-preview':!detailsError?'#production-review-action':'#card-request-details',choices:'.simple-paths, .singing-sources'};
  if(!selectors[target])return false;const node=document.querySelector(selectors[target]);if(!node||node.closest('[hidden]')){traceFlow('navigation_failed',{target,reason:'target_missing'});return false;}const box=node.getBoundingClientRect();if(!box.width||!box.height){traceFlow('navigation_failed',{target,reason:'target_hidden'});return false;}if(!node.id)node.id='ai-navigation-'+target;if(!node.hasAttribute('tabindex'))node.tabIndex=-1;setDestination({id:node.id,enterFromBelow:true});return new Promise(resolve=>setTimeout(async()=>{if(!await arrivalRef.current)return resolve(false);const arrived=node.isConnected&&node.getBoundingClientRect().bottom>0&&node.getBoundingClientRect().top<window.innerHeight;traceFlow('navigation_result',{target,result:arrived?'arrived':'not_visible'});resolve(arrived);},950));
 }
 function awaitClassicMove(target){return classicMover.current(target).then(moved=>{traceFlow('navigation_result',{target,result:moved?'arrived':'rejected'});return moved;});}
 const voiceCommit=useRef(null);
 useEffect(()=>{const p=voiceCommit.current;if(!p)return;const actual=singingSelected?singing.lyrics:toolText;if(actual===p.text){clearTimeout(p.timer);voiceCommit.current=null;p.resolve({applied:true,target:p.target});}},[toolText,singing.lyrics,singingSelected]);
 useEffect(()=>()=>{const p=voiceCommit.current;if(p){clearTimeout(p.timer);p.resolve({applied:false});}},[]);
 function receiveVoicePlan(result){
  const plan=result.plan;
  function committed(target){if(!stepsReview)return {applied:true,target};if((target==='lyrics'?singing.lyrics:toolText)===plan.message)return Promise.resolve({applied:true,target});if(voiceCommit.current){clearTimeout(voiceCommit.current.timer);voiceCommit.current.resolve({applied:false});}return new Promise(resolve=>{const p={text:plan.message,target,resolve};p.timer=setTimeout(()=>{if(voiceCommit.current===p)voiceCommit.current=null;resolve({applied:false});},1600);voiceCommit.current=p;});}
  if(plan?.stage!=='draft'){setEntryPlan(result);return {applied:false};}
  if(order||choosing||result.mode!==mode&&!singingSelected)return {applied:false};
  if(singingSelected){if(result.product!=='singing'||singing.job||singing.attemptId||singingView!=='create'||!plan.message||plan.message.length>180||plan.message.split('\n').length>6)return {applied:false};setSinging(previous=>({...previous,lyrics:plan.message,lyricsConsent:false}));return committed('lyrics');}
  if(result.product==='singing'||!plan.message||plan.message.length>(mode==='photo'?(photoSubject==="pet"?80:160):500))return {applied:false};
  if(voiceCalledInPlace.current){
   if(draft&&!editing){setDraft(previous=>({...previous,...plan,backgroundId:backgroundFor(plan)}));setComplete(false);}
   else setIncomingVoiceDraft({mode,plan});
   return committed('message');
  }
  setIncomingVoiceDraft({mode,plan});setEntryPlan(result);return committed('message');
 }
 function independentMode(){guide.current?.stop();setVoicePaused(false);setVoiceEntry(false);setCreationStyle('manual');setAssistantIntent(false);setDestination({id:mode&&!choosing||singingSelected?'create-card':'create-with-ai',enterFromBelow:true});}
 function assistantSuggestion(target,text){if(target==='lyrics'&&singingSelected&&!singing.job&&!singing.attemptId)setSinging(previous=>({...previous,lyrics:text.slice(0,180),lyricsConsent:false}));else if(target==='message'&&draft&&!order)setDraft(previous=>({...previous,message:text,script:text}));}

 useEffect(()=>{if(!order)return;let stopped=false,timer,controller;async function poll(){controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);try{const r=await fetch(apiBase+"/orders/"+encodeURIComponent(order.orderId),{headers:{Authorization:"Bearer "+order.accessToken},cache:"no-store",signal:controller.signal});const data=await r.json();if(!r.ok)throw Error(data.error||"Could not check your card. Do not submit another order.");if(stopped)return;setJob(data);setError("");if(data.intakeStatus!=="rejected"&&!["error","interrupted"].includes(data.status)&&!(data.status==="completed"&&data.emailSent))timer=setTimeout(poll,5000);}catch(e){if(!stopped)setError("We could not check delivery. Your order is saved; do not create another one. Use Check again below.");}finally{clearTimeout(timeout);}}poll();return()=>{stopped=true;clearTimeout(timer);controller?.abort();};},[apiBase,order,pollRetry]);
 useEffect(()=>{if(!photo){setPhotoUrl("");return;}const url=URL.createObjectURL(photo);setPhotoUrl(url);return()=>URL.revokeObjectURL(url);},[photo]);
 useEffect(()=>{try{sessionStorage.setItem("dmc:simple-draft",JSON.stringify({singingSelected,singing,singingCards,singingView,creationStyle,mode,photoSubject,draft,sender,recipient,email,phone,orderReference,customerName,consultations,choosing,editing,reviewEditing,complete,hasPhoto:!!photo||photoRestoring}));}catch{}},[singingSelected,singing,singingCards,singingView,creationStyle,mode,photoSubject,draft,sender,recipient,email,phone,orderReference,customerName,consultations,choosing,editing,reviewEditing,complete,photo,photoRestoring]);
 const [destination,setDestination]=useState(null);
 useLayoutEffect(()=>{if(saved.resetOnReload&&!linkedRequest){window.history.scrollRestoration='manual';window.history.replaceState(null,'',window.location.pathname+window.location.search+'#top');window.scrollTo({top:0,behavior:'instant'});}},[]);
 useLayoutEffect(()=>{
  if(!destination)return;arrivalRef.current=Promise.resolve(true);const target=document.getElementById(destination.id);if(!target)return;
  target.focus({preventScroll:true});
  if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){target.scrollIntoView({behavior:"instant",block:"start"});return;}
  const start=window.scrollY,offset=(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0)+(parseFloat(getComputedStyle(target).scrollMarginTop)||0);
  const desired=Math.max(0,Math.min(start+target.getBoundingClientRect().top-offset,document.documentElement.scrollHeight-window.innerHeight));
  // Align before paint, then slide only the incoming panel. Animating both
  // the page scroll and panel caused different directions after layout shrank.
  if(destination.id!=="top"&&typeof target.animate==="function"){
   window.scrollTo({top:desired,behavior:"instant"});
   const travel=Math.round(Math.max(180,Math.min(280,window.innerHeight*.32)));
   const arrival=target.animate([{transform:`translate3d(0, ${travel}px, 0)`,opacity:.72},{transform:"translate3d(0, 0, 0)",opacity:1}],{duration:1100,easing:"cubic-bezier(0.22, 0.08, 0.22, 1)"});
   arrivalRef.current=arrival.finished.then(()=>true,()=>false);
   return()=>arrival.cancel();
  }
  const end=destination.forwardOnly?Math.max(start,desired):desired;
  const duration=760,started=performance.now();let frame;
  const cancel=()=>cancelAnimationFrame(frame);
  const step=now=>{const progress=Math.min(1,(now-started)/duration),eased=1-Math.pow(1-progress,3);window.scrollTo({top:start+(end-start)*eased,behavior:"instant"});if(progress<1)frame=requestAnimationFrame(step);};
  frame=requestAnimationFrame(step);
  window.addEventListener("wheel",cancel,{passive:true});window.addEventListener("touchstart",cancel,{passive:true});window.addEventListener("keydown",cancel);
  return()=>{cancel();window.removeEventListener("wheel",cancel);window.removeEventListener("touchstart",cancel);window.removeEventListener("keydown",cancel);};
 },[destination]);
 function beginGuided(event){event.preventDefault();if(assistantV1){setAssistantIntent(true);setCreationStyle("ai");setDestination({id:"online-assistant-panel",enterFromBelow:true});return;}setSingingSelected(false);setCreationStyle("ai");setEntryPlan(null);voiceStory.current="";setVoiceEntry(true);setChoosing(!mode||!!order);if(order)setRequestView("choices");setDestination({id:"create-with-ai"});guide.current?.start({modeSelected:!!mode&&!order});}
 useEffect(()=>{if(!stepsReview&&entryPlan?.plan?.stage==="draft"&&!voiceActive&&!singingSelected){setMode(entryPlan.mode);setChoosing(false);setVoiceEntry(false);setConsultations(previous=>({...previous,[entryPlan.mode]:{story:entryPlan.transcript||voiceStory.current,history:entryPlan.history,plan:entryPlan.plan,method:"type"}}));apply(entryPlan.plan);setEntryPlan(null);}},[entryPlan,voiceActive,singingSelected]);
 function voiceHandoff(){setVoiceHandoffVersion(v=>v+1);setVoiceEntry(false);if(!voiceCalledInPlace.current)setDestination({id:"create-with-ai"});}
 function voiceActivity(active){setVoiceActive(active);setVoicePaused(!active);if(!active&&voiceStory.current&&!voiceCalledInPlace.current)setConsultations(previous=>({...previous,...Object.fromEntries(["quick","photo"].map(key=>[key,{...previous[key],story:voiceStory.current}]))}));}
 function beginMyself(event){if(assistantV1){event.preventDefault();independentMode();return;}guide.current?.stop();setVoiceEntry(false);setConsultations(previous=>Object.fromEntries(Object.entries(previous).map(([key,value])=>[key,{...value,aiHelp:false}])));setVoiceHandoffVersion(v=>v+1);setCreationStyle("manual");showChoices(event);}
 function showChoices(event){event.preventDefault();setSingingSelected(false);setChoosing(true);if(order)setRequestView("choices");setDestination({id:"create-with-ai"});}
 function previous(){if(advanceRef.current){clearTimeout(advanceRef.current.timer);advanceRef.current.resolve(false);advanceRef.current=null;}if(stepsReview&&!choosing&&classicStep!=='story'){const prior={confirm:'details',details:'music',music:'message',message:'story'}[classicStep];setClassicStep(prior);setComplete(false);setReviewEditing(false);setEditing(prior==='story');setDestination({id:'create-card',enterFromBelow:true});return;}if(submitting||(singingSelected&&singing.attemptId&&!singing.job))return;if(singingSelected){if(singingView==="saved"){setSingingView("library");setViewingSinging(null);setDestination({id:"create-card",enterFromBelow:true});return;}if(singingView==="library"){setSingingSelected(false);setChoosing(true);setDestination({id:"create-with-ai"});return;}if(singing.job){setSingingView("library");setDestination({id:"create-card",enterFromBelow:true});return;}if(singing.step&&singing.step!=="choose"){setSinging(p=>({...p,step:singing.step==="song"?(singing.source==="photo"?"photo":"character"):"choose"}));setError("");setDestination({id:"create-card"});return;}setSingingSelected(false);setChoosing(true);setDestination({id:"create-with-ai"});return;}if(order){if(requestView==="status")setRequestView("summary");else if(requestView==="summary"){setRequestView("choices");setChoosing(true);}else{setDestination({id:"top"});return;}}else if(choosing){setDestination({id:"top"});return;}else if(complete){setComplete(false);}else if(draft&&!editing){setReviewEditing(false);setEditing(true);}else{setChoosing(true);}setError("");setDestination({id:"create-with-ai"});}
 function resumeRequest(){setRequestView("status");setError("");setDestination({id:"create-with-ai"});}
 function choose(next){setClassicStep("story");if(order){sessionStorage.setItem(activeKey+":previous",JSON.stringify(order));setLastRequest(order);sessionStorage.removeItem(activeKey);sessionStorage.removeItem(attemptKey);attempt.current=null;setOrder(null);setJob(null);setDraft(null);setConsultations({});setPhoto(null);setConsent(false);storePhoto(null,false);setOrderReference("");setCustomerName("");setEditing(false);setReviewEditing(false);setRequestView("status");window.history.replaceState(null,"",window.location.pathname+window.location.search+"#create-with-ai");}else if(mode&&mode!==next){setDraft(null);setEditing(false);}setChoosing(false);setMode(next);setError("");setComplete(false);setDestination({id:"create-card",forwardOnly:true,enterFromBelow:true});}
 function chooseSinging(){if(!singingSelected&&photoSubject==="pet"){setPhoto(null);setConsent(false);storePhoto(null,false);}setPhotoSubject("person");setSingingView(savedSingingCards.length?"library":"create");setViewingSinging(null);setSinging(p=>({...p,step:p.job||p.attemptId?"song":p.step||"choose"}));setEntryPlan(null);setSingingSelected(true);setChoosing(false);setComplete(false);setError("");setDestination({id:"create-card",forwardOnly:true,enterFromBelow:true});}
 function newSingingCard(){
  setSingingCards(previous=>[...(singing.job?[singing]:[]),...previous].filter((card,index,all)=>all.findIndex(other=>other.job.jobId===card.job.jobId)===index));setViewingSinging(null);setSinging({step:"choose"});setSingingView("create");setPhoto(null);setConsent(false);storePhoto(null,false);setError("");setDestination({id:"create-card",enterFromBelow:true});
 }
 function viewSingingCard(card){setViewingSinging({...card,step:"song"});setSingingView("saved");setError("");setDestination({id:"create-card",enterFromBelow:true});}
 function cardChoices(){return <CardPathChoices mode={singingSelected?"singing":mode} onChoose={next=>next==="singing"?chooseSinging():choose(next)}/>;}
 function apply(plan){if(stepsReview)setClassicStep("message");setDraft({...plan,backgroundId:backgroundFor(plan)});setEditing(false);setReviewEditing(false);setComplete(false);setError("");setDestination({id:"create-card",forwardOnly:true});}
 function update(key,value){setDraft(d=>({...d,...(key==="message"&&d.script===d.message?{script:value}:{}),[key]:value}));setComplete(false);}
 function selectPhoto(file){setError("");if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){setError("Choose a JPG, PNG or WebP photo up to 10 MB.");return;}setPhoto(file);setConsent(false);storePhoto(file,false);setComplete(false);}
 function review(){
  setError("");
  const showError=message=>{setError(message);setComplete(false);setDestination({id:"studio-review-error"});};
  if(!draft?.script?.trim()||!draft?.message?.trim())return showError("Add the words you’d like to send.");
  if(mode==="photo"&&photoRestoring)return showError("Restoring your saved portrait. Please try again in a moment.");
  if(mode==="photo"&&(!photo||!consent))return showError("Choose a portrait and confirm permission to use it.");
  if(detailsError)return showError(detailsError);
  if(draft.script.length>(mode==="photo"?(photoSubject==="pet"?80:160):500))return showError(mode==="photo"?(photoSubject==="pet"?"Keep the pet message within 80 characters.":"Keep the spoken photo message within 160 characters."):"Keep the spoken message within 500 characters.");
  setReviewEditing(false);setComplete(true);if(stepsReview)setClassicStep("confirm");setDestination({id:"message-preview",forwardOnly:true});return true;
 }
 async function createCard(){
  if(submitting||order)return;
  if(!productionApproved){setError("Review the final details and approve production before continuing.");return;}
  if(mode==="photo"&&(photoRestoring||!photo||!consent)){setError(photoRestoring?"Restoring your saved portrait. Please try again in a moment.":"Choose a portrait and confirm permission to use it.");setComplete(false);setDestination({id:"studio-review-error"});return;}
  setError("");setSubmitting(true);
  try{
   const body={mode,tone:draft.tone,...(draft.musicId?{musicId:draft.musicId}:{}),backgroundId:backgroundFor(draft),...(draft.musicPreference?{musicPreference:draft.musicPreference}:{}),...(draft.visualPreference?{visualPreference:draft.visualPreference}:{}),musicEnabled:draft.musicEnabled,inputMode:"exact",customText:draft.script,finalMessage:draft.script,voiceMode:"manual",voiceStyle:draft.voiceStyle,photoSubject,photoConsent:consent,senderPhone:phone.trim(),senderName:sender.trim(),recipientName:recipient.trim(),card:{id:"pink-poppy",version:1,title:draft.title||"Just for you",message:draft.message}};
   if(externalOrder)body.situation=draft.originalStory||"";
   const fingerprint=JSON.stringify({body,email,...(externalOrder?{orderReference,customerName}:{})})+(photo?photo.name+photo.size+photo.lastModified:"");
   if(attempt.current?.fingerprint!==fingerprint){attempt.current={fingerprint,id:crypto.randomUUID(),...(externalOrder?{token:Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("")}:{})};sessionStorage.setItem(attemptKey,JSON.stringify(attempt.current));}
   const form=new FormData();form.append("email",email.trim());form.append("type",mode);form.append("messageData",JSON.stringify(body));form.append("requestId",attempt.current.id);form.append("senderReview","true");form.append("productionApproved",String(productionApproved));form.append("productionApprovalVersion","1");if(mode==="photo"&&photo)form.append("photo",photo);
   if(externalOrder){form.append("orderReference",orderReference.trim());form.append("customerName",customerName.trim());form.append("accessToken",attempt.current.token);}
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),70000);let response;try{response=await fetch(apiBase+(externalOrder?"/doordash-submissions":"/review-card"),{method:"POST",headers:!externalOrder&&reviewToken?{Authorization:"Bearer "+reviewToken}:{},body:form,signal:controller.signal});}finally{clearTimeout(timeout);}
   const data=await response.json();if(!response.ok)throw Error(data.error||"Could not start your card. Please retry the same request.");
   {if(!data.orderId||!data.accessToken)throw Error("Missing order reference. Please retry the same request.");const active={orderId:data.orderId,accessToken:data.accessToken};sessionStorage.setItem(activeKey,JSON.stringify(active));sessionStorage.setItem("dmc:order:"+data.orderId,data.accessToken);setRequestView("status");setOrder(active);}

  }catch(e){setError(e.name==="AbortError"?"The request timed out. Retry this same submission; do not submit a new order.":e.message);}finally{setSubmitting(false);}
 }
 return <div className="simple-app" style={{"--poppy-art":"url(/occasions-watercolor/single-bloom.webp)","--violet-art":"url(/occasions-watercolor/violet-stems.webp)","--golden-art":"url(/occasions-watercolor/golden-poppies.webp)"}}>
  <div className="simple-preview-note">{externalOrder?"CARD STUDIO · Create something personal":reviewToken?"PRIVATE REVIEW · Limited test generation to the approved email · No payment":"CARD STUDIO · Create something personal"}</div>
  <header className="simple-header"><BrandLogo/><span>Something personal.</span><button type="button" className="simple-language-invite" onClick={summonVoice} aria-pressed={voiceActive}>Speak your language <span aria-hidden="true">↗</span></button></header>
  <main id="top" className="simple-main" tabIndex={-1}><PhoneHero onCreate={beginGuided} onCreateMyself={beginMyself}/>
   <section id="create-with-ai" className="simple-create" data-card-mode={singingSelected?"singing":mode||"quick"} aria-labelledby={showingChoices&&!voiceEntry?"simple-create-title":undefined} aria-label={!showingChoices||voiceEntry?"Create your card":undefined} tabIndex={-1}>
    <div className="simple-step-back"><button type="button" className="text-button" onClick={previous} disabled={submitting||(singingSelected&&!!singing.attemptId&&!singing.job)} aria-label="Back" title="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></button></div>
    {assistantV1&&<OnlineAssistant intent={assistantIntent} mode={creationStyle==='ai'?'ai':'myself'} snapshot={assistantSnapshot} voiceActive={voiceActive} onEnable={enableOnlineGuide} onMyself={independentMode} onVoice={()=>enableOnlineGuide(true)} onStopVoice={()=>{guide.current?.stop();setVoiceEntry(false);}} onSuggestion={assistantSuggestion}/>}
    <div hidden={!voiceEntry} className="simple-confirmation" aria-label="Your AI card guide">{!assistantV1&&<><h2>Let’s make something personal.</h2><p>Your AI guide will welcome you and help with each step. Allow your microphone to talk, or continue without voice.</p></>}<LiveConsultation ref={guide} guided onNavigate={navigateWithAI} onNotice={setVoiceNotice} apiBase={apiBase} context={{semanticReview:new URLSearchParams(window.location.search).get('semantic-review')==='1',story:singingSelected?assistantSinging?.lyrics||"":draft?.message||consultations[mode]?.story||"",music:consultations[mode]?.music||"",visual:consultations[mode]?.visual||"",entryGuide:true,photoSubject,mode:mode||"quick",modeSelected:singingSelected||!!mode&&!choosing,...(assistantV1?{product:assistantSnapshot.product,assistantVersion:1}:{}),greetingLanguage:"en",screen:assistantV1?{...assistantSnapshot,schemaVersion:1}:{stage:showingRequest?"order_status":choosing?"choose":complete?"preview_send":draft&&!editing?"message_review":"story",photo:!!photo,consent}}} onActiveChange={voiceActivity} onHandoff={voiceHandoff} onTranscript={text=>{voiceStory.current=text;setEntryPlan(null);if(!stepsReview)setIncomingVoiceDraft(null);}} onPlan={receiveVoicePlan}/>{voiceEntry&&choosing&&cardChoices()}{voiceEntry&&<button type="button" className="text-button" onClick={()=>{guide.current?.stop();voiceHandoff();if(entryPlan?.plan?.stage!=="draft")setEntryPlan(null);setDestination({id:"create-with-ai"});}}>Continue without voice</button>}{entryPlan?.plan?.stage==="draft"&&voiceActive&&<button type="button" className="primary-button" onClick={()=>guide.current?.stop()}>Review my suggested message ↗</button>}</div>
    {!voiceActive&&voicePaused&&<aside className="simple-confirmation" aria-label="Continue your card">{voiceNotice&&<p role="status">{voiceNotice}</p>}<p>Your progress on this page is kept. Resume AI help or continue on your own.</p><button type="button" className="text-button" onClick={summonVoice}>Resume AI help</button><button type="button" className="text-button" onClick={independentMode}>Continue on my own</button></aside>}
    <nav className="simple-steps" aria-label="Card creation progress"><ol>{(stepsReview?["Choose your card","Tell your story","Review your message","Music & background","Request details","Confirm production"]:["Choose your card","Tell your story","Review your message",order?"Preview & send":"Confirm production"]).map((label,index)=><li key={label} aria-current={index===(stepsReview&&!choosing?["story","message","music","details","confirm"].indexOf(classicStep)+1:singingSelected?1:order?(requestView==="status"?3:requestView==="summary"?2:0):choosing?0:(!draft||editing)?1:2)?"step":undefined}><span>{index+1}</span>{label}</li>)}</ol></nav>
    {order&&!showingRequest&&<aside className="simple-confirmation" aria-label="Saved request navigation"><p>Your submitted request is saved. Going back does not change it or send another card.</p><button type="button" className="text-button" onClick={resumeRequest}>Return to preview & send ↗</button>{requestView==="choices"&&<p>Choose a card below to start a new message. You can return to your saved request.</p>}</aside>}
    {!order&&lastRequest&&<aside className="simple-confirmation" aria-label="Previous saved request"><button type="button" className="text-button" onClick={()=>{sessionStorage.setItem(activeKey,JSON.stringify(lastRequest));setOrder(lastRequest);setJob(null);resumeRequest();}}>Return to saved request ↗</button></aside>}
    {order&&requestView==="summary"&&<section className="simple-review" aria-label="Submitted request"><h2>Your submitted request</h2><p>Request reference: {order.orderId.slice(-8)}{job?.orderReference&&" · Order: "+job.orderReference}</p>{(job?.senderReview?.card||job?.card)&&<><h3>{(job.senderReview?.card||job.card).title}</h3><p className="simple-written-message">{(job.senderReview?.card||job.card).message}</p></>}<p>This request is already submitted. Review or edit the finished card in Preview & send when production is complete.</p><button type="button" className="text-button" onClick={()=>{setRequestView("choices");setChoosing(true);setDestination({id:"create-with-ai"});}}>Start a new message</button></section>}
    {showingChoices&&!voiceEntry&&<div className="simple-section-heading"><p>STEP 1 / CHOOSE YOUR CARD</p><h2 id="simple-create-title">One story. Three ways to tell it.</h2><span>You bring the feeling. We help bring it to life.</span></div>}
    {showingChoices&&!voiceEntry&&cardChoices()}
    {singingSelected&&!showingRequest&&<SingingDesign value={singingView==="library"?{step:"library"}:singingView==="saved"?viewingSinging:singing} savedCards={savedSingingCards} onNew={newSingingCard} onView={viewSingingCard} onResume={!singing.job&&singing.lyrics?()=>{setSingingView("create");setDestination({id:"create-card",enterFromBelow:true});}:undefined} onChange={next=>{if(singingView==="saved")setViewingSinging(next);else setSinging(next);if(next.step!==singing.step){setError("");setDestination({id:"create-card",enterFromBelow:true});}}} photo={photo} photoUrl={photoUrl} consent={consent} onPhoto={selectPhoto} onConsent={checked=>{setConsent(checked);storePhoto(photo,checked);}} restoring={photoRestoring} notice={photoNotice} error={error} apiBase={apiBase} reviewToken={reviewToken} onStageChange={singingView==="create"?()=>setDestination({id:"create-card",enterFromBelow:true}):undefined}/>}
    {!singingSelected&&mode&&!choosing&&!order&&<div className="simple-making" data-classic-stage={stepsReview?classicStep:undefined} id="create-card" tabIndex={-1} role="region" aria-label={mode==="photo"?"Create your talking photo":"Create your message video"}>
     <div className="simple-mode-line"><span>{mode==="photo"?"TALKING PHOTO":"CLASSIC MESSAGE"}</span><p>{stepsReview?({story:"Step 2 / Tell your story",message:"Step 3 / Review your message",music:"Step 4 / Music & background",details:"Step 5 / Request details",confirm:"Step 6 / Confirm production"}[classicStep]):(!draft||editing)?"Step 2 / Tell your story":"Step 3 / Review your message"}</p></div>
     {mode==="photo"&&<fieldset className="simple-photo-subject"><legend>Who will speak?</legend>{["person","pet"].map(value=><button type="button" key={value} aria-pressed={photoSubject===value} onClick={()=>{if(value===photoSubject)return;setPhotoSubject(value);setConsent(false);storePhoto(photo,false);setComplete(false);}}>{value==="person"?"Person":"Pet"}</button>)}</fieldset>}
     {mode==="photo"&&(!draft||editing||!photo||!consent)&&<div className="simple-photo-upload">
      {photoRestoring&&<p role="status">Restoring your saved portrait…</p>}{photoNotice&&<p role="status">{photoNotice}</p>}{photoUrl&&<img src={photoUrl} alt="Your selected portrait"/>}
      <div><label htmlFor="simple-photo" className="simple-upload-label">{photoSubject==="pet"?(photo?"Change your pet photo":"Add your pet photo"):(photo?"Change your portrait":"Add your portrait")}</label><input id="simple-photo" className="simple-portrait-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>selectPhoto(e.target.files?.[0])}/><p>{photoSubject==="pet"?"One dog or cat with a clearly visible face. Short messages up to 80 characters · AI-generated voice. Review the voice in your finished preview. Other animals are not verified.":"One person, facing the camera."} JPG, PNG or WebP · Up to 10 MB.</p><label className="simple-consent"><input type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);storePhoto(photo,e.target.checked);}}/>{photoSubject==="pet"?"I have permission to use this pet photo and create an AI video.":"I have permission to use this photo and create an AI video of the person shown."}</label></div>
     </div>}
     {(!draft||editing)&&<CardConcierge ref={messageEditor} key={mode+":"+voiceHandoffVersion} apiBase={apiBase} mode={mode} photoSubject={photoSubject} onApply={apply} simple stageReview={stepsReview} incomingVoiceDraft={incomingVoiceDraft?.mode===mode?incomingVoiceDraft:null} initialPlan={editing?draft:null} initialState={consultations[mode]} selfDirected={creationStyle==="manual"} followParentMode={assistantV1} voiceManaged={voiceEntry} onStateChange={state=>setConsultations(previous=>({...previous,[mode]:state}))}/>}
     {stepsReview&&classicStep==='story'&&classicStepReady&&<button type="button" className="primary-button" data-classic-next="true" onClick={advanceClassic}>Continue to message review ↗</button>}
     {draft&&editing&&<button type="button" data-assistant-review="updated" className="primary-button simple-resume-review" onClick={()=>messageEditor.current?.review()}>Review updated wording ↗</button>}
     {draft&&!editing&&<section className="simple-review" aria-labelledby="simple-review-title">
      <div className="simple-review-top"><div><span className="simple-kicker">YOUR PERSONAL MESSAGE</span><h2 id="simple-review-title">{stepsReview?({message:"A little more you.",music:"Choose your atmosphere.",details:"Your request details.",confirm:"Review production details."}[classicStep]):"A little more you."}</h2><p>Read your message and preview the music and background.</p></div>{(!stepsReview||classicStep==="message")&&<button type="button" className="simple-edit-toggle" aria-expanded={reviewEditing} aria-controls="message-review-content" onClick={()=>setReviewEditing(value=>!value)}>{reviewEditing?"Done":"Edit"}</button>}</div>
      <div className="simple-review-grid" style={stepsReview?{gridTemplateColumns:"1fr",display:["message","music"].includes(classicStep)?undefined:"none"}:undefined} id="message-review-content">{(!stepsReview||classicStep==="message")&&<div>{reviewEditing?<>
       <label className="field">Message inside your card<textarea rows={4} maxLength={1500} value={draft.message} onChange={e=>update("message",e.target.value)}/></label>
       <VoiceInput apiBase={apiBase} value={draft.message} onChange={v=>update("message",v)} label="Speak your card message"/>
       <details className="simple-script"><summary>Edit the words spoken in your video</summary><label className="field">Your message<textarea rows={4} maxLength={1500} value={draft.script} onChange={e=>update("script",e.target.value)}/></label><VoiceInput apiBase={apiBase} value={draft.script} onChange={v=>update("script",v)} label="Speak your video script"/></details>
       <p className="simple-help">The written message and spoken script can be different. Once you edit the script separately, it stays independent.</p></>:<div className="simple-message-reading"><span className="simple-kicker">Message inside your card</span><p className="simple-written-message" role="region" aria-label="Message inside your card">{draft.message}</p>{draft.script!==draft.message&&<details className="simple-script"><summary>Words spoken in your video</summary><p className="simple-written-message">{draft.script}</p></details>}</div>}
      </div>}{(!stepsReview||classicStep==="music")&&<aside className="simple-atmosphere"><span className="simple-kicker">THE FEELING</span><h3>{musicFor(draft).name}</h3><p>{draft.musicReason}</p><MediaChoices readOnly={!reviewEditing&&creationStyle!=="manual"} plan={draft} onChange={p=>{setDraft(p);setComplete(false);}}/><p>Finished card: spoken message, music and timed subtitles.</p><p>{draft.visualReason}</p><button type="button" data-assistant-continue-details="true" className="text-button" data-classic-next={stepsReview?"true":undefined} onClick={stepsReview?advanceClassic:()=>setDestination({id:"card-request-details",enterFromBelow:true})}>Continue to details ↗</button></aside>}</div>
      {stepsReview&&classicStep==="message"&&<button type="button" className="primary-button" data-classic-next="true" onClick={advanceClassic}>Continue to music & background ↗</button>}
      {(!stepsReview||classicStep==="details")&&<div id="card-request-details" tabIndex={-1}>
      {externalOrder&&<div className="simple-delivery"><div><label className="field">Order number<input data-assistant-order="true" maxLength={100} aria-describedby="order-number-hint" value={orderReference} onChange={e=>setOrderReference(e.target.value)} placeholder="Order number"/></label><p id="order-number-hint">Enter the number from your order confirmation or receipt.</p></div><label className="field">Name on your order<input maxLength={100} value={customerName} onChange={e=>setCustomerName(e.target.value)}/></label><p>The store will check your order before starting production. No payment is taken here.</p></div>}
      <div className="simple-delivery"><label className="field">From<input maxLength={100} value={sender} onChange={e=>setSender(e.target.value)} placeholder="Your name"/></label><label className="field">To<input maxLength={100} value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="Their name"/></label><div><label className="field">Your email<input type="email" autoComplete="email" aria-describedby="delivery-email-hint" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><p id="delivery-email-hint">Your contact email for this request. Choose the delivery email after reviewing your finished card.</p></div><div><label className="field">Phone number (optional)<input type="tel" autoComplete="tel" maxLength={40} aria-describedby="contact-phone-hint" value={phone} onChange={e=>{setPhone(e.target.value);setComplete(false);}} placeholder="+1 555 123 4567"/></label><p id="contact-phone-hint">For order-related contact only. Card links are sent by email; SMS delivery is not available.</p></div></div>
      </div>}
      {(!stepsReview||classicStep==="details")&&<div id="production-review-action" tabIndex={-1} className="simple-review-bottom"><p>A private link, ready to share.<br/><small>Review your words and request details. You will see the finished card before sending it.</small></p><button data-classic-next={stepsReview?"true":undefined} data-assistant-review="production" type="button" className="primary-button" onClick={stepsReview?advanceClassic:review}>Review production details <span aria-hidden="true">↗</span></button></div>}
      {complete&&<div className="simple-confirmation" id="message-preview" tabIndex={-1} role="status" aria-label="Message preview"><strong>Your final production details.</strong>{photoUrl&&mode==="photo"&&<img className="production-portrait" src={photoUrl} alt="Portrait for this production"/>}<p>{recipient?"For "+recipient:"For someone special"}{sender?" · From "+sender:""}</p><blockquote>{draft.message}</blockquote><p>{mode==="photo"?"Talking photo":"Classic message"} · {draft.musicEnabled?"With music":"Voice only"} · Subtitles</p><p>Music: {draft.musicEnabled?musicFor(draft).name:"No background music"} · Background: {backgrounds[backgroundFor(draft)].name}</p>{phone.trim()&&<p>Contact phone: {phone.trim()} · Email delivery only</p>}<p>Contact email: {email}. {order?"Your creation request has been saved.":externalOrder?"Your approval confirms these production details. The store also verifies your order before starting paid production. Delivery still requires your separate approval.":"Paid video production starts only after you approve these final details."}</p><p>Voice: {mode==="photo"&&photoSubject==="pet"?"AI-generated pet voice (voice style selection does not apply)":(draft.voiceStyle||"female_soft").replaceAll("_"," ")}</p>{draft.script!==draft.message&&<><p>Exact spoken words and subtitles:</p><blockquote>{draft.script}</blockquote></>}<ProductionApproval approved={productionApproved} onChange={yes=>setApprovedProduction(yes?productionSnapshot:"")}/><button data-assistant-production={externalOrder?"request":"create"} type="button" className="primary-button" disabled={submitting||!!order||!productionApproved} onClick={createCard}>{submitting?(externalOrder?"Saving your request…":"Starting your card…"):order?(externalOrder?"Request submitted":"Your card is being prepared"):externalOrder?"Approve & request production":"Approve & create video"}</button></div>}
     </section>}
     {error&&<p className="simple-error" id="studio-review-error" tabIndex={-1} role="alert">{error}</p>}
    </div>}
    {showingRequest&&error&&<p className="simple-error" role="alert">{error}</p>}
    {showingRequest&&<section className="simple-confirmation simple-review" aria-label="Card generation status"><h2>{externalOrder&&!job?"Checking your request.":job?.intakeStatus==="pending"?"Your request is saved.":job?.intakeStatus==="rejected"?"Please contact the store.":job?.status==="completed"?"Your finished card is ready to review.":job?.needsHelp?"Your card needs our attention.":"Your card is being prepared."}</h2>{externalOrder&&<p><a href={"/card-studio#request="+encodeURIComponent(order.orderId)+"&access="+encodeURIComponent(order.accessToken)} target="_blank" rel="noreferrer">Your private request status link</a><br/><small>Keep this link private. Save it to check this request from another device.</small></p>}<p>Request reference: {order.orderId.slice(-8)}{job?.orderReference&&" · Order: "+job.orderReference}</p><p>{externalOrder&&!job?"Checking whether the store has reviewed your order. Production starts only after approval.":job?.intakeStatus==="pending"?"The store will check your order before starting your card. Nothing has been charged here.":job?.intakeStatus==="rejected"?(job.rejectionReason||"Please contact the store about your order."):job?.emailSent?"Your finished card has been emailed.":job?.status==="completed"?(job?.senderReview?.required?"Review the finished card below. No card email is sent until you confirm and send.":"Your video is ready. Email delivery is pending; do not generate it again."):"Preparing your voice, music, video and subtitles. You can return to this tab to check progress."}</p><ProductionProgress hasStatusLink={externalOrder} status={job?.intakeStatus==="rejected"?"rejected":job?.status} step={job?.step} pendingReview={job?.intakeStatus==="pending"}/>{job?.senderReview?.ready?<SenderCardReview key={job.senderReview.revision+":"+job.senderReview.jobId} apiBase={apiBase} order={order} status={job} onRefresh={()=>setPollRetry(value=>value+1)}/>:<>{job?.videoUrl&&<video controls playsInline preload="metadata" src={new URL(job.videoUrl,apiBase.startsWith("http")?apiBase:"https://digital-message-card-server.onrender.com").href} aria-label="Your generated card video" style={{width:"100%",maxHeight:"65vh"}}/>}{job?.cardUrl&&<a className="primary-button" href={job.cardUrl} target="_blank" rel="noreferrer">Open your finished card ↗</a>}</>}{(!job||error||job.status!=="completed")&&<button type="button" className="text-button" onClick={()=>setPollRetry(v=>v+1)}>Check again</button>}</section>}
   </section>
  </main><footer className="simple-footer"><BrandLogo/><p>Your words. A little closer.</p></footer>
  {!voiceActive&&<aside className="studio-ai-launcher" aria-label="AI help at any step">{voiceNotice&&!voicePaused&&<p role="status">{voiceNotice}</p>}<button type="button" onClick={summonVoice} aria-label="Call AI voice guide" title="Talk with AI about this step"><HologramVoiceGuide phase="idle" standby/></button></aside>}
 </div>;
}
