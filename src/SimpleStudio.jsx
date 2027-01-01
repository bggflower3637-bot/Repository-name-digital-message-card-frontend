import songs from "./singing-songs.json";
import LanguageCloud from './LanguageCloud';
import {VoiceChoice} from './TalkingPhoto';
import PhotoTime from './PhotoTime';
import {photoTime} from './photo-time.mjs';
import {PhotoPurchase} from './ClassicPurchase';
import {classicFlow} from './assistant/classicFlow.mjs';
import {traceFlow} from './assistant/flowTrace.mjs';
import {requestDetailsError} from './assistant/requestDetails.mjs';
import React, {useEffect, useLayoutEffect, useRef, useState, useImperativeHandle} from "react";
import {voiceReviewCode} from "./voiceAccess";
import {readReviewAccess} from "./reviewAccess";
import CardPathChoices from "./CardPathChoices";

import {savedPerformances,performer} from "./SingingLibrary";
import SingingDesign from "./SingingDesign";
import "./SingingDesign.css";
import PhoneHero from "./PhoneHero";
import BrandLogo from "./BrandLogo";
import CardConcierge from "./CardConcierge";
import ClassicPreview,{PhotoPreview} from './ClassicPreview';
import ConversationWindow from './assistant/ConversationWindow';
import OnlineAssistant from "./assistant/OnlineAssistant";
import LiveConsultation from "./LiveConsultation";
import ProductionApproval from "./ProductionApproval";
import ProductionProgress from "./ProductionProgress";
import SenderCardReview from "./SenderCardReview";
import {loadDraftPhoto,saveDraftPhoto} from "./draftPhoto";
import flights from './drone-catalog.json';
import MediaChoices, {backgroundFor, backgrounds} from "./MediaChoices";
import VoiceInput from "./VoiceInput";
import {musicFor} from "./MusicLibrary";
import {collection} from "./CollectionStudio";
import "./App.css";
import "./SimpleStudio.css";
import "./PastelTheme.css";
import "./WatercolorTheme.css";
import "./StudioPalette.css";

import {returningFromCheckout,clearCheckoutReturn} from './studioStartup';
function readDraft(){try{
 const saved=JSON.parse(sessionStorage.getItem("dmc:simple-draft")||"null")||{};
 if(returningFromCheckout())return saved;
 if(window.performance.getEntriesByType?.("navigation")?.[0]?.type!=="reload")return saved;
 // Preserve the id of a submission whose server response is still unknown.
 if(saved.singing?.attemptId&&!saved.singing.job)return saved;
 const cards=[...(saved.singing?.job?[saved.singing]:[]),...(Array.isArray(saved.singingCards)?saved.singingCards:[])].filter(card=>card?.job?.jobId);
 return {resetOnReload:true,singingCards:cards.filter((card,index)=>cards.findIndex(other=>other.job.jobId===card.job.jobId)===index)};
}catch{return {};}}

