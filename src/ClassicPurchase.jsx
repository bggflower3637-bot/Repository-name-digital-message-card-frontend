import {messages,updating} from './recoveryMessages';
import {leaveForCheckout} from './studioStartup';
import {KeepOrder} from './MyCards';
import {currentCustomer} from './customerShelf';
import {PhotoProgress,portraitDigest,voices} from './TalkingPhoto';
import {photoTime} from './photo-time.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {rememberPerformance,SavePerformance} from './SingingLibrary';
import ProductionProgress from './ProductionProgress';
import SenderCardReview from './SenderCardReview';

export async function checkoutUrl(apiBase,plan,portrait=null){
 const attemptKey=portrait?'dmc:photo-attempt':'dmc:classic-attempt';
 if(portrait){
  if(!portrait.file||!portrait.consent)throw Error('Choose a photo and confirm permission to use it.');
  if(portrait.subject==='person'&&!voices.some(v=>v.id===plan.photoVoice))throw Error('Choose a male or female voice before checkout.');
  if(photoTime(plan.script||'',portrait.subject).over)throw Error('Shorten the spoken message before checkout.');
  const limit=portrait.subject==='pet'?80:160;
  if(!plan.script?.trim()||plan.script.length>limit)throw Error('Enter a spoken message of up to '+limit+' characters.');
 }
 const messageData={mode:'quick',inputMode:'exact',customText:plan.script,voiceMode:'manual',voiceStyle:portrait?.subject==="person"?plan.photoVoice:plan.voiceStyle,
  tone:plan.tone,musicEnabled:plan.musicEnabled,musicId:plan.musicId||'',backgroundId:plan.backgroundId,
  card:{id:'pink-poppy',version:1,title:plan.title||'Just for you',message:plan.message}};
 if(portrait)Object.assign(messageData,{mode:'photo',photoConsent:true,photoSubject:portrait.subject,
  backgroundEnabled:!!plan.backgroundEnabled,captionsEnabled:!!plan.captionsEnabled});
 const fingerprint=portrait?JSON.stringify(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
  await new Blob([JSON.stringify(messageData),portrait.file]).arrayBuffer())))):JSON.stringify(messageData);
 let attempt;
 try{attempt=JSON.parse(sessionStorage.getItem(attemptKey));}catch{}
 if(attempt?.fingerprint!==fingerprint){
  attempt={fingerprint,id:crypto.randomUUID()};
  sessionStorage.setItem(attemptKey,JSON.stringify(attempt));
 }
 const payload={flow:portrait?'photo':'classic',type:messageData.mode,requestId:attempt.id,messageData,productionApproved:true,productionApprovalVersion:1};
 let body=JSON.stringify(payload);
 if(portrait){
  body=new FormData();
  for(const [key,value] of Object.entries(payload))body.append(key,key==='messageData'?JSON.stringify(value):String(value));
  body.append('photo',portrait.file);
 }
 const response=await fetch(apiBase+'/create-checkout-session',{method:'POST',body,
  headers:portrait?{}:{'Content-Type':'application/json'},signal:AbortSignal.timeout(45000)});
 const data=await response.json();
 if(!response.ok){
  if(response.status===409&&data.error?.includes('checkout expired'))sessionStorage.removeItem(attemptKey);
  throw Error(data.error||'Checkout is temporarily unavailable.');
 }
 if(new URL(data.url).origin!=='https://checkout.stripe.com')throw Error('Could not verify checkout.');
 if(portrait&&data.orderId){
  try{sessionStorage.setItem(attemptKey,JSON.stringify({...attempt,orderId:data.orderId,photoHash:await portraitDigest(portrait.file)}));}catch{/* The waiting screen can show an envelope instead. */}
 }
 return data.url;
}

