import React,{useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import './ConversationWindow.css';

export default function ConversationWindow({enabled,open,request,active,onClose,children}){
 const [small,setSmall]=useState(false);
 const [top,setTop]=useState(false);
 const panel=useRef(null),space=useRef(null);
 useLayoutEffect(()=>{if(open)setSmall(false);},[request,open]);
 useLayoutEffect(()=>{
  if(!open||!enabled)return;
  const node=panel.current,view=window.visualViewport;
  function fit(){
   const height=view?.height||window.innerHeight;
   node.style.setProperty('--available',height+'px');
   node.style.setProperty('--edge-top',(view?.offsetTop||0)+'px');
   node.style.setProperty('--edge-bottom',Math.max(0,window.innerHeight-height-(view?.offsetTop||0))+'px');
   const input=document.activeElement;
   if(input?.matches('input,textarea,[contenteditable=true]')&&!node.contains(input)){
    const field=input.getBoundingClientRect(),box=node.getBoundingClientRect();
    if(field.bottom>box.top-8&&field.top<box.bottom+8)
     setTop(field.top+field.height/2>(view?.offsetTop||0)+height/2);
   }
  }
  fit();
  let frame;
  const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(fit);};
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
   if(space.current)space.current.style.height=(node.offsetHeight+20)+'px';
   window.dispatchEvent(new Event('conversation-layout'));
  }):null;
  resize?.observe(node);
  document.addEventListener('focusin',update);
  view?.addEventListener('resize',fit);
  view?.addEventListener('scroll',fit);
  window.addEventListener('resize',fit);
  return ()=>{
   resize?.disconnect();cancelAnimationFrame(frame);
   document.removeEventListener('focusin',update);
   view?.removeEventListener('resize',fit);
   view?.removeEventListener('scroll',fit);
   window.removeEventListener('resize',fit);
  };
 },[enabled,open]);
 useLayoutEffect(()=>{
  if(!open)return;
  const log=panel.current?.querySelector('[role=log]');
  if(log&&!small)log.scrollTop=log.scrollHeight;
  window.dispatchEvent(new Event('conversation-layout'));
 },[small,top,open,active]);
 if(!enabled)return children;
 if(!open)return null;
 return createPortal(<><div aria-hidden="true" ref={space} className="conversation-space"/>
 <section ref={panel} role="region" aria-label="AI conversation" id="online-assistant-panel"
  className={'conversation-window'+(small?' collapsed':'')+(top?' at-top':'')}
  onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setSmall(true);}}}>
  <header>
   <button type="button" aria-expanded={!small} aria-label={small?'Expand AI conversation':'Minimize AI conversation'} onClick={()=>setSmall(!small)}>
    <span className="conversation-mark" aria-hidden="true">{active?'●':'✦'}</span>
    {small&&active?'Voice on':'AI Help'}
    <span aria-hidden="true">{small?'+':'−'}</span>
   </button>
   {!small&&<button type="button" aria-label={top?'Move conversation down':'Move conversation up'} onClick={()=>setTop(!top)}>{top?'↓':'↑'}</button>}
   <button type="button" aria-label={active?'End voice and close AI conversation':'Close AI conversation'} onClick={onClose}>×</button>
  </header>
  <div hidden={small}>{children}</div>
 </section></>,document.body);
}
