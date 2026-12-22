import React,{useState} from 'react';

export const singers={
 Male:{name:'Jae',portrait:'/characters/asian/jae.jpg'},
 Female:{name:'Aria',portrait:'/characters/asian/aria.jpg'}
};
const key='dmc:paid-singing-v1';
export function savedPerformances(){
 try{
  const entries=JSON.parse(sessionStorage.getItem(key)||'[]');
  return entries.filter(c=>/^order_[a-f0-9-]{36}$/.test(c.orderId)&&typeof c.token==='string');
 }catch{return [];}
}
export function rememberPerformance(orderId,token,status){
 if(status.mode!=='singing'||status.paymentStatus!=='paid'||!token)return;
 const card={orderId,token,source:status.singer,gender:status.gender,songId:status.songId,ready:!!status.senderReview?.ready};
 try{sessionStorage.setItem(key,JSON.stringify([card,...savedPerformances().filter(c=>c.orderId!==orderId)].slice(0,30)));}catch{}
}
export function SavePerformance({apiBase,url}){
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
   link.href=URL.createObjectURL(blob);link.download='DMC-singing-card.mp4';
   document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(link.href),60000);
   setState('idle');
  }catch{setState('error');}
 }
 return <div><button type="button" className="simple-button" onClick={save} disabled={state==='saving'}>{state==='saving'?'Preparing video…':'Save video to device'}</button>
  {state==='error'&&<p role="alert">Could not download the video. Please try again.</p>}</div>;
}
