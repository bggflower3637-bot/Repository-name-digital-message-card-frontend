import React,{useEffect,useRef} from 'react';
import {advanceHologram,drawHologram} from './hologramScene.mjs';
import './HologramVoiceGuide.css';
export default function HologramVoiceGuide({speaking=false,phase='listening',standby=false}){
 const canvas=useRef(null),speakingRef=useRef(speaking);speakingRef.current=speaking;
 const standbyRef=useRef(standby);standbyRef.current=standby;
 const scene=useRef({angle:.35,velocity:0,glow:0,time:0});
 useEffect(()=>{
  if(typeof window.CanvasRenderingContext2D!=='function')return;
  const element=canvas.current,ctx=element?.getContext('2d');if(!ctx)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);element.width=180*dpr;element.height=180*dpr;ctx.scale(dpr,dpr);
  const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');let frame,last=performance.now(),stopped=false;
  function tick(now){if(stopped||document.hidden)return;scene.current=advanceHologram(scene.current,(now-last)/1000,speakingRef.current,media?.matches,standbyRef.current);last=now;drawHologram(ctx,scene.current,media?.matches);frame=requestAnimationFrame(tick);}
  const visibility=()=>{cancelAnimationFrame(frame);if(!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}};
  frame=requestAnimationFrame(tick);document.addEventListener('visibilitychange',visibility);
  return()=>{stopped=true;cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);};
 },[]);
 const label=speaking?'Speaking…':phase==='connecting'?'Connecting…':phase==='thinking'?'One moment…':phase==='idle'?'Ready when you are.':'I’m listening.';
 return <div className={'hologram-voice-guide'+(speaking?' is-speaking':'')} data-voice-state={speaking?'speaking':phase}><div className="hologram-scene" aria-hidden="true"><span className="hologram-aura"/><canvas ref={canvas} className="hologram-canvas"/></div><p className="hologram-state hologram-sr-only" role="status">{label}</p></div>;
}
