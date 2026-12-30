import {messages,updating} from './recoveryMessages';
import React,{useEffect,useRef,useState} from 'react';
import {names,readImage} from './cardShelf';
import {currentCustomer,rememberCustomer,shelfRequest,uploadDraft} from './customerShelf';

export function AccountCards({base,cards,dialog,openCard,remote,pending}){
 const [session,setSession]=useState(currentCustomer);
 const [email,setEmail]=useState(''),[challenge,setChallenge]=useState(''),[code,setCode]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[rows,setRows]=useState(null);
 const [confirm,setConfirm]=useState(''),[note,setNote]=useState('');
 const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 async function run(fn){
  if(busy)return;
  setError('');setNote('');setBusy(true);
  try{await fn();}catch(e){
   if(e.status===401&&!challenge){rememberCustomer(null);setSession(null);setRows(null);}
   setError(e.status?e.message:'Could not connect. Your local cards are still on this browser.');
  }finally{setBusy(false);}
 }
 const loading=useRef();
 async function refresh(s=session){
  loading.current?.abort();
  const controller=new AbortController();
  loading.current=controller;
  await pending.current.catch(()=>{});
  if(controller.signal.aborted)return;
  const result=await shelfRequest(base,'',{session:s,signal:controller.signal});
  if(active.current&&!controller.signal.aborted)setRows(result);
 }
 useEffect(()=>{
  if(!session)return;
  run(()=>refresh());
  const timer=setTimeout(()=>{setRows(null);setSession(null);setError('Sign in again to see your saved cards.');},Math.max(0,session.until-Date.now()));
  return()=>{clearTimeout(timer);loading.current?.abort()};
 },[session]);
 useEffect(()=>{
  if(!session||busy||!rows?.orders.some(row=>updating(row.recoveryState)))return;
  const timer=setTimeout(()=>run(()=>refresh()),6000);
  return()=>clearTimeout(timer);
 },[session,busy,rows]);
 function signIn(e){
  e.preventDefault();
  run(async()=>{
   if(!challenge){
    const result=await shelfRequest(base,'/code',{method:'POST',data:{email},session:null});
    setChallenge(result.challenge);return;
   }
   const result=await shelfRequest(base,'/login',{method:'POST',data:{challenge,code},session:null});
   rememberCustomer(result);window.dispatchEvent(new Event('dmc-account-restored'));setCode('');setChallenge('');setSession(result);
  });
 }
 async function logout(){
  await pending.current.catch(()=>{});
  try{await shelfRequest(base,'/logout',{method:'POST',session});}
  finally{
   rememberCustomer(null);setRows(null);setSession(null);setEmail('');
   for(const k of Object.keys(sessionStorage))if(k.startsWith('dmc:revision:'))sessionStorage.removeItem(k);
   if(remote){sessionStorage.removeItem('dmc:simple-draft');dialog.current.close();openCard(null,null);}
  }
 }
 async function save(card){
  const photo=card.content.hasPhoto?await readImage(card.id):null;
  if(card.content.hasPhoto&&!photo)throw Error();
  // A browser copy never silently overwrites a version on another device.
  await uploadDraft(base,session,{...card,id:crypto.randomUUID()},photo);
  await refresh();setConfirm('');setNote('Saved to your account. The original stays in this browser.');
 }
 async function open(row,buy=false,copy=false){
   await pending.current.catch(()=>{});
  const path='/drafts/'+row.id;
  const card=await shelfRequest(base,path,{session});
  let photo=null;
  if(card.content.hasPhoto){
   const blob=await shelfRequest(base,path+'/image?version='+card.version,{session});
   photo=new File([blob],'portrait.'+(blob.type.split('/')[1]||'jpg'),{type:blob.type});
  }
  if(copy){card.id=crypto.randomUUID();card.version='';}
  if(!active.current||!dialog.current.open)return;
  dialog.current.close();openCard({...card,account:session.email,buy},photo);
 }
 async function remove(row){
  await shelfRequest(base,'/drafts/'+row.id,{method:'DELETE',version:row.version,session});
  if(remote?.id===row.id){dialog.current.close();openCard(null,null);}
  else{setConfirm('');await refresh();}
 }
 const drafts=rows?.drafts||[],orders=rows?.orders||[];
 return <section className="shelf-account" aria-label="Cards in your account">
  {!session?<form onSubmit={signIn}>
   <h3>Access your cards on any device</h3>
   <p>Use your checkout email to find past purchases. Save drafts from this browser after signing in.</p>
   <label>Email address<input required type="email" autoComplete="email" value={email} readOnly={!!challenge} onChange={e=>setEmail(e.target.value)}/></label>
   {challenge&&<><label>8-digit code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} value={code} onChange={e=>setCode(e.target.value.trim())}/></label>
    <p>Check your inbox. Your code expires in 5 minutes.</p></>}
   <button disabled={busy} className="shelf-primary">{busy?'Please wait…':challenge?'Sign in':'Email me a code'}</button>
   {challenge&&<button type="button" disabled={busy} onClick={()=>{setChallenge('');setCode('');}}>Start over</button>}
  </form>:<>
   <div className="shelf-who"><strong>{session.email}</strong><button disabled={busy} onClick={()=>run(logout)}>Sign out</button></div>
   <button type="button" className="shelf-new" disabled={busy} onClick={()=>{dialog.current.close();openCard(null,null,session.email);}}>＋ New account card</button>
   <p>New account cards save automatically, including any photo you add.</p>
   {rows?.draftsUnavailable&&<p role="alert">Some drafts could not be opened. Your purchases and other drafts are still available. Please contact support before deleting anything.</p>}
   <h3>Purchased cards</h3>
   <p>Orders paid with this email appear automatically. Use the same email at checkout.</p>
   {rows&&!orders.length&&<p>No purchases yet.</p>}
   {orders.map(row=><article key={row.id}>
    <div className="shelf-meta"><strong>{names[row.product]}</strong><span>{row.status}</span></div>
    {row.deliveryReview&&<p role="status">Email delivery is unconfirmed. Open the order to share the link directly.</p>}
    {messages[row.recoveryState]&&<p role="status">{messages[row.recoveryState]}</p>}
    <p dir="auto">{row.title||names[row.product]}</p>
    <small>{new Date(row.updated).toLocaleDateString()} · US${(row.amount/100).toFixed(2)} · {row.id.slice(-8)}</small>
    <div><a href={'/success?library=1&flow='+(row.product==='quick'?'classic':row.product)+'&order_id='+encodeURIComponent(row.id)}>{['Completed','Sent'].includes(row.status)?'View card':'View order'}</a></div>
   </article>)}
   <h3>Account drafts</h3>
   <p>Changes to these drafts save to your account. Review permissions again before buying.</p>
   {rows&&!drafts.length&&<p>Choose a card from this browser below to save it here.</p>}
   {drafts.map(row=><article key={row.id}>
    <div className="shelf-meta"><strong>{names[row.product]}</strong><span>{row.ready?'Ready to buy':'Draft'} · {new Date(row.updated).toLocaleDateString()}</span></div>
    <p dir="auto">{row.title}</p>
    {confirm===row.id?<div>Remove this account draft?<button onClick={()=>setConfirm('')}>Keep</button><button disabled={busy} onClick={()=>run(()=>remove(row))}>Remove now</button></div>:
    <div><button disabled={busy} onClick={()=>run(()=>open(row))}>Edit</button>
     {row.ready&&<button disabled={busy} className="shelf-primary" onClick={()=>run(()=>open(row,true))}>Review &amp; buy</button>}
     <button disabled={busy} onClick={()=>run(()=>open(row,false,true))}>Make a copy</button>
     <button disabled={busy} onClick={()=>setConfirm(row.id)}>Remove</button></div>}
   </article>)}
   <button disabled={busy} onClick={()=>run(()=>refresh())}>Refresh cards</button>
   {cards?.some(c=>!c.order)&&<><h3>Save from this browser</h3>
    <p>Choose only your own cards. Saving copies the message and any photo to this email account.</p>
    {cards.filter(c=>!c.order).map(c=><div className="shelf-import" key={c.id}><span>{names[c.product]} · {c.title}</span>
     <button disabled={busy} onClick={()=>run(()=>save(c))}>Save to account</button></div>)}</>}
  </>}
  {busy&&session&&<p role="status">Updating cards…</p>}
  {note&&<p role="status">{note}</p>}{error&&<p role="alert">{error}</p>}
 </section>;
}
