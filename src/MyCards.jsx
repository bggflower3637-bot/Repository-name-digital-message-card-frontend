import React,{useEffect,useRef,useState} from 'react';
import {cardRecord,listCards,names,readImage,removeCard,writeCard} from './cardShelf';
import './MyCards.css';
import {AccountCards} from './AccountCards';
import {currentCustomer,uploadDraft,readyToReview} from './customerShelf';

export function useCardShelf(product,ids,state,photo,base,remote){
 const synced=useRef(new Map());
 const [retry,retrySave]=useState(0);
 useEffect(()=>{
  const resume=()=>{if(remote?.account&&currentCustomer()?.email===remote.account)retrySave(v=>v+1)};
  window.addEventListener('dmc-account-restored',resume);
  return()=>window.removeEventListener('dmc-account-restored',resume);
 },[remote?.account]);
 const save=useRef(null);
 const [notice,setNotice]=useState('');
 const [failed,setFailed]=useState(false);
 const images=useRef(new Map());
 const pending=useRef(Promise.resolve());
 const id=ids[product];
 const data=product?cardRecord(id,product,state,photo):null;
 const signature=JSON.stringify(data?.content);
 useEffect(()=>{
  if(!product||!data)return;
  let current=true;
  if(remote?.account&&remote.id===id){
   if(!synced.current.has(id)){
    synced.current.set(id,{pendingSaves:0,version:remote.version,photo:remote.version?photo:null,signature:remote.version?signature:null});
   }
   const existing=synced.current.get(id);
   if(existing.signature===signature&&existing.photo===photo&&existing.pendingSaves===0){
    // An immediate undo cancels the previous timer and its explicit flush callback.
    save.current=null;
    setFailed(false);setNotice('Saved to your account');return;
   }
   let timer;
   const flush=()=>{
    if(save.current!==flush)return pending.current;
    save.current=null;clearTimeout(timer);
    // Count queued writes too. An older completion must not mark a later edit saved.
    existing.pendingSaves++;
    const work=pending.current.catch(()=>{}).then(async()=>{
     const session=currentCustomer();
     if(!session||session.email!==remote.account)throw Error('Sign in again with the same account to save changes.');
     const result=await uploadDraft(base,session,data,photo,existing.version,!!photo&&photo===existing.photo);
     Object.assign(existing,{version:result.version,photo,signature});
    }).finally(()=>{existing.pendingSaves--;});
    pending.current=work;
    work.then(()=>{if(current){setFailed(false);setNotice('Saved to your account');}},e=>{
     if(current){setFailed(true);setNotice(e.status===409?'This draft changed on another device. Reopen it to avoid overwriting changes.':'Changes are still here. Keep this tab open and sign in again in My Cards with the same account to retry.');}
    });
    return work;
   };
   save.current=flush;setNotice('Saving to your account…');
   timer=setTimeout(flush,750);
   return ()=>{current=false;clearTimeout(timer);};
  }
  const changed=images.current.get(id)!==photo;
  const work=writeCard(data,changed?photo:undefined);
  pending.current=work;
  work.then(()=>{
   images.current.set(id,photo);
   if(current){setFailed(false);setNotice('Saved to My Cards on this browser');}
  },()=>{if(current){setFailed(true);setNotice('Could not save this card. Check your browser storage before leaving.');}});
  return ()=>{current=false;};
 },[id,signature,photo,product,retry,remote?.account]);
 useEffect(()=>()=>{save.current?.();},[id]);
 return {notice:data?notice:'',failed:!!data&&failed,pending,flush:()=>save.current?.()};
}

