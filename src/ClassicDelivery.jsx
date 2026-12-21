import React,{useState} from 'react';
import './ClassicDelivery.css';

function normalize(value){
 const digits=value.replace(/[ ().-]/g,'');
 return /^(?:\+?1)?[2-9]\d{2}[2-9]\d{6}$/.test(digits)?'+1'+digits.slice(-10):'';
}
export function textHref(phone,url){
 const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 return 'sms:'+phone+(apple?'&':'?')+'body='+encodeURIComponent('A card for you! '+url);
}

function Contact({recipient=false,value,onChange,post}){
 const [consent,setConsent]=useState(false),[state,setState]=useState('');
 const phone=normalize(value),busy=state==='saving';
 async function save(){
  if(!phone||!consent||busy)return;
  setState('saving');
  try{
   await post('contact',{role:recipient?'recipient':'buyer',phone,consent:true,recipientPermission:recipient});
   setState('saved');
  }catch{setState('error');}
 }
 return <div className="contact-choice">
  <label className="field">{recipient?'Recipient phone number':'Your phone number (optional)'}
   <input type="tel" autoComplete="off" maxLength={24} placeholder="(202) 555-0123" disabled={busy} value={value}
    onChange={e=>{onChange(e.target.value);setConsent(false);setState('');}}/>
  </label>
  {value&&!phone&&<small>Enter a 10-digit US number, with or without +1.</small>}
  <label><input type="checkbox" checked={consent} disabled={busy||state==='saved'} onChange={e=>setConsent(e.target.checked)}/>
   {recipient?' I have the recipient’s permission for DMC to save this number with this order for card delivery support only.':' I agree that DMC may save my number with this order for order support only.'}
  </label>
  {state==='saved'?<p role="status">Number saved for this order.</p>:consent&&<button type="button" className="text-button" disabled={!phone||busy} onClick={save}>{busy?'Saving…':recipient?'Save recipient number':'Save my number'}</button>}
  {state==='error'&&<p role="alert">Couldn’t save this number. You can still share your card.</p>}
 </div>;
}

export default function ClassicDelivery({apiBase,order,data,cardUrl,onChoose,children}){
 const [method,choose]=useState(''),[url,setUrl]=useState(cardUrl||''),[notice,setNotice]=useState('');
 const [buyer,setBuyer]=useState(''),[recipient,setRecipient]=useState(''),[busy,setBusy]=useState(false);
 async function post(action,fields){
  const response=await fetch(apiBase+'/orders/'+encodeURIComponent(order.orderId)+'/'+action,{
   method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+order.accessToken},
   body:JSON.stringify({jobId:data.jobId,revision:data.revision,...fields}),signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error();
  return response.json();
 }
 async function release(){
  setBusy(true);setNotice('');
  try{
   const result=await post('share',{confirmed:true});
   if(!result.cardUrl)throw Error();
   setUrl(result.cardUrl);
  }catch{setNotice('Couldn’t get your card link. Please try again.');}
  finally{setBusy(false);}
 }
 async function share(copy){
  setNotice('');
  try{
   if(copy){await navigator.clipboard.writeText(url);setNotice('Card link copied.');}
   else await navigator.share({title:'A card for you',url});
  }catch(e){if(e.name!=='AbortError')setNotice('Select the card link below and copy it manually.');}
 }
 const phone=normalize(recipient);
 return <div className="classic-delivery">
  <h3>How would you like to share your card?</h3>
  <div className="delivery-choices" role="group" aria-label="Delivery method">
   {Object.entries({email:'Send by Email',text:'Send by Text',link:'Share Link'}).map(([id,label])=>
    <button key={id} type="button" aria-pressed={method===id} disabled={busy} onClick={()=>{onChoose();choose(id);setNotice('');}}>{label}</button>)}
  </div>
  {method==='email'&&children}
  {method==='text'&&<>
   <p>Finish sending in your messaging app. Saving the number is optional.</p>
   <Contact recipient value={recipient} onChange={setRecipient} post={post}/>
  </>}
  {(method==='link'||method==='text')&&<>
   <p>Anyone with this link can open the finished card. Your private order page stays separate.</p>
   {!url?<button type="button" className="primary-button" disabled={busy||(method==='text'&&!phone)} onClick={release}>{busy?'Preparing…':'I reviewed my card · Get link'}</button>:<>
    {method==='text'&&phone&&<a className="primary-button" href={textHref(phone,url)}>Open Messages</a>}
    {method==='text'&&<p>Tap Send in your messaging app. If the message is empty, copy and paste the link.</p>}
    {method==='link'&&navigator.share&&<button type="button" className="primary-button" onClick={()=>share(false)}>Share card</button>}
    <button type="button" className="text-button" onClick={()=>share(true)}>Copy link</button>
    <input type="text" aria-label="Card link" readOnly value={url} onFocus={e=>e.target.select()}/>
   </>}
   {notice&&<p role="status">{notice}</p>}
  </>}
  <details><summary>Add your phone for order support (optional)</summary>
   <Contact value={buyer} onChange={setBuyer} post={post}/>
  </details>
 </div>;
}
