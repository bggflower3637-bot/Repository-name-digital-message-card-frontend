import React,{useEffect,useState} from 'react';
import SenderCardReview from './SenderCardReview';

const attemptKey='dmc:classic-attempt';
export async function checkoutUrl(apiBase,plan){
 const messageData={mode:'quick',inputMode:'exact',customText:plan.script,voiceMode:'manual',voiceStyle:plan.voiceStyle,
  tone:plan.tone,musicEnabled:plan.musicEnabled,musicId:plan.musicId||'',backgroundId:plan.backgroundId,
  card:{id:'pink-poppy',version:1,title:plan.title||'Just for you',message:plan.message}};
 const fingerprint=JSON.stringify(messageData);
 let attempt;
 try{attempt=JSON.parse(sessionStorage.getItem(attemptKey));}catch{}
 if(attempt?.fingerprint!==fingerprint){
  attempt={fingerprint,id:crypto.randomUUID()};
  sessionStorage.setItem(attemptKey,JSON.stringify(attempt));
 }
 const response=await fetch(apiBase+'/create-checkout-session',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({flow:'classic',type:'quick',requestId:attempt.id,messageData,productionApproved:true,productionApprovalVersion:1}),
  signal:AbortSignal.timeout(45000)});
 const data=await response.json();
 if(!response.ok){
  if(response.status===409&&data.error?.includes('checkout expired'))sessionStorage.removeItem(attemptKey);
  throw Error(data.error||'Checkout is temporarily unavailable.');
 }
 if(new URL(data.url).origin!=='https://checkout.stripe.com')throw Error('Could not verify checkout.');
 return data.url;
}

export function useClassicPurchase(apiBase,plan){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const reset=()=>setBusy(false);
  window.addEventListener('pageshow',reset);
  return ()=>window.removeEventListener('pageshow',reset);
 },[]);
 if(apiBase==null)return null;
 async function buy(pause){
  if(busy)return;
  setError('');setBusy(true);
  try{
   pause?.();
   window.location.assign(await checkoutUrl(apiBase,plan));
  }catch(e){
   setError(e.name==='Error'?e.message:'Checkout could not open. Your draft is saved. Please try again.');
   setBusy(false);
  }
 }
 return pause=><>
  <button className="primary-button" type="button" disabled={busy} onClick={()=>buy(pause)}>{busy?'Opening checkout…':'Buy Classic · US$4.99'}</button>
  <small>Payment approves this version for production. Changes cost extra. Review before sending.</small>
  {error&&<span role="alert">{error}</span>}
 </>;
}

export function ClassicReturn({apiBase}){
 const canceled=window.location.pathname==='/cancel';
 const orderId=new URLSearchParams(window.location.search).get('order_id');
 const accessToken=new URLSearchParams(window.location.hash.slice(1)).get('session_id');
 const [status,setStatus]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 function refresh(){setRetry(n=>n+1);}
 useEffect(()=>{
  if(canceled)return;
  if(!/^order_[a-f0-9-]{36}$/.test(orderId)||!accessToken){setError(true);return;}
  let stopped=false,timer;
  const url=apiBase+'/orders/'+orderId,headers={Authorization:'Bearer '+accessToken};
  async function poll(first){
   try{
    const response=await fetch(url,{headers,cache:'no-store',signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error();
    const data=await response.json();
    if(stopped)return;
    setStatus(data);setError(false);
    if(data.paymentStatus==='pending'&&first){
     await fetch(url+'/confirm-payment',{method:'POST',headers,signal:AbortSignal.timeout(30000)});
    }
    if(stopped||data.needsHelp||['expired','refunded'].includes(data.paymentStatus)||data.emailSent||
      (data.senderReview?.ready&&!data.senderReview.approved))return;
    timer=setTimeout(()=>poll(false),4000);
   }catch{if(!stopped)setError(true);}
  }
  poll(true);
  return ()=>{stopped=true;clearTimeout(timer);};
 },[apiBase,orderId,accessToken,canceled,retry]);
 const closed=['expired','refunded'].includes(status?.paymentStatus);
 return <main className="simple-app"><div className="classic-return">
  <span className="simple-kicker">DMC · CLASSIC</span>
  {canceled||closed?<><h1>{canceled?'Checkout canceled':status.paymentStatus==='expired'?'Checkout expired':'Payment refunded'}</h1>
   <a className="primary-button" href="/card-studio#create-card">Back to the studio</a></>:
   <>
    <p>Keep this private page to return to your card. Share only the finished card link.</p>
    {status?.senderReview?.ready&&status.videoUrl?<SenderCardReview apiBase={apiBase} order={{orderId,accessToken}} status={status} onRefresh={refresh} allowRemake={false} classicDelivery/>:
     !error&&!status?.needsHelp&&<h2 role="status">{status?.paymentStatus==='paid'?'Payment received. Making your card…':'Checking payment…'}</h2>}
    {(error||status?.needsHelp)&&<div role="alert"><p>We couldn’t confirm your card’s status. Please don’t pay again.</p><button type="button" onClick={refresh}>Check again</button></div>}
    {status?.reference&&<small>Order reference · {status.reference}</small>}
   </>}
 </div></main>;
}
