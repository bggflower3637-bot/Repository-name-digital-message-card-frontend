import ClassicDelivery from './ClassicDelivery';
import React,{useState,useEffect} from "react";
import {GiftCard} from "./GiftCard";
import ProductionApproval from "./ProductionApproval";
import MediaChoices from "./MediaChoices";

export default function SenderCardReview({apiBase,order,status,onRefresh,allowRemake=true,classicDelivery=false}){
 const data=status.senderReview;
 const [openedJob,setOpenedJob]=useState(null);
 const opened=openedJob===data.jobId;
 const cacheKey="dmc:revision:"+order.orderId+":"+data.revision+":"+data.jobId;
 const [saved]=useState(()=>{try{return JSON.parse(sessionStorage.getItem(cacheKey)||"null");}catch{return null;}});
 const [edit,setEdit]=useState(allowRemake&&saved?.edit===true),[draft,setDraft]=useState(()=>saved?.draft||({...data}));
 const [email,setEmail]=useState(saved?.email??data.deliveryEmail??""),[confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 useEffect(()=>{try{if(data.approved||status.emailSent)sessionStorage.removeItem(cacheKey);else sessionStorage.setItem(cacheKey,JSON.stringify({edit,draft,email}));}catch{}},[cacheKey,edit,draft,email,data.approved,status.emailSent]);
 const [approvedRemake,setApprovedRemake]=useState("");const remakeSnapshot=JSON.stringify(draft);const remakeApproved=approvedRemake===remakeSnapshot;
 useEffect(()=>setApprovedRemake(""),[remakeSnapshot]);
 const uncertain=status.deliveryStatus==='confirmation_needed';
 const locked=busy||status.emailSent||data.approved||notice==="revision"||notice==="sending";
 async function request(action,body){
  if(busy||action==="revision"&&!remakeApproved)return;setBusy(true);setError("");
  try{
   const response=await fetch(apiBase+"/orders/"+encodeURIComponent(order.orderId)+"/"+action,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+order.accessToken},body:JSON.stringify({revision:data.revision,jobId:data.jobId,...body}),signal:AbortSignal.timeout(30000)});
   const result=await response.json();if(!response.ok)throw Error(result.error||"Could not save your choice. Check the order status before trying again.");
   if(action==="revision"){setNotice(result.reused?"":"revision");setEdit(false);if(!result.reused)sessionStorage.removeItem(cacheKey);}else setNotice("sending");
   onRefresh();
  }catch(e){setError(e.name==="TimeoutError"?"The request timed out. Check again before retrying; your approval may already be saved.":e.message);}
  finally{setBusy(false);}
 }
 const emailForm=<div className="sender-delivery">
    <label className="field">Delivery email<input type="email" autoComplete="email" value={email} disabled={locked} onChange={e=>{setEmail(e.target.value);setConfirmed(false);}}/></label>
    <p>Use your own email to forward the card yourself, or enter the recipient’s email to send it directly.</p>
    <label><input type="checkbox" checked={confirmed} disabled={locked} onChange={e=>setConfirmed(e.target.checked)}/> I have reviewed this version and want to send it to this email.</label>
    <button type="button" className="primary-button" disabled={locked||!confirmed||!email.trim()} onClick={()=>request("send",{email,confirmed:true})}>{busy?"Saving your send approval…":"Confirm & send card"}</button>
   </div>;
 if(notice==="revision")return <div role="status"><h3>Your remake request is saved.</h3><p>This is a new production with an additional cost. The store must confirm that cost before starting. The earlier version will not be emailed.</p><button type="button" onClick={onRefresh}>Check again</button></div>;
 return <section className="sender-card-review" aria-label="Review your finished card">
  <h3>Your finished card · Version {data.revision}</h3>
  <p>{status.emailSent?"Your approved card has been emailed.":uncertain?"We could not confirm email delivery. Please don’t pay or send again. You can share the card link directly.":data.approved?"Your send approval is saved. Delivery is being processed.":classicDelivery?"Open your card and review the finished video before sharing.":"Open the cover and play the actual finished video, including voice, music and subtitles. Nothing has been emailed yet."}</p>
  <GiftCard onOpen={()=>setOpenedJob(data.jobId)} key={data.jobId} card={data.card} senderName={data.senderName} recipientName={data.recipientName} videoUrl={new URL(status.videoUrl,apiBase.startsWith("http")?apiBase:"https://digital-message-card-server.onrender.com").href}/>
  {!data.approved&&!status.emailSent&&<>
   {allowRemake&&   <button type="button" className="text-button" disabled={locked} onClick={()=>{if(edit)setDraft({...data});setEdit(value=>!value);setConfirmed(false);}}>{edit?"Cancel editing":"Request a remake"}</button>}
   {edit?<div className="sender-revision-fields">
    <label className="field">Cover greeting<input maxLength={48} value={draft.card.title} onChange={e=>setDraft(p=>({...p,card:{...p.card,title:e.target.value}}))}/></label>
    <label className="field">Message inside your card<textarea rows={4} maxLength={1500} value={draft.card.message} onChange={e=>setDraft(p=>({...p,card:{...p.card,message:e.target.value}}))}/></label>
    <label className="field">Spoken message and subtitles<textarea rows={4} maxLength={status.mode==="photo"?160:500} value={draft.script} onChange={e=>setDraft(p=>({...p,script:e.target.value}))}/></label>
    <MediaChoices plan={draft} onChange={setDraft}/>
    <ProductionApproval remake approved={remakeApproved} onChange={yes=>setApprovedRemake(yes?remakeSnapshot:"")}/>
    <button type="button" className="primary-button" disabled={busy||!remakeApproved} onClick={()=>request("revision",{productionApproved:remakeApproved,productionApprovalVersion:1,script:draft.script,card:draft.card,tone:draft.tone,musicId:draft.musicId||"",musicEnabled:draft.musicEnabled,backgroundId:draft.backgroundId,voiceStyle:draft.voiceStyle})}>{busy?"Saving changes…":"Approve & request additional-cost remake"}</button>
   </div>:classicDelivery?opened&&<ClassicDelivery key={data.jobId} apiBase={apiBase} order={order} data={data} cardUrl={status.cardUrl} onChoose={()=>setConfirmed(false)}>{emailForm}</ClassicDelivery>:emailForm}
  </>}
  {error&&<p role="alert">{error}</p>}
  {uncertain&&status.cardUrl&&<label className="field">Card link · tap to select<input readOnly value={status.cardUrl} onFocus={e=>e.target.select()}/></label>}
  {!uncertain&&notice==="sending"&&!status.emailSent&&<p role="status">Your send approval is saved. Checking email delivery…</p>}
  {status.emailSent&&status.cardUrl&&<a className="primary-button" href={status.cardUrl} target="_blank" rel="noreferrer">Open the sent card ↗</a>}
 </section>;
}
