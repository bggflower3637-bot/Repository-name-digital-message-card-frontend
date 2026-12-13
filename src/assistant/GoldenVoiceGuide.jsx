import React from 'react';
import artwork from './golden-guide.svg?raw';
import './GoldenVoiceGuide.css';

// The inline SVG is an authored project asset, never customer or provider markup.
export default function GoldenVoiceGuide({speaking=false,phase='listening'}){
 const label=speaking?'Speaking…':phase==='connecting'?'Connecting…':phase==='thinking'?'One moment…':phase==='idle'?'Ready when you are.':'I’m listening.';
 return <div className={'golden-voice-guide'+(speaking?' is-speaking':'')} data-voice-state={speaking?'speaking':phase}>
  <div className="golden-guide-scene" aria-hidden="true"><span className="golden-guide-halo"/><span className="golden-guide-character" dangerouslySetInnerHTML={{__html:artwork}}/><span className="golden-guide-dust">{Array.from({length:18},(_,i)=><i key={i} style={{'--x':`${(i*37)%100}%`,'--delay':`${-i*.31}s`,'--size':`${2.1+(i%3)*.65}px`,'--duration':`${3.6+(i%4)*.35}s`,'--drift':`${(i%5-2)*8}px`}}/>)}</span></div>
  <p className="golden-guide-state" role="status">{label}</p>
 </div>;
}