function reviewAccess(){voiceReviewCode();return readReviewAccess();}
import {resumeState,welcome} from './cardResume';
import {MyCards,useCardShelf} from './MyCards';
export default function SimpleStudio(props){
 const [selection,setSelection]=useState(null);
 function openCard(card,image,account){
  window.history.replaceState(null,'',location.pathname+location.search+(card?'#create-card':'#top'));
  setSelection({key:crypto.randomUUID(),card,image,account});
 }
 return <StudioEditor key={selection?.key} {...props} selection={selection} openCard={openCard}/>;
}
function StudioEditor({apiBase,allowKpopCheckout=false,assistantV1=false,assistantToolsRef=null,selection,openCard}){
 const [reviewToken]=useState(reviewAccess);
 const [linkedRequest]=useState(()=>{const p=new URLSearchParams(window.location.hash.slice(1)),orderId=p.get("request"),accessToken=p.get("access");return /^dd_[a-f0-9-]{36}$/.test(orderId||"")&&/^[a-f0-9]{64}$/.test(accessToken||"")?{orderId,accessToken}:null;});
 const externalOrder=!!linkedRequest||!reviewToken||new URLSearchParams(window.location.search).get("source")==="doordash";
 const activeKey=externalOrder?"dmc:doordash-active":"dmc:active-card",attemptKey=externalOrder?"dmc:doordash-attempt":"dmc:generation-attempt";
 const [saved]=useState(()=>selection?selection.card?.content||{}:readDraft());
 const [shelfIds,setShelfIds]=useState(()=>({
  quick:crypto.randomUUID(),photo:crypto.randomUUID(),singing:crypto.randomUUID(),
  ...saved.shelfIds,...(selection?.card?{[selection.card.product]:selection.card.id}:{})
 }));
 const [singingSelected,setSingingSelected]=useState(saved.singingSelected===true);
 const [singing,setSinging]=useState(saved.singing||{step:"choose"});
 const [singingCards,setSingingCards]=useState(Array.isArray(saved.singingCards)?saved.singingCards.filter(card=>card?.job?.jobId):[]);
 const [singingView,setSingingView]=useState(saved.singing?.job||['library','saved'].includes(saved.singingView)?'library':'create');
 const [viewingSinging,setViewingSinging]=useState(null);
 const savedSingingCards=[...(singing.job?[singing]:[]),...singingCards].filter(card=>card.job?.jobId).filter((card,index,all)=>all.findIndex(other=>other.job.jobId===card.job.jobId)===index);

 useEffect(()=>{let stopped=false;const candidates=[...(saved.singing?.job?[saved.singing]:[]),...(Array.isArray(saved.singingCards)?saved.singingCards:[])].filter(card=>card?.job?.jobId&&card.job.status!=='completed');
  Promise.all(candidates.map(async card=>{try{const r=await fetch(apiBase+'/singing-videos/'+encodeURIComponent(card.job.jobId),{headers:{Authorization:'Bearer '+card.job.accessToken},cache:'no-store',signal:AbortSignal.timeout(15000)});const result=await r.json();return r.ok?{...card,job:{...card.job,status:result.status,videoUrl:result.videoUrl}}:card;}catch{return card;}})).then(cards=>{if(!stopped&&cards.length)setSingingCards(previous=>{const merged=[...cards,...previous];return merged.filter((card,index)=>merged.findIndex(other=>other.job.jobId===card.job.jobId)===index);});});return()=>{stopped=true;};
 },[apiBase]);
 const [textBusy,setTextBusy]=useState(false);
 const [panelRequest,requestPanel]=useState(0);
 const [assistantIntent,setAssistantIntent]=useState(false);

 const [creationStyle,setCreationStyle]=useState(saved.creationStyle==="manual"?"manual":"ai");
 const guide=useRef(null),voiceStory=useRef("");
 const [voiceHandoffVersion,setVoiceHandoffVersion]=useState(0);
 const [incomingVoiceDraft,setIncomingVoiceDraft]=useState(null);

 const [voiceEntry,setVoiceEntry]=useState(false),[voiceActive,setVoiceActive]=useState(false);
 const [consultations,setConsultations]=useState(saved.consultations||{});
 const [mode,setMode]=useState(["quick","photo"].includes(saved.mode)?saved.mode:"");
 const [choosing,setChoosing]=useState(saved.choosing??!["quick","photo"].includes(saved.mode));
 // Unfinished work only. Orders, checkout attempts and approvals are never restored here.
 const [parked,setParked]=useState(saved.parked||{});
 const [previousWords,setPreviousWords]=useState(saved.previousWords||null);
 const [storedDraft,setDraft]=useState(saved.draft||null);
 const classic=!singingSelected&&mode==='quick';
 const publicStudio=!singingSelected&&!reviewToken&&!linkedRequest&&new URLSearchParams(window.location.search).get('source')!=='doordash'&&window.location.pathname!=='/doordash';
 const directClassic=classic&&publicStudio,directPhoto=mode==='photo'&&publicStudio;
 const [mediaChoice,setMediaChoice]=useState(saved.classicMedia||{});
 const manualWords=classic&&!storedDraft&&creationStyle==='manual'&&!consultations.quick?.aiHelp
  ?consultations.quick?.story?.trim():'';
 const inline=!!manualWords&&manualWords.length<=500;
 const draft=inline?{title:'Just for you',message:manualWords,script:manualWords,originalStory:manualWords,
  voiceStyle:'female_soft',tone:'warm',musicEnabled:true,backgroundId:flights[0].id,...mediaChoice}:storedDraft;
 const [editing,setEditing]=useState(saved.editing===true);
 const [reviewEditing,setReviewEditing]=useState(saved.reviewEditing===true);
 const [talkingSubject,setPhotoSubject]=useState(saved.photoSubject==="pet"?"pet":"person");
 const photoSubject=singingSelected?(singing.photoSubject==="pet"?"pet":"person"):talkingSubject;
 const scriptField=useRef(null);
 const photoOver=mode==="photo"&&draft&&photoTime(draft.script||"",photoSubject).over;
 const talkingPhoto=useState(saved.mode==='photo'?selection?.image||null:null),singingPhoto=useState(saved.singingSelected?selection?.image||null:null);
 const [photo,setPhoto]=singingSelected?singingPhoto:talkingPhoto;
 const [photoUrl,setPhotoUrl]=useState("");
 const talkingPermission=useState(false),singingPermission=useState(false);
 const [consent,setConsent]=singingSelected?singingPermission:talkingPermission;
 const [error,setError]=useState("");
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
 const [photoRestoring,setPhotoRestoring]=useState(!selection&&saved.hasPhoto===true),[photoNotice,setPhotoNotice]=useState("");
 const shelfEnabled=!order&&!reviewToken&&!linkedRequest&&location.pathname!=='/doordash'&&new URLSearchParams(location.search).get('source')!=='doordash';
 const shelfProduct=shelfEnabled&&!choosing&&!photoRestoring&&(!singingSelected||singingView==='create'&&!singing.job&&!singing.attemptId)
  ?singingSelected?'singing':mode:'';
 const previewKey=classic&&draft?JSON.stringify([draft.message,draft.script,draft.musicId,draft.tone,draft.musicEnabled,draft.backgroundId]):'';
 const [playingKey,setPlayingKey]=useState("");
 const [played,setPlayed]=useState(saved.previewed?previewKey:'');
 const previewed=!!previewKey&&previewKey===played;
 const account=selection?.account||selection?.card?.account;
 const remote=account?{account,id:shelfIds[shelfProduct],version:selection?.card?.id===shelfIds[shelfProduct]?selection?.card?.version:undefined}:null;
 const shelf=useCardShelf(shelfProduct,shelfIds,{previewed,creationStyle,consultations,editing,reviewEditing,classicMedia:mediaChoice,draft:storedDraft,photoSubject,singing},
  shelfProduct==='photo'||shelfProduct==='singing'&&singing.source==='photo'?photo:null,apiBase,remote);
 function showShelf(){document.querySelector('.simple-header .shelf-open')?.click();}
 useEffect(()=>{
  if(!selection)return;
  storePhoto(selection.image||null,false);
  if(selection.card?.buy){
   const target=classic?'.classic-buy':singingSelected?singing.source==='photo'?'.singing-photo-step':'.singing-song .singing-permission':'.photo-order';
   const frame=requestAnimationFrame(()=>(document.querySelector(target)||document.getElementById('create-card'))?.scrollIntoView?.({block:'center'}));
   return ()=>cancelAnimationFrame(frame);
  }
  if(selection.card)document.getElementById('create-card')?.scrollIntoView?.({block:'start'});
  else window.scrollTo({top:0,behavior:'instant'});
 },[]);
 useEffect(()=>{if(selection)return;if(saved.resetOnReload){saveDraftPhoto(null,false).catch(()=>{});setPhotoRestoring(false);return;}let stopped=false;const version=photoVersion.current;loadDraftPhoto().then(value=>{if(!stopped&&photoVersion.current===version&&value?.file&&!!value.singing===!!saved.singingSelected&&!!value.petSinger===!!(saved.singingSelected&&saved.singing?.photoSubject==="pet")){setPhoto(value.file);setConsent(value.consent===true);}}).catch(()=>{}).finally(()=>{if(!stopped)setPhotoRestoring(false);});return()=>{stopped=true;};},[]);
 function storePhoto(file,permission){if(account)return;photoVersion.current++;saveDraftPhoto(file,permission,singingSelected,singingSelected&&singing.photoSubject==="pet").then(()=>setPhotoNotice("")).catch(()=>setPhotoNotice("Your browser could not save this photo. If you refresh before submitting, select it again."));}
 const [lastRequest,setLastRequest]=useState(()=>{try{return JSON.parse(sessionStorage.getItem(activeKey+":previous")||"null");}catch{return null;}});
 const [voiceNotes,setVoiceNotes]=useState(null);
 const pendingSpeech=useRef("");
 useEffect(()=>{
  voiceStory.current="";
  pendingSpeech.current="";
  setVoiceNotes(null);
 },[mode,choosing,singingSelected,order]);
 function rememberVoice(text,delta){
  if(choosing||order||singingSelected)return;
  voiceStory.current=text;
  pendingSpeech.current=(pendingSpeech.current+(delta??text)).slice(-2000);
 }
 const showingRequest=!!order&&requestView==="status";
 const showingChoices=choosing&&(!order||requestView==="choices");

 const assistantSinging=singingView==='saved'?viewingSinging:singing;
 const detailsError=requestDetailsError({email,phone,externalOrder,orderReference,customerName});

 const classicProgress=classicFlow({choosing,editing,draft:!!draft,complete,detailsReady:!detailsError,submitted:showingRequest});
 const classicProgressRef=useRef(classicProgress);classicProgressRef.current=classicProgress;

 const classicPlayback=directClassic&&previewed&&classicProgress.stage==='message_review'?(playingKey===previewKey?'playing':'review'):'';
 const selectedSinger=singingSelected?performer(assistantSinging):null;
 const [lyricsStep,setLyricsStep]=useState('');
 const assistantSnapshot={
  lyricsStep:singingSelected?lyricsStep:'',
  collection:selectedSinger?.group||assistantSinging?.collection,singerId:selectedSinger?.id,
  songId:singingSelected?songs.find(song=>song.id===assistantSinging?.songId)?.id:undefined,
  classicPlayback,classicStep:'',classicReady:false,photoSubject,performerSource:singingSelected?assistantSinging?.source||'unselected':'unselected',nextTarget:'',nextControl:'',stage:!singingSelected&&mode==='quick'?classicProgress.stage:showingRequest?'order_status':choosing?'choose':singingSelected?(singingView==='library'?'singing_library':assistantSinging?.job?(assistantSinging.job.status==='completed'?'finished':'generating'):{choose:'singing_source',character:'singing_singer',photo:'singing_photo',song:'singing_lyrics'}[assistantSinging?.step||'choose']):complete?'production_review':draft&&!editing?'message_review':'story',product:choosing?'unselected':singingSelected?'singing':mode==='photo'?'photo':mode==='quick'?'classic':'unselected',photo:!!photo,consent,storyReady:!!(consultations[mode]?.story?.trim()||voiceStory.current),messageReady:!!(singingSelected?assistantSinging?.lyrics?.trim():draft?.message?.trim()),musicSelected:singingSelected?!!assistantSinging?.songId:!!draft?.tone,singerSelected:!!selectedSinger,lyricsPermission:!!assistantSinging?.lyricsConsent,contactReady:!detailsError,orderNumberReady:!!orderReference.trim(),error:error?'input':''};

 const toolText=draft&&!editing?draft.message:consultations[mode]?.story||'';
 const toolRevision=useRef({signature:'',value:0});const signature=JSON.stringify([assistantSnapshot.stage,assistantSnapshot.classicStep,assistantSnapshot.product,toolText,detailsError,!!order]);if(signature!==toolRevision.current.signature)toolRevision.current={signature,value:toolRevision.current.value+1};
 const toolRead=()=>({product:assistantSnapshot.product,stage:assistantSnapshot.stage,revision:toolRevision.current.value,editable:assistantSnapshot.product==='classic'&&!order&&!submitting&&!complete,targets:Object.keys(classicProgress.targets)});
 const pendingToolWrites=useRef([]);
 useEffect(()=>{for(const item of pendingToolWrites.current){if(item.text===toolText){clearTimeout(item.timer);item.resolve(true);}else continue;}pendingToolWrites.current=pendingToolWrites.current.filter(item=>item.text!==toolText);},[toolText]);
 useEffect(()=>()=>{for(const item of pendingToolWrites.current){clearTimeout(item.timer);item.resolve(false);}pendingToolWrites.current=[];},[]);
 useImperativeHandle(assistantToolsRef,()=>({readState:toolRead,navigate:navigateWithAI,writeMessage(text,revision){const state=toolRead();if(!state.editable||revision!==state.revision||typeof text!=='string'||!text.trim()||text.length>500)return Promise.resolve(false);if(toolText===text)return Promise.resolve(true);return new Promise(resolve=>{const item={text,resolve};item.timer=setTimeout(()=>{pendingToolWrites.current=pendingToolWrites.current.filter(x=>x!==item);resolve(false);},1200);pendingToolWrites.current.push(item);if(storedDraft&&!editing){setDraft(previous=>({...previous,message:text,script:text}));setComplete(false);}else if(!messageEditor.current?.setMessage(text)){clearTimeout(item.timer);pendingToolWrites.current=pendingToolWrites.current.filter(x=>x!==item);resolve(false);}});}}));
 function enableOnlineGuide(voice=false){if(choosing&&!singingSelected)setCreationStyle('ai');setAssistantIntent(true);if(voice){setVoiceEntry(true);guide.current?.start({modeSelected:singingSelected||!!mode&&!choosing});}else{guide.current?.stop();setVoiceEntry(false);}}

 const arrivalRef=useRef(Promise.resolve(true));

 function navigateWithAI(target){
  traceFlow("navigation_requested",{target,stage:assistantSnapshot.stage});
  if(target==='advance_classic'||classic&&!choosing||target==='choose_classic')return false;
  const choices={choose_classic:'quick',choose_photo:'photo',choose_singing:'singing'};
  if(choices[target]){if(!choosing||order||submitting||draft&&mode!==choices[target])return false;if(target==='choose_singing')chooseSinging();else choose(choices[target]);return new Promise(resolve=>setTimeout(async()=>{if(!await arrivalRef.current)return resolve(false);const node=document.getElementById('create-card'),rect=node?.getBoundingClientRect();resolve(!!node&&!!rect?.width&&rect.bottom>0&&rect.top<window.innerHeight&&(target!=='choose_classic'||classicProgressRef.current.stage==='story'));},950));}

  if(target==='up'||target==='down'){window.scrollBy({top:(target==='up'?-1:1)*window.innerHeight*.7,behavior:'smooth'});return true;}
  const selectors={photo:'.simple-photo-upload, .singing-photo-step',message:'.card-concierge, #message-review-content, #singing-lyrics',music:'.simple-atmosphere, .singing-song-options',review:complete?'#message-preview':!detailsError?'#production-review-action':'#card-request-details',choices:'.simple-paths, .singing-sources'};
  if(!selectors[target])return false;const node=document.querySelector(selectors[target]);if(!node||node.closest('[hidden]')){traceFlow('navigation_failed',{target,reason:'target_missing'});return false;}const box=node.getBoundingClientRect();if(!box.width||!box.height){traceFlow('navigation_failed',{target,reason:'target_hidden'});return false;}if(!node.id)node.id='ai-navigation-'+target;if(!node.hasAttribute('tabindex'))node.tabIndex=-1;setDestination({id:node.id,enterFromBelow:true});return new Promise(resolve=>setTimeout(async()=>{if(!await arrivalRef.current)return resolve(false);const arrived=node.isConnected&&node.getBoundingClientRect().bottom>0&&node.getBoundingClientRect().top<window.innerHeight;traceFlow('navigation_result',{target,result:arrived?'arrived':'not_visible'});resolve(arrived);},950));
 }

 const voiceCommit=useRef(null);
 useEffect(()=>{const p=voiceCommit.current;if(!p)return;const actual=singingSelected?singing.lyrics:toolText;if(actual===p.text){clearTimeout(p.timer);voiceCommit.current=null;p.resolve({applied:true,target:p.target});}},[toolText,singing.lyrics,singingSelected]);
 useEffect(()=>()=>{const p=voiceCommit.current;if(p){clearTimeout(p.timer);p.resolve({applied:false});}},[]);
 function receiveVoicePlan(result){
  const plan=result.plan;
  function committed(target){if(!classic)return {applied:true,target};if((target==='lyrics'?singing.lyrics:toolText)===plan.message)return Promise.resolve({applied:true,target});if(voiceCommit.current){clearTimeout(voiceCommit.current.timer);voiceCommit.current.resolve({applied:false});}return new Promise(resolve=>{const p={text:plan.message,target,resolve};p.timer=setTimeout(()=>{if(voiceCommit.current===p)voiceCommit.current=null;resolve({applied:false});},1600);voiceCommit.current=p;});}
  if(plan?.stage!=='draft'){return {applied:false};}
  if(order||choosing||result.mode!==mode&&!singingSelected)return {applied:false};
  if(singingSelected){if(result.product!=='singing'||singing.job||singing.attemptId||singingView!=='create'||!plan.message||plan.message.length>180||plan.message.split('\n').length>6)return {applied:false};setSinging(previous=>({...previous,lyrics:plan.message,lyricsConsent:false}));return committed('lyrics');}
  if(result.product==='singing'||!plan.message||plan.message.length>(mode==='photo'?(photoSubject==="pet"?80:160):500))return {applied:false};
  if(classic){
   if(complete||submitting||reviewEditing||!plan.script?.trim()||plan.script.length>500)return {applied:false};
   pendingSpeech.current='';
   apply(plan);
   return committed('message');
  }
  if(mode==='photo'){
   if(complete||submitting||reviewEditing)return {applied:false};
   pendingSpeech.current="";
   apply({...plan,script:plan.script?.trim()?plan.script:plan.message});
   return committed('message');
  }
  setIncomingVoiceDraft({mode,plan});return committed('message');
 }
 function independentMode(){guide.current?.stop();setVoiceEntry(false);setCreationStyle('manual');setAssistantIntent(false);setDestination({id:mode&&!choosing||singingSelected?'create-card':'create-with-ai',enterFromBelow:true});}
 function assistantSuggestion(target,text){if(target==='lyrics'&&singingSelected&&!singing.job&&!singing.attemptId)setSinging(previous=>({...previous,lyrics:text.slice(0,180),lyricsConsent:false}));else if(target==='message'&&draft&&!order)setDraft({...draft,message:text,script:text});}

 useEffect(()=>{if(!order)return;let stopped=false,timer,controller;async function poll(){controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);try{const r=await fetch(apiBase+"/orders/"+encodeURIComponent(order.orderId),{headers:{Authorization:"Bearer "+order.accessToken},cache:"no-store",signal:controller.signal});const data=await r.json();if(!r.ok)throw Error(data.error||"Could not check your card. Do not submit another order.");if(stopped)return;setJob(data);setError("");if(data.intakeStatus!=="rejected"&&!["error","interrupted"].includes(data.status)&&!(data.status==="completed"&&data.emailSent))timer=setTimeout(poll,5000);}catch(e){if(!stopped)setError("We could not check delivery. Your order is saved; do not create another one. Use Check again below.");}finally{clearTimeout(timeout);}}poll();return()=>{stopped=true;clearTimeout(timer);controller?.abort();};},[apiBase,order,pollRetry]);
 useEffect(()=>{if(!photo){setPhotoUrl("");return;}const url=URL.createObjectURL(photo);setPhotoUrl(url);return()=>URL.revokeObjectURL(url);},[photo]);
 useEffect(()=>{try{sessionStorage.setItem("dmc:simple-draft",JSON.stringify({previewed,shelfIds,singingSelected,singing,singingCards,singingView,creationStyle,mode,photoSubject:talkingSubject,parked,previousWords,draft:storedDraft,classicMedia:mediaChoice,sender,recipient,email,phone,orderReference,customerName,consultations,choosing,editing,reviewEditing,complete,hasPhoto:!!photo||photoRestoring}));}catch{}},[previewed,shelfIds,singingSelected,singing,singingCards,singingView,creationStyle,mode,talkingSubject,parked,previousWords,storedDraft,mediaChoice,sender,recipient,email,phone,orderReference,customerName,consultations,choosing,editing,reviewEditing,complete,photo,photoRestoring]);
 const [destination,setDestination]=useState(null);
 useEffect(()=>{
  function returnToCard(){
   if(!returningFromCheckout())return;
   clearCheckoutReturn();
   const target=document.querySelector('.classic-preview')||document.getElementById('create-card');
   if(target)target.scrollIntoView({block:'start',behavior:'instant'});
  }
  returnToCard();
  const back=e=>{if(e.persisted)returnToCard();};
  window.addEventListener('pageshow',back);
  return ()=>window.removeEventListener('pageshow',back);
 },[]);
 useLayoutEffect(()=>{if(saved.resetOnReload&&!linkedRequest&&location.hash!=='#my-cards'){window.history.scrollRestoration='manual';window.history.replaceState(null,'',window.location.pathname+window.location.search+'#top');window.scrollTo({top:0,behavior:'instant'});}},[]);
 useLayoutEffect(()=>{
  if(!destination)return;arrivalRef.current=Promise.resolve(true);const target=document.getElementById(destination.id);if(!target)return;
  target.focus({preventScroll:true});
  if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){target.scrollIntoView({behavior:"instant",block:"start"});return;}
  const start=window.scrollY,offset=(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0)+(parseFloat(getComputedStyle(target).scrollMarginTop)||0);
  const desired=Math.max(0,Math.min(start+target.getBoundingClientRect().top-offset,document.documentElement.scrollHeight-window.innerHeight));
  // A tap is hit-tested again on release. Keep the Classic and Talking
  // Photo controls stationary while the customer starts interacting.
  const editor=target.classList.contains("simple-making");
  if(editor||(destination.id!=="top"&&typeof target.animate==="function")){
   window.scrollTo({top:desired,behavior:"instant"});
   if(typeof target.animate!=="function")return;
   const travel=Math.round(Math.max(180,Math.min(280,window.innerHeight*.32)));
   const arrival=editor
    ?target.animate([{opacity:.82},{opacity:1}],{duration:180,easing:"ease-out"})
    :target.animate([{transform:`translate3d(0, ${travel}px, 0)`,opacity:.72},{transform:"translate3d(0, 0, 0)",opacity:1}],{duration:1100,easing:"cubic-bezier(0.22, 0.08, 0.22, 1)"});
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
 function beginGuided(event){event.preventDefault();if(assistantV1){setAssistantIntent(true);if(choosing&&!singingSelected)setCreationStyle("ai");requestPanel(n=>n+1);if(choosing)setDestination({id:"create-with-ai",enterFromBelow:true});return;}setSingingSelected(false);setCreationStyle("ai");voiceStory.current="";setVoiceEntry(true);setChoosing(!mode||!!order);if(order)setRequestView("choices");setDestination({id:"create-with-ai"});guide.current?.start({modeSelected:!!mode&&!order});}

 function voiceHandoff(){
  setVoiceEntry(false);
  const text=pendingSpeech.current.trim();
  pendingSpeech.current="";
  if(!text||choosing||singingSelected||order||!mode)return;
  // Speech can contain directions. Never turn it into final copy or replace typed text.
  if(creationStyle==="ai"&&!draft&&!consultations[mode]?.story&&!consultations[mode]?.plan){
   setConsultations(previous=>({...previous,[mode]:{...previous[mode],story:text,aiHelp:true}}));
   setVoiceHandoffVersion(v=>v+1);
  }else setVoiceNotes(previous=>[previous,text].filter(Boolean).join("\n"));
 }
 function voiceActivity(active){if(active)pendingSpeech.current="";setVoiceActive(active);if(!active)setVoiceEntry(false);}
 function beginMyself(event){if(assistantV1){event.preventDefault();independentMode();return;}guide.current?.stop();setVoiceEntry(false);setConsultations(previous=>Object.fromEntries(Object.entries(previous).map(([key,value])=>[key,{...value,aiHelp:false}])));setVoiceHandoffVersion(v=>v+1);setCreationStyle("manual");showChoices(event);}
 function showChoices(event){event.preventDefault();rememberWords();setSingingSelected(false);setChoosing(true);if(order)setRequestView("choices");setDestination({id:"create-with-ai"});}
 // The current draft and the previous card are separate references. Do not put
 // placeholder song lyrics, file metadata or consent into the assistant brief.
 const singingWords=singing.lyrics&&!songs.some(song=>song.lyrics===singing.lyrics)?singing.lyrics:singing.lyricStory;
 const currentWords=singingSelected?(singing.job||singingView!=="create"?"":singingWords):
  editing?consultations[mode]?.story||draft?.message:draft?.message||consultations[mode]?.story;
 const currentCard=singingSelected?"Singing":mode==="photo"?"Talking Photo":"Classic";
 function rememberWords(){
  if(!order&&!choosing&&currentWords?.trim())setPreviousWords({card:currentCard,text:currentWords.trim()});
 }
 const prior=!order&&previousWords?.text&&(choosing||previousWords.card!==currentCard)?previousWords:null;
 const reference=prior?(prior.card+": "+prior.text).slice(0,2000):"";
 const assistantWords=order||choosing?"":currentWords?.trim()||"";
 const cardResume=selection?.card&&selection.card.id===shelfIds[shelfProduct]&&selection.card.product===shelfProduct
  ?resumeState(shelfProduct,{draft,words:assistantWords,editing,media:mediaChoice,photo,subject:photoSubject,consent,singing,previewed}):null;
 const assistantBrief=[reference,assistantWords?currentCard+": "+assistantWords:""].filter(Boolean).join("\n").slice(0,2000);
 function switchEditor(next){
  if(mode===next&&!order)return;
  setIncomingVoiceDraft(null);
  const restored=order?null:parked[next];
  if(order)setParked({});
  else if(mode)setParked({[mode]:{draft:storedDraft,media:mediaChoice,editing}});
  setDraft(restored?.draft||null);
  setMediaChoice(restored?.media||{});
  setEditing(!!restored?.editing);
  setReviewEditing(false);
 }
 function previous(){if(submitting||(singingSelected&&singing.attemptId&&!singing.job))return;rememberWords();if(singingSelected){if(singingView==="saved"){setSingingView("library");setViewingSinging(null);setDestination({id:"create-card",enterFromBelow:true});return;}if(singingView==="library"){setSingingSelected(false);setChoosing(true);setDestination({id:"create-with-ai"});return;}if(singing.job){setSingingView("library");setDestination({id:"create-card",enterFromBelow:true});return;}if(singing.step&&singing.step!=="choose"){setSinging(p=>({...p,step:singing.step==="song"?(singing.source==="photo"?"photo":"character"):"choose"}));setError("");setDestination({id:"create-card"});return;}setSingingSelected(false);setChoosing(true);setDestination({id:"create-with-ai"});return;}if(order){if(requestView==="status")setRequestView("summary");else if(requestView==="summary"){setRequestView("choices");setChoosing(true);}else{setDestination({id:"top"});return;}}else if(choosing){setDestination({id:"top"});return;}else if(complete){setComplete(false);}else if(classic){setReviewEditing(false);setChoosing(true);}else if(draft&&!editing){
   // Seed once when leaving review. A later remount must keep unfinished edits.
   if(creationStyle==="manual")setConsultations(old=>({...old,[mode]:{...old[mode],story:draft.message}}));
   setReviewEditing(false);setEditing(true);
  }else{setChoosing(true);}setError("");setDestination({id:"create-with-ai"});}
 function resumeRequest(){setRequestView("status");setError("");setDestination({id:"create-with-ai"});}
 function choose(next){switchEditor(next);if(order){setPreviousWords(null);sessionStorage.setItem(activeKey+":previous",JSON.stringify(order));setLastRequest(order);sessionStorage.removeItem(activeKey);sessionStorage.removeItem(attemptKey);attempt.current=null;setOrder(null);setJob(null);setDraft(null);setConsultations({});setPhoto(null);setConsent(false);storePhoto(null,false);setOrderReference("");setCustomerName("");setEditing(false);setReviewEditing(false);setRequestView("status");window.history.replaceState(null,"",window.location.pathname+window.location.search+"#create-with-ai");}setChoosing(false);setMode(next);setError("");setComplete(false);setDestination({id:"create-card",forwardOnly:true,enterFromBelow:true});}
 function chooseSinging(){setSingingView(savedSingingCards.length||savedPerformances().length?"library":"create");setViewingSinging(null);setSinging(p=>({...p,step:p.job||p.attemptId?"song":p.step||"choose"}));setSingingSelected(true);setChoosing(false);setComplete(false);setError("");setDestination({id:"create-card",forwardOnly:true,enterFromBelow:true});}
 function newSingingCard(){
  setShelfIds(previous=>({...previous,singing:crypto.randomUUID()}));
  setSingingCards(previous=>[...(singing.job?[singing]:[]),...previous].filter((card,index,all)=>all.findIndex(other=>other.job.jobId===card.job.jobId)===index));setViewingSinging(null);setSinging({step:"choose"});setSingingView("create");setPhoto(null);setConsent(false);storePhoto(null,false);setError("");setDestination({id:"create-card",enterFromBelow:true});
 }
 function viewSingingCard(card){setViewingSinging({...card,step:"song"});setSingingView("saved");setError("");setDestination({id:"create-card",enterFromBelow:true});}
 function cardChoices(){return <CardPathChoices mode={singingSelected?"singing":mode} onChoose={next=>next==="singing"?chooseSinging():choose(next)}/>;}
 function apply(plan){
  setDraft({...plan,photoVoice:storedDraft?.photoVoice,backgroundId:storedDraft?.backgroundId??(!classic&&mode!=='photo'&&creationStyle!=="manual"&&plan.backgroundId?backgroundFor(plan):flights[0].id),...mediaChoice,...(classic?{}:{backgroundEnabled:!!storedDraft?.backgroundEnabled,captionsEnabled:!!storedDraft?.captionsEnabled})});
  setEditing(false);setReviewEditing(false);setComplete(false);setError("");
  if(!classic)setDestination({id:"create-card",forwardOnly:true});
 }
 function selectMedia(next){
  const changed={};
  if(next.backgroundId!==draft.backgroundId)changed.backgroundId=next.backgroundId;
  if(next.musicId!==draft.musicId||next.tone!==draft.tone||next.musicEnabled!==draft.musicEnabled)
   Object.assign(changed,{musicId:next.musicId||'',tone:next.tone,musicEnabled:next.musicEnabled});
  setMediaChoice(previous=>({...previous,...changed}));
  if(!inline)setDraft(next);
  setComplete(false);
 }
 function update(key,value){setDraft(d=>({...d,...(key==="message"&&d.script===d.message?{script:value}:{}),[key]:value}));setComplete(false);}
 const photoInput=useRef(null),permissionInput=useRef(null);
 const checkoutPermission=directPhoto&&draft&&!editing&&!photoOver;
 const permissionField=<label className="simple-consent"><input ref={permissionInput} type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);storePhoto(photo,e.target.checked);}}/>{photoSubject==="pet"?"I have permission to use this pet photo and create an AI video.":"I have permission to use this photo and create an AI video of the person shown."}</label>;
 function selectPhoto(file){setError("");if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){setError("Choose a JPG, PNG or WebP photo up to 10 MB.");return;}setPhoto(file);if(directPhoto&&storedDraft)setDraft(d=>({...d,photoVoice:undefined}));setConsent(false);storePhoto(file,false);setComplete(false);}
 function review(){
  setError("");
  const showError=message=>{setError(message);setComplete(false);setDestination({id:"studio-review-error"});};
  if(!draft?.script?.trim()||!draft?.message?.trim())return showError("Add the words you’d like to send.");
  if(mode==="photo"&&photoRestoring)return showError("Restoring your saved portrait. Please try again in a moment.");
  if(mode==="photo"&&(!photo||!consent))return showError("Choose a portrait and confirm permission to use it.");
  if(detailsError)return showError(detailsError);
  if(photoOver)return showError("Shorten the spoken message to continue.");
  if(draft.script.length>(mode==="photo"?(photoSubject==="pet"?80:160):500))return showError(mode==="photo"?(photoSubject==="pet"?"Keep the pet message within 80 characters.":"Keep the spoken photo message within 160 characters."):"Keep the spoken message within 500 characters.");
  setReviewEditing(false);setComplete(true);setDestination({id:"message-preview",forwardOnly:true});return true;
 }
 async function createCard(){
  if(submitting||order)return;
  if(!productionApproved){setError("Review the final details and approve production before continuing.");return;}
  if(mode==="photo"&&(photoRestoring||!photo||!consent)){setError(photoRestoring?"Restoring your saved portrait. Please try again in a moment.":"Choose a portrait and confirm permission to use it.");setComplete(false);setDestination({id:"studio-review-error"});return;}
  setError("");setSubmitting(true);
  try{
   const body={mode,...(mode==="photo"?{backgroundEnabled:!!draft.backgroundEnabled,captionsEnabled:!!draft.captionsEnabled}:{}),tone:draft.tone,...(draft.musicId?{musicId:draft.musicId}:{}),backgroundId:backgroundFor(draft),...(draft.musicPreference?{musicPreference:draft.musicPreference}:{}),...(draft.visualPreference?{visualPreference:draft.visualPreference}:{}),musicEnabled:draft.musicEnabled,inputMode:"exact",customText:draft.script,finalMessage:draft.script,voiceMode:"manual",voiceStyle:draft.voiceStyle,photoSubject,photoConsent:consent,senderPhone:phone.trim(),senderName:sender.trim(),recipientName:recipient.trim(),card:{id:"pink-poppy",version:1,title:draft.title||"Just for you",message:draft.message}};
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
  <header className="simple-header"><BrandLogo/>{shelfEnabled?<MyCards base={apiBase} remote={remote} flush={shelf.flush} activeIds={Object.values(shelfIds)} openCard={openCard} pending={shelf.pending} onOpen={()=>{guide.current?.stop();document.querySelectorAll('.media-choices audio,.classic-preview audio').forEach(a=>{if(!a.paused)a.pause();});}}/>:<span>Something personal.</span>}<button type="button" className="simple-language-invite" onClick={beginGuided} aria-pressed={voiceActive}><LanguageCloud/><span>Speak your<br/> language</span></button></header>
  <main id="top" className="simple-main" tabIndex={-1}><PhoneHero onCreate={beginGuided} onCreateMyself={beginMyself}/>
   <section id="create-with-ai" className="simple-create" data-card-mode={singingSelected?"singing":mode||"quick"} aria-labelledby={showingChoices?"simple-create-title":undefined} aria-label={!showingChoices?"Create your card":undefined} tabIndex={-1}>
    <ConversationWindow enabled={assistantV1} open={assistantIntent} request={panelRequest} active={voiceActive} onClose={()=>{guide.current?.stop();setAssistantIntent(false);setVoiceEntry(false);}}>
    {assistantV1&&<OnlineAssistant compact textBusy={textBusy} intent={assistantIntent} mode={assistantIntent?'ai':'myself'} snapshot={assistantSnapshot} voiceActive={voiceActive} onEnable={enableOnlineGuide} onMyself={independentMode} onVoice={()=>enableOnlineGuide(true)} onStopVoice={()=>{guide.current?.stop();setVoiceEntry(false);}} onSuggestion={assistantSuggestion}/>}
    <div hidden={!assistantV1&&!voiceEntry} className={assistantV1?"conversation-content":"simple-confirmation"} aria-label="Your AI card guide">{!assistantV1&&<><h2>Let’s make something personal.</h2><p>Your AI guide will welcome you and help with each step. Allow your microphone to talk, or continue without voice.</p></>}<LiveConsultation resumeGreeting={assistantIntent&&cardResume?welcome(cardResume,assistantWords,navigator.language):''} compact={assistantV1} onTextBusy={setTextBusy} revision={toolRevision.current.value} ref={guide} guided  apiBase={apiBase} context={{manualNavigation:true,...(cardResume?{cardResume}:{}),previousCard:prior,story:reference?assistantBrief:assistantWords.slice(0,2000),originalStory:assistantBrief,music:consultations[mode]?.music||"",visual:consultations[mode]?.visual||"",entryGuide:true,photoSubject,mode:mode||"quick",modeSelected:singingSelected||!!mode&&!choosing,...(assistantV1?{product:assistantSnapshot.product,assistantVersion:1}:{}),greetingLanguage:"en",screen:assistantV1?{...assistantSnapshot,schemaVersion:1}:{stage:showingRequest?"order_status":choosing?"choose":complete?"preview_send":draft&&!editing?"message_review":"story",photo:!!photo,consent}}} onActiveChange={voiceActivity} onHandoff={voiceHandoff} onTranscript={rememberVoice} onPlan={receiveVoicePlan}/></div>
    </ConversationWindow>
    <div className="simple-step-back"><button type="button" className="text-button" onClick={previous} disabled={submitting||(singingSelected&&!!singing.attemptId&&!singing.job)} aria-label="Back" title="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></button></div>
    {(!classic||choosing||order)&&<nav className="simple-steps" aria-label="Card creation progress"><ol>{(["Choose your card","Tell your story","Review your message",order?"Preview & send":"Confirm production"]).map((label,index)=><li key={label} aria-current={index===(singingSelected?1:order?(requestView==="status"?3:requestView==="summary"?2:0):choosing?0:(!draft||editing)?1:2)?"step":undefined}><span>{index+1}</span>{label}</li>)}</ol></nav>}
    {order&&!showingRequest&&<aside className="simple-confirmation" aria-label="Saved request navigation"><p>Your submitted request is saved. Going back does not change it or send another card.</p><button type="button" className="text-button" onClick={resumeRequest}>Return to preview & send ↗</button>{requestView==="choices"&&<p>Choose a card below to start a new message. You can return to your saved request.</p>}</aside>}
    {!order&&lastRequest&&<aside className="simple-confirmation" aria-label="Previous saved request"><button type="button" className="text-button" onClick={()=>{sessionStorage.setItem(activeKey,JSON.stringify(lastRequest));setOrder(lastRequest);setJob(null);resumeRequest();}}>Return to saved request ↗</button></aside>}
    {order&&requestView==="summary"&&<section className="simple-review" aria-label="Submitted request"><h2>Your submitted request</h2><p>Request reference: {order.orderId.slice(-8)}{job?.orderReference&&" · Order: "+job.orderReference}</p>{(job?.senderReview?.card||job?.card)&&<><h3>{(job.senderReview?.card||job.card).title}</h3><p className="simple-written-message">{(job.senderReview?.card||job.card).message}</p></>}<p>This request is already submitted. Review or edit the finished card in Preview & send when production is complete.</p><button type="button" className="text-button" onClick={()=>{setRequestView("choices");setChoosing(true);setDestination({id:"create-with-ai"});}}>Start a new message</button></section>}
    {showingChoices&&<div className="simple-section-heading"><p>STEP 1 / CHOOSE YOUR CARD</p><h2 id="simple-create-title">One story. Three ways to tell it.</h2><span>You bring the feeling. We help bring it to life.</span></div>}
    {showingChoices&&cardChoices()}
    {shelfProduct&&<p className="shelf-note" role={shelf.failed?'alert':undefined}>{shelf.notice||(account?'This card saves to your account.':'Drafts and photos save to My Cards in this browser.')}</p>}
    {singingSelected&&!showingRequest&&<SingingDesign onLyricsStep={setLyricsStep} prior={prior} allowKpopCheckout={allowKpopCheckout} value={singingView==="library"?{step:"library"}:singingView==="saved"?viewingSinging:singing} savedCards={savedSingingCards} onNew={newSingingCard} onView={viewSingingCard} onResume={!singing.job&&singing.lyrics?()=>{setSingingView("create");setDestination({id:"create-card",enterFromBelow:true});}:undefined} onChange={next=>{if(singingView==="saved")setViewingSinging(next);else {
      if(next.photoSubject!==singing.photoSubject){
       setPhoto(null);setConsent(false);storePhoto(null,false);setPhotoRestoring(false);
      }
      setSinging(next);
     }if(next.step!==singing.step){setError("");setDestination({id:"create-card",enterFromBelow:true});}}} photo={photo} photoUrl={photoUrl} consent={consent} onPhoto={selectPhoto} onConsent={checked=>{setConsent(checked);storePhoto(photo,checked);}} restoring={photoRestoring} notice={photoNotice} error={error} apiBase={apiBase} reviewToken={reviewToken} onStageChange={singingView==="create"?()=>setDestination({id:"create-card",enterFromBelow:true}):undefined}/>}
    {!singingSelected&&mode&&!choosing&&!order&&<div className="simple-making" data-classic-scroll={classic||undefined} id="create-card" tabIndex={-1} role="region" aria-label={mode==="photo"?"Create your talking photo":"Create your message video"}>
     <div className="simple-mode-line"><span>{mode==="photo"?"TALKING PHOTO":"CLASSIC MESSAGE"}</span><p>{classic?"Message · Music · Background · Preview":(!draft||editing)?"Step 2 / Tell your story":"Step 3 / Review your message"}</p></div>
     {mode==="photo"&&<fieldset className="simple-photo-subject"><legend>Who will speak?</legend>{["person","pet"].map(value=><button type="button" key={value} aria-pressed={photoSubject===value} onClick={()=>{if(value===photoSubject)return;setPhotoSubject(value);setConsent(false);storePhoto(photo,false);setComplete(false);}}>{value==="person"?"Person":"Pet"}</button>)}</fieldset>}
     {mode==="photo"&&(!draft||editing||!photo||directPhoto||!consent)&&<div className="simple-photo-upload">
      {photoRestoring&&<p role="status">Restoring your saved portrait…</p>}{photoNotice&&<p role="status">{photoNotice}</p>}{photoUrl&&<img src={photoUrl} alt="Your selected portrait"/>}
      <div><label htmlFor="simple-photo" className="simple-upload-label">{photoSubject==="pet"?(photo?"Change your pet photo":"Add your pet photo"):(photo?"Change your portrait":"Add your portrait")}</label><input id="simple-photo" ref={photoInput} className="simple-portrait-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>selectPhoto(e.target.files?.[0])}/><p>{photoSubject==="pet"?"One dog or cat with a clearly visible face. Short messages up to 80 characters · AI-generated voice. Review the voice in your finished card. Other animals are not verified.":"One person, facing the camera."} JPG, PNG or WebP · Up to 10 MB.</p>{!checkoutPermission&&permissionField}</div>
     </div>}
     {voiceNotes!==null&&<div className="simple-confirmation">
      <label className="field">Unfinished voice notes<textarea dir="auto" rows={3} value={voiceNotes} onChange={e=>setVoiceNotes(e.target.value)}/></label>
      <p>These notes are separate from your card. Copy any words you want to keep.</p>
      <button type="button" className="text-button" onClick={()=>setVoiceNotes(null)}>Dismiss voice notes</button>
     </div>}
     {(!storedDraft||editing)&&<CardConcierge prior={prior} ref={messageEditor} key={mode+":"+voiceHandoffVersion} apiBase={apiBase} mode={mode} photoSubject={photoSubject} onApply={apply} simple scrollClassic={classic} incomingVoiceDraft={incomingVoiceDraft?.mode===mode?incomingVoiceDraft:null} initialPlan={editing?draft:null} initialState={consultations[mode]} selfDirected={creationStyle==="manual"} followParentMode={assistantV1} voiceManaged={true} onStateChange={state=>{
      if(classic&&state.story!==consultations.quick?.story)setComplete(false);
      setConsultations(previous=>({...previous,[mode]:state}));
     }}/>}

     {draft&&editing&&<button type="button" data-assistant-review="updated" className="primary-button simple-resume-review" onClick={()=>messageEditor.current?.review()}>Review updated wording ↗</button>}
     {draft&&!editing&&<section className="simple-review" aria-label={inline?"Card settings":undefined} aria-labelledby={inline?undefined:"simple-review-title"}>
      {!inline&&<><div className="simple-review-top"><div><span className="simple-kicker">YOUR PERSONAL MESSAGE</span><h2 id="simple-review-title">A little more you.</h2><p>Read your message and preview the music and background.</p></div><button type="button" className="simple-edit-toggle" aria-expanded={reviewEditing} aria-controls="message-review-content" onClick={()=>setReviewEditing(value=>!value)}>{reviewEditing?"Done":"Edit"}</button></div>
      <div className="simple-review-grid" style={classic?{gridTemplateColumns:"minmax(0,1fr)"}:undefined} id="message-review-content"><div>{reviewEditing?<>
       <label className="field">Message inside your card<textarea rows={4} maxLength={1500} value={draft.message} onChange={e=>update("message",e.target.value)}/></label>
       <VoiceInput apiBase={apiBase} value={draft.message} onChange={v=>update("message",v)} label="Speak your card message"/>
       <details className="simple-script"><summary>Edit the words spoken in your video</summary><label className="field">Your message<textarea ref={scriptField} rows={4} maxLength={2000} value={draft.script} onChange={e=>update("script",e.target.value)}/></label><VoiceInput maxLength={2000} recordingLimit={photoSubject==="pet"?10:17} apiBase={apiBase} value={draft.script} onChange={v=>update("script",v)} label="Speak your video script"/></details>
       <p className="simple-help">The written message and spoken script can be different. Once you edit the script separately, it stays independent.</p></>:<div className="simple-message-reading"><span className="simple-kicker">Message inside your card</span><p className="simple-written-message" role="region" aria-label="Message inside your card">{draft.message}</p>{draft.script!==draft.message&&<details className="simple-script"><summary>Words spoken in your video</summary><p className="simple-written-message">{draft.script}</p></details>}</div>}
      {mode==="photo"&&<PhotoTime apiBase={apiBase} value={draft.script||""} subject={photoSubject} onEdit={()=>{
       setReviewEditing(true);requestAnimationFrame(()=>{const el=scriptField.current;if(el){el.closest("details").open=true;el.focus();}});
      }} onApply={v=>update(draft.message===draft.script?"message":"script",v)}/>}
      </div>{!classic&&<aside className="simple-atmosphere">{directPhoto&&photoSubject==="person"&&<VoiceChoice value={draft.photoVoice} onChange={v=>update("photoVoice",v)}/>}<span className="simple-kicker">THE FEELING</span><h3>{musicFor(draft).name}</h3><p>{draft.musicReason}</p><MediaChoices talkingPhoto readOnly={!reviewEditing&&creationStyle!=="manual"} plan={draft} onChange={selectMedia}/>
       {directPhoto?<section className="photo-order" aria-label="Your Talking Photo">
        {photoUrl&&<img src={photoUrl} alt="Photo selected for your video"/>}
        <div className="shelf-options"><button type="button" onClick={showShelf}>Save to My Cards</button></div>
        {photoOver?<p role="alert">Shorten the spoken message above before checkout.</p>:<PhotoPurchase apiBase={apiBase} plan={draft} file={photo} consent={consent} subject={photoSubject} photoInput={photoInput} permissionInput={permissionInput}>{permissionField}</PhotoPurchase>}
       </section>:<><PhotoPreview photoUrl={photoUrl} plan={draft}/><button type="button" data-assistant-continue-details="true" className="text-button" onClick={()=>setDestination({id:"card-request-details",enterFromBelow:true})}>Continue to details ↗</button></>}</aside>}</div></>}
      {classic&&<>
       <MediaChoices classic plan={draft} onChange={selectMedia}/>
       <ClassicPreview onPlayed={()=>{setPlayed(previewKey);setPlayingKey(previewKey);}} onStopped={()=>setPlayingKey("")} plan={draft} checkoutApi={directClassic?apiBase:null}/>
       {directClassic&&previewed&&<div className="shelf-options">
        <button type="button" onClick={()=>document.querySelector('.card-concierge, #message-review-content, .simple-atmosphere')?.scrollIntoView({block:'center'})}>Edit card</button>
        <button type="button" onClick={showShelf}>Save to My Cards</button>
       </div>}
       {!directClassic&&<h3 className="classic-details-title">Request details</h3>}
      </>}

      {!directClassic&&!directPhoto&&<>
      <div id="card-request-details" tabIndex={-1}>
      {externalOrder&&<div className="simple-delivery"><div><label className="field">Order number<input data-assistant-order="true" maxLength={100} aria-describedby="order-number-hint" value={orderReference} onChange={e=>setOrderReference(e.target.value)} placeholder="Order number"/></label><p id="order-number-hint">Enter the number from your order confirmation or receipt.</p></div><label className="field">Name on your order<input maxLength={100} value={customerName} onChange={e=>setCustomerName(e.target.value)}/></label><p>The store will check your order before starting production. No payment is taken here.</p></div>}
      <div className="simple-delivery"><label className="field">From<input maxLength={100} value={sender} onChange={e=>setSender(e.target.value)} placeholder="Your name"/></label><label className="field">To<input maxLength={100} value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="Their name"/></label><div><label className="field">Your email<input type="email" autoComplete="email" aria-describedby="delivery-email-hint" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><p id="delivery-email-hint">Your contact email for this request. Choose the delivery email after reviewing your finished card.</p></div><div><label className="field">Phone number (optional)<input type="tel" autoComplete="tel" maxLength={40} aria-describedby="contact-phone-hint" value={phone} onChange={e=>{setPhone(e.target.value);setComplete(false);}} placeholder="+1 555 123 4567"/></label><p id="contact-phone-hint">For order-related contact only. Card links are sent by email; SMS delivery is not available.</p></div></div>
      </div>
      <div id="production-review-action" tabIndex={-1} className="simple-review-bottom"><p>A private link, ready to share.<br/><small>Review your words and request details. You will see the finished card before sending it.</small></p><button data-assistant-review="production" type="button" className="primary-button" disabled={submitting} onClick={review}>Review production details <span aria-hidden="true">↗</span></button></div>
      {complete&&<div className="simple-confirmation" id="message-preview" tabIndex={-1} role="status" aria-label="Message preview"><strong>Your final production details.</strong>{photoUrl&&mode==="photo"&&<img className="production-portrait" src={photoUrl} alt="Portrait for this production"/>}<p>{recipient?"For "+recipient:"For someone special"}{sender?" · From "+sender:""}</p><blockquote>{draft.message}</blockquote><p>{mode==="photo"?"Talking photo":"Classic message"} · {draft.musicEnabled?"With music":"Voice only"} · {classic||draft.captionsEnabled?'Subtitles':'No subtitles'}</p><p>Music: {draft.musicEnabled?musicFor(draft).name:"No background music"} · Background: {!classic&&!draft.backgroundEnabled?'Off':backgrounds[backgroundFor(draft)].name}</p>{phone.trim()&&<p>Contact phone: {phone.trim()} · Email delivery only</p>}<p>Contact email: {email}. {order?"Your creation request has been saved.":externalOrder?"Your approval confirms these production details. The store also verifies your order before starting paid production. Delivery still requires your separate approval.":"Paid video production starts only after you approve these final details."}</p><p>Voice: {mode==="photo"&&photoSubject==="pet"?"AI-generated pet voice (voice style selection does not apply)":(draft.voiceStyle||"female_soft").replaceAll("_"," ")}</p>{draft.script!==draft.message&&<><p>Exact spoken words and subtitles:</p><blockquote>{draft.script}</blockquote></>}<ProductionApproval approved={productionApproved} onChange={yes=>setApprovedProduction(yes?productionSnapshot:"")}/><button data-assistant-production={externalOrder?"request":"create"} type="button" className="primary-button" disabled={submitting||!!order||!productionApproved} onClick={createCard}>{submitting?(externalOrder?"Saving your request…":"Starting your card…"):order?(externalOrder?"Request submitted":"Your card is being prepared"):externalOrder?"Approve & request production":"Approve & create video"}</button></div>}
      </>}
     </section>}
     {error&&<p className="simple-error" id="studio-review-error" tabIndex={-1} role="alert">{error}</p>}
    </div>}
    {showingRequest&&error&&<p className="simple-error" role="alert">{error}</p>}
    {showingRequest&&<section className="simple-confirmation simple-review" aria-label="Card generation status"><h2>{externalOrder&&!job?"Checking your request.":job?.intakeStatus==="pending"?"Your request is saved.":job?.intakeStatus==="rejected"?"Please contact the store.":job?.status==="completed"?"Your finished card is ready to review.":job?.needsHelp?"Your card needs our attention.":"Your card is being prepared."}</h2>{externalOrder&&<p><a href={"/card-studio#request="+encodeURIComponent(order.orderId)+"&access="+encodeURIComponent(order.accessToken)} target="_blank" rel="noreferrer">Your private request status link</a><br/><small>Keep this link private. Save it to check this request from another device.</small></p>}<p>Request reference: {order.orderId.slice(-8)}{job?.orderReference&&" · Order: "+job.orderReference}</p><p>{externalOrder&&!job?"Checking whether the store has reviewed your order. Production starts only after approval.":job?.intakeStatus==="pending"?"The store will check your order before starting your card. Nothing has been charged here.":job?.intakeStatus==="rejected"?(job.rejectionReason||"Please contact the store about your order."):job?.emailSent?"Your finished card has been emailed.":job?.status==="completed"?(job?.senderReview?.required?"Review the finished card below. No card email is sent until you confirm and send.":"Your video is ready. Email delivery is pending; do not generate it again."):"Preparing your voice, music, video and subtitles. You can return to this tab to check progress."}</p><ProductionProgress hasStatusLink={externalOrder} status={job?.intakeStatus==="rejected"?"rejected":job?.status} step={job?.step} pendingReview={job?.intakeStatus==="pending"}/>{job?.senderReview?.ready?<SenderCardReview key={job.senderReview.revision+":"+job.senderReview.jobId} apiBase={apiBase} order={order} status={job} onRefresh={()=>setPollRetry(value=>value+1)}/>:<>{job?.videoUrl&&<video controls playsInline preload="metadata" src={new URL(job.videoUrl,apiBase.startsWith("http")?apiBase:"https://digital-message-card-server.onrender.com").href} aria-label="Your generated card video" style={{width:"100%",maxHeight:"65vh"}}/>}{job?.cardUrl&&<a className="primary-button" href={job.cardUrl} target="_blank" rel="noreferrer">Open your finished card ↗</a>}</>}{(!job||error||job.status!=="completed")&&<button type="button" className="text-button" onClick={()=>setPollRetry(v=>v+1)}>Check again</button>}</section>}
   </section>
  </main><footer className="simple-footer"><BrandLogo/><p>Your words. A little closer.</p></footer>

 </div>;
}
