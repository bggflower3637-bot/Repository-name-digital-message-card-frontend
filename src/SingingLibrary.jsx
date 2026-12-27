import React,{useState} from 'react';

import roster from './singers.json';
export const singers=roster.map(s=>({...s,name:s.id[0].toUpperCase()+s.id.slice(1),portrait:'/singers/'+s.id+'.webp'}));
export function performer(card){
 if(card?.source!=='character')return null;
 const id=card.singerId??(card.gender==='Male'?'jae':'aria');
 return singers.find(s=>s.id===id&&s.gender===card.gender);
}
const key='dmc:paid-singing-v1';
export function savedPerformances(){
 try{
  const entries=JSON.parse(sessionStorage.getItem(key)||'[]');
  return entries.filter(c=>/^order_[a-f0-9-]{36}$/.test(c.orderId)&&typeof c.token==='string');
 }catch{return [];}
}
export function rememberPerformance(orderId,token,status){
 if(status.mode!=='singing'||status.paymentStatus!=='paid'||!token)return;
 const card={orderId,token,source:status.singer,singerId:status.singerId,gender:status.gender,songId:status.songId,ready:!!status.senderReview?.ready};
 try{sessionStorage.setItem(key,JSON.stringify([card,...savedPerformances().filter(c=>c.orderId!==orderId)].slice(0,30)));}catch{}
}
export function SavePerformance({apiBase,url,filename='DMC-singing-card.mp4'}){
 const [state,setState]=useState('idle');
 async function save(){
  setState('saving');
  try{
   const media=new URL(url,new URL(apiBase,window.location.origin));
   const response=await fetch(media.href);
   if(!response.ok)throw Error();
   const blob=await response.blob();
   if(!blob.size||!blob.type.startsWith('video/'))throw Error();
   const link=document.createElement('a');
   link.href=URL.createObjectURL(blob);link.download=filename;
   document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(link.href),60000);
   setState('idle');
  }catch{setState('error');}
 }
 return <div><button type="button" className="simple-button" onClick={save} disabled={state==='saving'}>{state==='saving'?'Preparing video…':'Save video to device'}</button>
  {state==='error'&&<p role="alert">Could not download the video. Please try again.</p>}</div>;
}
