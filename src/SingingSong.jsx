import {leaveForCheckout} from './studioStartup';
import {performer} from './SingingLibrary';
import VoiceInput from './VoiceInput';
import React,{useEffect,useRef,useState} from 'react';
import ProductionApproval from './ProductionApproval';
import ProductionProgress from './ProductionProgress';
import songs from './singing-songs.json';
const steps={waiting:'Your song is queued.',creating_song:'Composing your song…',animating_singer:'Bringing your singer to life…',finishing_card:'Adding the finishing touches…',ready:'Your singing card is ready.'};
export default function SingingSong({onLyricsStep,prior,value,allowKpopCheckout=false,onChange,photo,consent,apiBase,reviewToken,generationEnabled=false,onStageChange,photoUrl}){
 const [offer,setOffer]=useState(null);
 const artist=performer(value);
 const eligible=(allowKpopCheckout&&!!artist||!!photo&&!!consent&&value.source==='photo')&&!reviewToken&&!generationEnabled&&!value.job;
 const checkout=eligible&&(!artist||offer?.character===true)&&offer?.enabled===true&&offer.currency==='usd'&&Number.isInteger(offer.amount)&&offer.amount>0;
 useEffect(()=>{
  if(!eligible||!apiBase){setOffer(null);return;}
  const controller=new AbortController();
  Promise.resolve(fetch(apiBase+'/singing-checkout',{cache:'no-store',signal:controller.signal}))
   .then(r=>r.ok?r.json():null).then(data=>{if(!controller.signal.aborted)setOffer(data);})
   .catch(()=>{if(!controller.signal.aborted)setOffer(null);});
  return ()=>controller.abort();
 },[eligible,apiBase]);
 const paymentAttempt=useRef(null);
 async function buy(){
  if(!checkout||blockedReason||submitting.current||job)return;
  submitting.current=true;setBusy(true);setError('');
  try{
   if(paymentAttempt.current?.snapshot!==productionSnapshot||paymentAttempt.current?.photo!==photo)
    paymentAttempt.current={snapshot:productionSnapshot,photo,id:crypto.randomUUID()};
   const data=new FormData();
   for(const [key,item] of Object.entries({flow:'singing',type:'singing',source:value.source,...(value.photoSubject==='pet'?{photoSubject:'pet'}:{}),gender:value.gender,...(artist?{singerId:artist.id}:{}),
    songId:value.songId,lyrics:value.lyrics,lyricsConsent:value.lyricsConsent,photoConsent:consent,
    requestId:paymentAttempt.current.id,productionApproved,productionApprovalVersion:1}))data.set(key,String(item));
   if(!artist)data.set('photo',photo);
   const response=await fetch(apiBase+'/create-checkout-session',{method:'POST',body:data,signal:AbortSignal.timeout(45000)});
   const result=await response.json();
   if(!response.ok){
    if(result.error?.includes('checkout expired'))paymentAttempt.current=null;
    throw Error(result.error||'Checkout unavailable. Please try again.');
   }
   if(new URL(result.url).origin!=='https://checkout.stripe.com')throw Error('Could not verify checkout.');
   leaveForCheckout(result.url);
  }catch(e){setError(e.message);submitting.current=false;setBusy(false);}
 }
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState(null),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const back=e=>{if(e.persisted){submitting.current=false;setBusy(false);}};
  window.addEventListener('pageshow',back);
  return ()=>window.removeEventListener('pageshow',back);
 },[]);
 const [path,setPath]=useState(value.lyrics?'manual':''),[listening,setListening]=useState(false);
 const [proposal,setProposal]=useState(null),[editingDraft,setEditingDraft]=useState(false);
 const words=useRef(null);
 const lyricStory=value.lyricStory||'';
 const [writing,setWriting]=useState(false),[lyricNotice,setLyricNotice]=useState('');
 const lyricRequest=useRef(0),lyricController=useRef(null);
 useEffect(()=>()=>{lyricRequest.current++;lyricController.current?.abort();},[]);
 function cancelLyrics(){lyricRequest.current++;lyricController.current?.abort();lyricController.current=null;setWriting(false);setLyricNotice('Writing cancelled. Your words have been kept.');}
 const change=useRef(onChange);change.current=onChange;
 const latest=useRef(value);latest.current=value;
 const submitting=useRef(false);
 const attempt=useRef(value.attemptId||'');
 const [approvedSnapshot,setApprovedSnapshot]=useState("");
 const productionSnapshot=JSON.stringify({source:value.source,...(value.photoSubject==='pet'?{photoSubject:'pet'}:{}),gender:value.gender,...(artist?{singerId:artist.id}:{}),songId:value.songId,lyrics:value.lyrics,lyricsConsent:value.lyricsConsent,photo:photo?[photo.name,photo.size,photo.lastModified]:null,consent});
 const productionApproved=approvedSnapshot===productionSnapshot;
 React.useLayoutEffect(()=>setApprovedSnapshot(""),[productionSnapshot,photo?.name,checkout]);
 const job=value.job,locked=busy||!!value.attemptId;
 const lyricText=(value.lyrics||'').replace(/\r\n?/g,'\n').trim(),lyricLines=lyricText?lyricText.split('\n').length:0;
 const context=JSON.stringify([value.lyrics||'',lyricStory,value.songId]);
 const suggestion=proposal?.context===context;
 const assisted=path==='ai' && (!proposal || suggestion);
 const previousLyrics=useRef(value.lyrics);
 useEffect(()=>{
  if(previousLyrics.current!==value.lyrics && value.lyrics){
   setPath('manual');setProposal(null);
  }
  previousLyrics.current=value.lyrics;
 },[value.lyrics]);
 const manualOpen=!assisted&&(path==='manual'||!!value.lyrics);
 const lyricsStep=!value.songId?'':assisted?(writing?'writing':suggestion?'review':lyricStory.trim()?'generate':'story'):manualOpen?'manual':'choose';
 useEffect(()=>{onLyricsStep?.(lyricsStep);return ()=>onLyricsStep?.('');},[lyricsStep,onLyricsStep]);
 const paths=useRef(null);
 function chooseStyle(song){
  setProposal(null);setLyricNotice('');
  update({songId:song.id,lyricsConsent:false});
  requestAnimationFrame(()=>paths.current?.scrollIntoView?.({block:'nearest',behavior:'smooth'}));
 }
 const validLyrics=text=>typeof text==='string'&&text.trim()&&text.length<=180&&text.split('\n').length<=6;
 function manual(){
  if(writing)cancelLyrics();
  else setLyricNotice('');
  setPath('manual');setListening(false);words.current?.focus();
  setProposal(null);
 }
 function storyChanged(lyricStory){
  setProposal(null);setLyricNotice('');update({lyricStory});
 }
 function acceptLyrics(){
  if(!suggestion||locked||writing||listening||!validLyrics(proposal.text))return;
  update({lyrics:proposal.text.trim(),lyricsConsent:false});
  setApprovedSnapshot('');setProposal(null);setPath('manual');
  setLyricNotice('AI lyrics added. Review and edit them before creating your video.');
  words.current?.focus();
 }
 async function writeLyrics(){
  if(!lyricStory.trim()||!value.songId||lyricController.current||locked||listening)return;const controller=new AbortController();lyricController.current=controller;const timeout=setTimeout(()=>controller.abort(),45000);const request=++lyricRequest.current,original=value.lyrics||'';setWriting(true);setLyricNotice('');
  try{
   const response=await fetch(apiBase+'/card-concierge',{signal:controller.signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product:'singing',mode:'quick',story:lyricStory.trim(),...(suggestion?{history:[{role:'assistant',content:proposal.text},{role:'user',content:'Try a different chorus for the same story. Keep its language, names and meaning.'}]}:{}),music:songs.find(song=>song.id===value.songId)?.description||''})});
   const result=await response.json();if(request!==lyricRequest.current)return;if(!response.ok)throw Error(result.error||'Lyrics could not be prepared. Please try again.');
   if(result.plan?.stage==='clarify'){setLyricNotice(result.plan.question);return;}
   const text=result.plan?.message;if(!validLyrics(text))throw Error('Please try a shorter lyric draft.');
   if(latest.current.job||latest.current.attemptId||(latest.current.lyrics||'')!==original){setLyricNotice('Your lyrics changed while AI was writing. Your edits have been kept; try again to update them.');return;}
   setProposal({context,text});setEditingDraft(false);
  }catch(error){if(request===lyricRequest.current)setLyricNotice(error.name==='AbortError'?'Writing took too long. Your words are kept; please try again.':error.message);}finally{clearTimeout(timeout);if(request===lyricRequest.current){lyricController.current=null;setWriting(false);}}
 }
 useEffect(()=>{if(job&&status?.status==='completed'&&job.status!=='completed')change.current({...latest.current,job:{...job,status:'completed',videoUrl:status.videoUrl}});},[job?.jobId,job?.status,status?.status,status?.videoUrl]);
 const shownStage=useRef(''),stageCallback=useRef(onStageChange);stageCallback.current=onStageChange;
 useEffect(()=>{if(!job||!status)return;const stage=job.jobId+':'+(status.status==='completed'?'ready':'progress');if(shownStage.current!==stage){shownStage.current=stage;stageCallback.current?.();}},[job?.jobId,status?.status]);
 const blockedReason=!checkout&&(!generationEnabled||!reviewToken)?'Your lyrics stay saved. Singing video creation is not open yet.':listening?'Finish dictating your story first.':assisted&&suggestion?'Use the suggestion or choose Write my own lyrics to keep your words.':writing?'Finish or cancel the lyric draft before creating your video.':busy?'Starting your saved request…':!value.songId?'Choose a song style above.':!lyricText?'Add your lyrics above.':lyricText.length>180||lyricLines>6?'Keep your lyrics within 180 characters and 6 lines.':!value.lyricsConsent?'Check the lyrics permission box above to enable video creation.':value.source==='photo'&&(!photo||!consent)?'Return to your photo and confirm permission.':!productionApproved?'Review your final details and approve paid production below.':'';
 useEffect(()=>{if(!job)return;let stopped=false,timer,controller;async function poll(){controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);try{const r=await fetch(apiBase+'/singing-videos/'+encodeURIComponent(job.jobId),{headers:{Authorization:'Bearer '+job.accessToken},cache:'no-store',signal:controller.signal});const data=await r.json();if(!r.ok)throw Error(data.error||'Could not check your video.');if(stopped)return;setStatus(data);setError('');if(!['completed','error','interrupted'].includes(data.status))timer=setTimeout(poll,5000);}catch{if(!stopped)setError('Your request is saved. Check again; do not start another video.');}finally{clearTimeout(timeout);}}poll();return()=>{stopped=true;clearTimeout(timer);controller?.abort();};},[apiBase,job?.jobId,job?.accessToken,retry]);
 function update(patch){attempt.current='';onChange({...value,...patch,attemptId:null});}
 async function recover(){
  if(!reviewToken||submitting.current)return;
  submitting.current=true;setBusy(true);setError('');
  try{const r=await fetch(apiBase+'/singing-videos/'+encodeURIComponent(job.jobId)+'/recover-accepted',{method:'POST',headers:{Authorization:'Bearer '+reviewToken}});const data=await r.json();if(!r.ok)throw Error(data.error||'Could not resume checking your video.');setStatus({status:'processing',step:'animating_singer'});setRetry(n=>n+1);}catch(e){setError(e.message);}finally{submitting.current=false;setBusy(false);}
 }
 async function generate(){
  if(!generationEnabled||submitting.current||lyricController.current||job||!productionApproved)return;
  if(!reviewToken){setError('Video creation is currently a private test. Open your review link to continue. Public payment is closed.');return;}
  if(value.source==='photo'&&(!photo||!consent)){setError('Return to your portrait and confirm permission.');return;}
  submitting.current=true;setBusy(true);setError('');
  const requestId=attempt.current||crypto.randomUUID();attempt.current=requestId;onChange({...value,attemptId:requestId});
  const data=new FormData();for(const [key,item] of Object.entries({source:value.source,...(value.photoSubject==='pet'?{photoSubject:'pet'}:{}),gender:value.gender,...(artist?{singerId:artist.id}:{}),songId:value.songId,lyrics:value.lyrics,lyricsConsent:String(!!value.lyricsConsent),photoConsent:String(!!consent),productionApproved:String(productionApproved),productionApprovalVersion:"1",requestId}))data.set(key,item);
  if(value.source==='photo')data.set('photo',photo);
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),45000);
  try{const r=await fetch(apiBase+'/singing-videos',{method:'POST',headers:{Authorization:'Bearer '+reviewToken},body:data,signal:controller.signal});const result=await r.json();if(!r.ok){if([400,403,429].includes(r.status)){attempt.current='';change.current({...latest.current,attemptId:null});}throw Error(result.error||'Could not start your singing video.');}change.current({...latest.current,attemptId:requestId,job:{jobId:result.jobId,accessToken:result.accessToken}});setStatus(result);}
  catch(e){setError(e.name==='AbortError'?'The response took too long. Retry the same request to check it safely.':e.message);}finally{clearTimeout(timeout);submitting.current=false;setBusy(false);}
 }
 if(job)return <div className="singing-song"><h3>Your little performance.</h3><p>This production is saved. Changing the photo, singer, lyrics or music requires a new production with an additional cost.</p><p role="status">{status?steps[status.step]||'Checking your saved video…':'Checking your saved video…'}</p><ProductionProgress status={status?.status} step={status?.step} singing/>{['error','interrupted'].includes(status?.status)&&<p role="alert">{status.error}</p>}{status?.status==='completed'&&status.videoUrl&&<><video className="singing-finished-video" src={status.videoUrl} controls playsInline preload="metadata"/><a className="simple-button singing-open-video" href={status.videoUrl} target="_blank" rel="noopener noreferrer">Open my finished video</a></>}{['error','interrupted'].includes(status?.status)&&status?.diagnostic?.video==='accepted'&&reviewToken&&<button className="simple-button singing-recover-video" disabled={busy} type="button" onClick={recover}>{busy?'Checking your saved video…':'Continue my saved video'}</button>}{error&&<p role="alert">{error}</p>}{!(status?.status==='completed'&&status.videoUrl)&&<button type="button" className="simple-button singing-check-status" disabled={busy} onClick={()=>setRetry(n=>n+1)}>Check again</button>}</div>;
 return <div className="singing-song">
  {artist&&<div className="singing-star"><img alt={artist.name} src={artist.portrait}/><span>Your {artist.group} singer<strong>{artist.name}</strong></span></div>}
  {generationEnabled&&<p role="status">Private singing test · Uses the remaining approved test budget. An identical finished video is reused at no new generation cost.</p>}
  {!generationEnabled&&!checkout&&<p role="status">Choose your singer and personalize your lyrics. Video creation is not open yet.</p>}
  <div className="singing-song-options" role="group" aria-label="Choose your song">{songs.map(song=><button key={song.id} type="button" aria-pressed={value.songId===song.id} disabled={locked||writing} onClick={()=>chooseStyle(song)}><strong>{song.name}</strong><small>{song.description}</small></button>)}</div>
  <div ref={paths} hidden={!value.songId}>
  <h3>How would you like to write your lyrics?</h3>
  <div className="lyric-paths" role="group" aria-label="How would you like to write your lyrics?">
   <button type="button" disabled={locked} data-lyrics-manual aria-pressed={manualOpen} onClick={manual}>Write my own lyrics</button>
   <button type="button" disabled={locked} aria-pressed={assisted} data-lyrics-help onClick={()=>{if(assisted)return;setProposal(null);setPath('ai');setLyricNotice('')}}>Create lyrics with AI</button>
  </div>
  </div>
  {assisted&&<section className="lyric-workshop" aria-label="AI lyric writer">
   <label htmlFor="lyric-story">Who is it for, and what would you like to say?</label>
   <textarea id="lyric-story" dir="auto" rows={3} maxLength={2000} value={lyricStory} disabled={locked||writing} onChange={e=>storyChanged(e.target.value)} placeholder="A birthday song for my wife. We’ve shared 30 years of morning walks…"/>
   {!locked&&!writing&&<VoiceInput apiBase={apiBase} value={lyricStory} maxLength={2000} label="Dictate your story" onBusyChange={setListening} onChange={storyChanged}/>}
   {prior&&!lyricStory.trim()&&<button className="text-button" type="button" disabled={locked||writing}
    data-reuse-story onClick={()=>storyChanged(prior.text)}>Use my {prior.card} words as the story</button>}
   <p className="singing-preview-note">Type or speak in your language. Include a name, a memory or a wish.</p>
   {lyricNotice&&<p role="status">{lyricNotice}</p>}
   {suggestion&&<div className="lyric-proposal">
    {editingDraft?<><label htmlFor="lyric-proposal">Edit the AI draft</label>
     <textarea id="lyric-proposal" dir="auto" rows={6} maxLength={180} value={proposal.text} disabled={writing||locked} onChange={e=>setProposal({...proposal,text:e.target.value})}/></>:
     <><strong>Suggested lyrics</strong><p dir="auto">{proposal.text}</p></>}
    <small>{proposal.text.length} / 180 characters · {proposal.text.split('\n').length} / 6 lines</small>
    <button type="button" className="simple-button" disabled={locked||writing||listening||!validLyrics(proposal.text)} data-use-lyrics onClick={acceptLyrics}>Use these lyrics</button>
    {!editingDraft&&<button type="button" className="text-button" disabled={locked||writing} onClick={()=>setEditingDraft(true)}>Edit myself</button>}
   </div>}
   <button type="button" className={suggestion?'text-button':'simple-button'} disabled={locked||writing||listening||!lyricStory.trim()} data-generate-lyrics onClick={writeLyrics}>{writing?'Writing your lyrics…':suggestion?'Try again':'Generate lyrics'}</button>
   {writing&&<button type="button" className="text-button" onClick={cancelLyrics}>Cancel lyric draft</button>}
  </section>}
  {!assisted&&lyricNotice&&<p role="status">{lyricNotice}</p>}
  <div hidden={!manualOpen}>
  <label htmlFor="singing-lyrics">Your lyrics</label><textarea aria-describedby="singing-lyrics-limit" ref={words} id="singing-lyrics" value={value.lyrics||''} maxLength={180} rows={5} disabled={locked} onChange={e=>{setPath('manual');update({lyrics:e.target.value,lyricsConsent:false})}}/>
  <p id="singing-lyrics-limit" className="singing-preview-note">{lyricText.length} / 180 characters · {lyricLines} / 6 lines. A short chorus works best.</p>
  </div>
  <div hidden={!manualOpen||!lyricText}>
  <p className="singing-preview-note">Your lyrics, with an AI singing voice.{value.photoSubject==='pet'?' Your pet will sing with the voice you select.':!artist&&' Your photo does not clone your voice.'}</p>
  <label className="singing-permission"><input type="checkbox" checked={!!value.lyricsConsent} disabled={locked} onChange={e=>update({lyricsConsent:e.target.checked})}/>These are my own lyrics, or I have permission to use them.</label>
  {checkout&&!artist&&<fieldset disabled={locked||writing}><legend>AI singing voice</legend>
   {['Male','Female'].map(gender=><label key={gender} className="singing-permission"><input type="radio" name="vocal" checked={value.gender===gender} onChange={()=>update({gender})}/>{gender}</label>)}
   <p>After payment, ElevenLabs creates a song of about 20 seconds from your lyrics. HeyGen animates your photo. Review the video before sharing.</p>
  </fieldset>}
  {checkout&&artist&&<p>ElevenLabs creates a song of about 20 seconds after payment. HeyGen animates {artist.name} to sing it. Review your video before sharing.</p>}
  <ProductionApproval approved={productionApproved} onChange={yes=>setApprovedSnapshot(yes?productionSnapshot:"")}><p>Singer: {value.source==='photo'?(value.photoSubject==='pet'?'My pet':'My photo'):artist?.group+' singer · '+artist?.name}</p>{artist&&<img className="production-portrait" alt={artist.name+" for this production"} src={artist.portrait}/>}{photoUrl&&value.source==='photo'&&<img className="production-portrait" src={photoUrl} alt="Portrait for this production"/>}<p>Song: {songs.find(song=>song.id===value.songId)?.name||'Not chosen'}</p><blockquote>{value.lyrics}</blockquote></ProductionApproval>
  {error&&<p role="alert">{error}</p>}
  <button className="simple-button singing-continue" type="button" aria-describedby="singing-create-help" disabled={!!blockedReason} onClick={checkout?buy:generate}>{checkout?(busy?'Opening checkout…':(artist?'Buy '+artist.group+' Singer':'Buy Singing Photo')+' · US$'+(offer.amount/100).toFixed(2)):busy?'Starting your song…':value.attemptId?'Retry the same request':'Create my singing video'}</button>
  <p id="singing-create-help" className="singing-next-hint" role="status">{blockedReason||(value.attemptId?'Retry checks the same saved request. Your lyrics are kept until its status is known.':'Ready to create your singing video.')}</p>
  </div>
  {checkout&&<div className="shelf-options"><button type="button" onClick={()=>document.querySelector('.simple-header .shelf-open')?.click()}>Save to My Cards</button></div>}
  <p className="singing-preview-note">{checkout?'Secure checkout with Stripe.':generationEnabled?'Your finished video will appear here.':'Preview only · No payment required.'}</p>
 </div>;
}
