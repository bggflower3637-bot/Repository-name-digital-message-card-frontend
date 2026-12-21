import React,{useEffect,useState} from 'react';
import {photoTime} from './photo-time.mjs';

export default function PhotoTime({value,subject,apiBase,onEdit,onApply}){
 const {seconds,max,over,limit}=photoTime(value,subject);
 const [pending,setPending]=useState(false),[error,setError]=useState(''),[proposal,setProposal]=useState('');
 useEffect(()=>{setError('');setProposal('');},[value,subject]);
 const [source,setSource]=useState('');
 async function shorten(){
  setPending(true);setError('');setProposal('');setSource(value);
  try{
   const r=await fetch(apiBase+'/card-concierge',{method:'POST',headers:{'Content-Type':'application/json'},
    signal:AbortSignal.timeout(75000),body:JSON.stringify({mode:'photo',photoSubject:subject,story:value,shortenPhoto:true})});
   const result=await r.json(),words=result.plan?.script?.trim();
   if(!r.ok||!result.ok||!words||photoTime(words,subject).over)throw Error();
   setProposal(words);
  }catch{setError('We couldn’t shorten this enough. Your original is safe. Edit it or try again.');}
  finally{setPending(false);}
 }
 const color=over?'#a42532':seconds>max*.75?'#905000':'#246449';
 return <div className="photo-time" style={{margin:'12px 0',fontSize:15,lineHeight:1.5,fontWeight:500}}>
  <strong style={{color,fontVariantNumeric:'tabular-nums'}}>Estimated duration · {seconds} / {max} sec</strong>
  <div style={{height:5,background:'#eae3de',borderRadius:5,margin:'7px 0'}}><div style={{background:color,height:'100%',width:Math.min(100,100*seconds/max)+'%',borderRadius:5}}/></div>
  <small>{subject==='pet'?'Pet video · 10 seconds':'Includes 3 seconds for the ending'} · {value.trim().length} / {limit} characters</small>
  {over&&<>
   <p role="status">{seconds>max?'Over the time limit.':'Over the character limit.'} Shorten your spoken message to continue.</p>
   <button type="button" className="primary-button" disabled={pending} onClick={shorten}>{pending?'Shortening…':'Shorten with AI'}</button>
   <button type="button" className="text-button" onClick={onEdit}>Edit myself</button>
   <div><small>Shortening sends these words to our AI provider.</small></div>
   {source===value&&error&&<p role="alert">{error}</p>}
   {source===value&&proposal&&!photoTime(proposal,subject).over&&<div><p dir="auto">{proposal}</p>
    <button type="button" className="primary-button" onClick={()=>onApply(proposal)}>Use shorter version · {photoTime(proposal,subject).seconds} sec</button></div>}
  </>}
 </div>;
}
