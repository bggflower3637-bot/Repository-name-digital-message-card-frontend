import React,{useEffect,useRef,useState} from 'react';
import {cardRecord,listCards,names,readImage,removeCard,writeCard} from './cardShelf';
import './MyCards.css';

export function useCardShelf(product,ids,state,photo){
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
  const changed=images.current.get(id)!==photo;
  const work=writeCard(data,changed?photo:undefined);
  pending.current=work;
  work.then(()=>{
   images.current.set(id,photo);
   if(current){setFailed(false);setNotice('Saved to My Cards on this browser');}
  },()=>{if(current){setFailed(true);setNotice('Could not save this card. Check your browser storage before leaving.');}});
  return ()=>{current=false;};
 },[id,signature,photo,product]);
 return {notice:data?notice:'',failed:!!data&&failed,pending};
}

export function MyCards({openCard,pending,onOpen,activeIds}){
 const dialog=useRef(null);
 const [cards,setCards]=useState(null),[error,setError]=useState(''),[confirm,setConfirm]=useState('');
 useEffect(()=>{
  if(location.hash==='#my-cards'){
   history.replaceState(null,'',location.pathname+location.search);
   show();
  }
 },[]);
 async function show(){
  onOpen();setConfirm('');setError('');setCards(null);
  dialog.current.showModal();
  try{
   await pending.current.catch(()=>setError('Your latest changes could not be saved.'));
   setCards((await listCards()).sort((a,b)=>b.updated-a.updated));
  }catch{setError('My Cards needs browser storage. Check your privacy settings.');}
 }
 async function resume(card){
  try{
   await pending.current;
   const image=card?.content.hasPhoto?await readImage(card.id):null;
   if(card?.content.hasPhoto&&!image)throw Error();
   dialog.current.close();openCard(card,image);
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
  <dialog ref={dialog} className="card-shelf" aria-label="My Cards">
   <header><h2>My Cards</h2><button aria-label="Close My Cards" onClick={()=>dialog.current.close()}>×</button></header>
   <p>Only in this browser. Anyone using it can open saved cards and photos. Clearing site data removes them.</p>
   <button className="shelf-new" onClick={()=>resume(null)}>＋ New card</button>
   {error&&<p role="alert">{error}</p>}
   {!cards&&!error&&<p>Opening your cards…</p>}
   {cards?.length===0&&<p>Your drafts will appear here as you create them.</p>}
   {cards?.map(card=><article key={card.id}>
    <div className="shelf-meta"><strong>{names[card.product]}</strong><span>{card.order?'Purchased':'Draft'} · {new Date(card.updated).toLocaleDateString()}</span></div>
    <p dir="auto">{card.title}</p>
    {confirm===card.id?<div>Remove from this browser? <button onClick={()=>setConfirm('')}>Keep</button><button onClick={()=>remove(card)}>Remove now</button></div>:
     <div>{card.order?<a href={'/success?flow='+(card.product==='quick'?'classic':card.product)+'&order_id='+encodeURIComponent(card.id)+'#session_id='+encodeURIComponent(card.order)}>View card</a>:
     <button onClick={()=>resume(card)}>Continue editing</button>}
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