export function MyCards({openCard,pending,onOpen,activeIds,base,remote,flush}){
 const dialog=useRef(null);
 const [cards,setCards]=useState(null),[error,setError]=useState(''),[confirm,setConfirm]=useState('');
 useEffect(()=>{
  if(location.hash==='#my-cards'){
   history.replaceState(null,'',location.pathname+location.search);
   show();
  }
 },[]);
 async function show(){
  flush?.();onOpen();setConfirm('');setError('');setCards(null);
  dialog.current.showModal();
  try{
   await pending.current.catch(()=>setError('Your latest changes could not be saved.'));
   setCards((await listCards()).sort((a,b)=>b.updated-a.updated));
  }catch{setCards([]);setError('Local cards need browser storage. You can still sign in.');}
 }
 async function resume(card,buy=false,copy=false){
  try{
   await pending.current;
   const image=card?.content.hasPhoto?await readImage(card.id):null;
   if(card?.content.hasPhoto&&!image)throw Error();
   dialog.current.close();openCard(card?{...card,id:copy?crypto.randomUUID():card.id,buy}:null,image);
  }catch{setError('Could not open this card safely. Please check your browser storage.');}
 }
 async function remove(card){
  try{
   await removeCard(card.id);
   setCards(items=>items.filter(x=>x.id!==card.id));setConfirm('');
   if(activeIds.includes(card.id)){dialog.current.close();openCard(null,null);}
  }catch{setError('Could not remove this card. Please try again.');}
 }
 return <>
  <button className="shelf-open" type="button" onClick={show}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="7" width="18" height="14" rx="3"/><path d="m4 9 8 6 8-6M6 3h12"/></svg>My Cards</button>
  <dialog ref={dialog} className="card-shelf" aria-label="My Cards" onClose={()=>setCards(null)}>
   <header><h2>My Cards</h2><button aria-label="Close My Cards" onClick={()=>dialog.current.close()}>×</button></header>
   {cards&&<AccountCards base={base} cards={cards} dialog={dialog} openCard={openCard} remote={remote} pending={pending}/>}
   <h3>On this browser</h3>
   <p>Anyone using this browser can open these cards. Clearing site data removes local copies.</p>
   <button className="shelf-new" onClick={()=>resume(null)}>＋ New card</button>
   {error&&<p role="alert">{error}</p>}
   {!cards&&!error&&<p>Opening your cards…</p>}
   {cards?.length===0&&<p>Your drafts will appear here as you create them.</p>}
   {cards?.map(card=><article key={card.id}>
    <div className="shelf-meta"><strong>{names[card.product]}</strong><span>{card.order?'Purchased':readyToReview(card)?'Ready to buy':'Draft'} · {new Date(card.updated).toLocaleDateString()}</span></div>
    <p dir="auto">{card.title}</p>
    {confirm===card.id?<div>Remove from this browser? <button onClick={()=>setConfirm('')}>Keep</button><button onClick={()=>remove(card)}>Remove now</button></div>:
     <div>{card.order?<a href={'/success?flow='+(card.product==='quick'?'classic':card.product)+'&order_id='+encodeURIComponent(card.id)+'#session_id='+encodeURIComponent(card.order)}>View card</a>:
     <><button onClick={()=>resume(card)}>Continue editing</button>
     {readyToReview(card)&&<button className="shelf-primary" onClick={()=>resume(card,true)}>Review &amp; buy</button>}
     <button onClick={()=>resume(card,false,true)}>Make a copy</button></>}
     <button onClick={()=>setConfirm(card.id)}>Remove</button></div>}
   </article>)}
  </dialog>
 </>;
}

export function KeepOrder({orderId,accessToken,product}){
 const [state,setState]=useState('');
 async function save(){
  setState('saving');
  try{
   await writeCard({id:orderId,product,order:accessToken,updated:Date.now(),title:names[product]+' · '+orderId.slice(-8)});
   setState('saved');
  }catch{setState('error');}
 }
 return <div className="keep-order">
  <button type="button" disabled={state==='saving'||state==='saved'} onClick={save}>{state==='saved'?'Saved to My Cards':'Save to My Cards'}</button>
  <a href="/card-studio#my-cards">My Cards</a>
  <p>{state==='error'?'Could not save. Keep your private link.':'Saving lets anyone using this browser open this private order.'}</p>
 </div>;
}