export function useClassicPurchase(apiBase,plan,portrait=null){
 const alert=useRef(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const reset=()=>setBusy(false);
  window.addEventListener('pageshow',reset);
  return ()=>window.removeEventListener('pageshow',reset);
 },[]);
 useEffect(()=>{if(error&&portrait)alert.current?.scrollIntoView?.({block:'center'});},[error]);
 if(apiBase==null)return null;
 const needsVoice=portrait?.subject==='person'&&!voices.some(v=>v.id===plan.photoVoice);
 async function buy(pause){
  if(busy)return;
  if(portrait&&(!portrait.file||!portrait.consent)){
   const input=(portrait.file?portrait.permissionInput:portrait.photoInput).current;
   input?.focus({preventScroll:true});
   input?.parentElement?.scrollIntoView?.({block:'center'});
   return;
  }
  if(needsVoice){
   const option=document.querySelector('.tp-voices input');
   option?.focus({preventScroll:true});option?.closest('fieldset')?.scrollIntoView?.({block:'center'});
   return;
  }
  setError('');setBusy(true);
  try{
   pause?.();
   leaveForCheckout(await checkoutUrl(apiBase,plan,portrait));
  }catch(e){
   setError(e.name==='Error'?e.message:'Checkout could not open. Your draft is saved. Please try again.');
   setBusy(false);
  }
 }
 return pause=><>
  {portrait?.subject==='person'&&<strong>{needsVoice?'Choose a voice above before checkout.':'Voice · '+voices.find(v=>v.id===plan.photoVoice).name}</strong>}
  {portrait&&error&&<span ref={alert} className="checkout-error" role="alert">{error}</span>}
  <button className="primary-button" type="button" disabled={busy} onClick={()=>buy(pause)}>{busy?'Opening checkout…':portrait?'Buy Talking Photo · US$9.99':'Buy Classic · US$4.99'}</button>
  <small>Payment approves this version for production. Changes cost extra. Review before sending.</small>
  {!portrait&&error&&<span role="alert">{error}</span>}
 </>;
}

export function PhotoPurchase({apiBase,plan,file,consent,subject,photoInput,permissionInput,children}){
 const buy=useClassicPurchase(apiBase,plan,{file,consent,subject,photoInput,permissionInput});
 return buy&&<div className="classic-buy">
  <small>After payment, HeyGen animates your photo to speak your message in an AI-generated voice.</small>
  {!file?<label className="checkout-error" htmlFor="simple-photo">Choose a photo to continue ↑</label>:<div className="checkout-permission">{children}{!consent&&<strong>Check the box above to open checkout.</strong>}</div>}
  {buy()}
 </div>;
}

function OrderReviewRequest({apiBase,orderId,accessToken,requested,onRefresh}){
 const [state,setState]=useState('idle');
 const sending=useRef(false);
 const pending=useRef(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 async function request(){
  if(sending.current||requested)return;
  sending.current=true;
  setState('sending');
  const controller=new AbortController();
  pending.current=controller;
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch(apiBase+'/orders/'+orderId+'/support',{
    method:'POST',headers:{Authorization:'Bearer '+accessToken},signal:controller.signal
   });
   if(response.status===409){setState('idle');onRefresh();return;}
   if(!response.ok||!(await response.json()).supportRequested)throw Error();
   setState('saved');
  }catch{setState('failed');}
  finally{clearTimeout(timer);sending.current=false;}
 }
 if(requested||state==='saved')return <p>Review requested. You can check this order in My Cards. No further payment is needed.</p>;
 return <>
  <p>Ask DMC to review this order for completion or a refund. This won’t charge you or issue an automatic refund.</p>
  <button type="button" disabled={state==='sending'} onClick={request}>{state==='sending'?'Requesting review…':'Request order review'}</button>
  {state==='failed'&&<p>We couldn’t save your request. Check your connection and try again.</p>}
 </>;
}

export function ClassicReturn({apiBase}){
 const canceled=window.location.pathname==='/cancel';
 const orderId=new URLSearchParams(window.location.search).get('order_id');
 const library=new URLSearchParams(window.location.search).get('library')==='1';
 const accessToken=library?currentCustomer()?.token:new URLSearchParams(window.location.hash.slice(1)).get('session_id');
 const [status,setStatus]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 function refresh(){setRetry(n=>n+1);}
 useEffect(()=>{
  if(canceled)return;
  if(!/^order_[a-f0-9-]{36}$/.test(orderId)||!accessToken){setError(true);return;}
  let stopped=false,timer;
  const controller=new AbortController();
  const signal=ms=>AbortSignal.any([controller.signal,AbortSignal.timeout(ms)]);
  const url=apiBase+'/orders/'+orderId,headers={Authorization:'Bearer '+accessToken};
  async function poll(first){
   try{
    const response=await fetch(url,{headers,cache:'no-store',signal:signal(20000)});
    if(!response.ok)throw Error();
    const data=await response.json();
    if(stopped)return;
    if(!library)rememberPerformance(orderId,accessToken,data);
    setStatus(data);setError(false);
    if(data.paymentStatus==='pending'&&first){
     await fetch(url+'/confirm-payment',{method:'POST',headers,signal:signal(30000)});
    }
    if(stopped||['expired','refunded'].includes(data.paymentStatus))return;
    if(!updating(data.recoveryState)&&(data.deliveryStatus==='confirmation_needed'||data.emailSent||data.senderReview?.ready&&!data.senderReview.approved)){
     if(data.videoUrl?.startsWith('/paid-media/'))timer=setTimeout(()=>poll(false),12*60000);
     return;
    }
    timer=setTimeout(()=>poll(false),4000);
   }catch{if(!stopped){setError(true);timer=setTimeout(()=>poll(false),10000);}}
  }
  poll(true);
  return ()=>{stopped=true;controller.abort();clearTimeout(timer);};
 },[apiBase,orderId,accessToken,canceled,retry]);
 const singing=new URLSearchParams(window.location.search).get('flow')==='singing';
 const photo=new URLSearchParams(window.location.search).get('flow')==='photo';
 const state=status?.recoveryState||(status?.paymentStatus==='pending'?'pending':status?.paymentStatus==='refunded'?'refunded':null);
 const ready=!updating(state)&&status?.senderReview?.ready&&status.videoUrl;
 const closed=['expired','refunded'].includes(status?.paymentStatus);
 return <main className="simple-app"><div className="classic-return">
  <span className="simple-kicker">DMC · {singing?'SINGING PHOTO':photo?'TALKING PHOTO':'CLASSIC'}</span>
  {!canceled&&messages[state]&&<p role="status">{messages[state]}</p>}
  {canceled||closed?<><h1>{canceled?'Checkout canceled':status.paymentStatus==='expired'?'Checkout expired':'Payment refunded'}</h1>
   <a className="primary-button" href="/card-studio#create-card">Back to the studio</a></>:
   <>
    {library?<a href="/card-studio#my-cards">Back to My Cards</a>:(!photo||ready)&&<p>Keep this private page to return to your card. Share only the finished card link.</p>}
    {photo&&ready&&<h2 className="tp-ready" role="status">✦ Your card is ready!</h2>}
     {!error&&(updating(state)||ready)&&!status?.needsHelp&&<button type="button" onClick={refresh}>Check again</button>}
     {ready?<SenderCardReview apiBase={apiBase} order={{orderId,accessToken}} status={status} onRefresh={refresh} allowRemake={false} classicDelivery/>:
     !error&&!status?.needsHelp&&!updating(state)&&state!=='pending'&&(singing&&status?.paymentStatus==='paid'?<ProductionProgress hasStatusLink status={status.status} step={status.step}/>:photo?<PhotoProgress key={orderId} orderId={orderId} status={status}/>:<h2 role="status">{status?.paymentStatus==='paid'?'Payment received. Making your card…':'Checking payment…'}</h2>)}
    {ready&&!closed&&<SavePerformance apiBase={apiBase} url={status.videoUrl} filename={singing?undefined:'DMC-card.mp4'}/>}
    {(error||status?.needsHelp)&&<div role="alert">
     <p>{status?.needsHelp&&status.paymentStatus==='paid'?'Your payment was received, but production stopped.':'We couldn’t confirm your card’s status.'} Please don’t pay again.</p>
     {status?.needsHelp&&status.paymentStatus==='paid'&&<OrderReviewRequest key={orderId} {...{apiBase,orderId,accessToken}} requested={status.supportRequested} onRefresh={refresh}/>}
     <button type="button" onClick={refresh}>Check again</button>
     {error&&<p>Open <a href="/card-studio#my-cards">My Cards</a> with your checkout email to check your purchase.</p>}
    </div>}
    {status?.reference&&<small>Order reference · {status.reference}</small>}
    {!library&&status?.paymentStatus==='paid'&&<><p>Find this purchase in My Cards with your checkout email.</p><KeepOrder orderId={orderId} accessToken={accessToken} product={singing?'singing':photo?'photo':'quick'}/></>}
   </>}
 </div></main>;
}
