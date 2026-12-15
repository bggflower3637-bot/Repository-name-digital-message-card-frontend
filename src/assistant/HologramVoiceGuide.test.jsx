import React from 'react';
import {render,screen,cleanup,fireEvent,waitFor,act} from '@testing-library/react';
import {test,expect,afterEach,vi} from 'vitest';
import HologramVoiceGuide from './HologramVoiceGuide';
import {VoicePlayback} from '../voicePlayback';
import LiveConsultation from '../LiveConsultation';
import {advanceHologram} from './hologramScene.mjs';
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
test('hologram holds its orientation while listening and rotates only during speech',()=>{
 let state={angle:.35,velocity:0,glow:0,time:0};
 for(let i=0;i<100;i++)state=advanceHologram(state,.02,false);
 expect(state.angle).toBe(.35);expect(state.time).toBeGreaterThan(0);
 for(let i=0;i<100;i++)state=advanceHologram(state,.02,true);
 expect(state.angle).toBeGreaterThan(.7);expect(state.glow).toBeGreaterThan(.9);
 const moving=state.angle;for(let i=0;i<6;i++)state=advanceHologram(state,.02,false);expect(state.velocity).toBe(0);expect(state.angle-moving).toBeLessThan(.07);const orientation=state.angle;state=advanceHologram(state,.02,false);expect(state.angle).toBe(orientation);
 expect(advanceHologram(state,.02,true,true).angle).toBe(orientation);
});
test('hologram rotation state follows playback state, not an open connection',()=>{
 const {container,rerender}=render(<HologramVoiceGuide phase="connecting"/>);
 expect(screen.getByRole('status')).toHaveTextContent('Connecting');expect(screen.getByRole('status')).toHaveClass('hologram-sr-only');
 expect(container.firstChild).not.toHaveClass('is-speaking');
 rerender(<HologramVoiceGuide phase="listening" speaking/>);
 expect(container.firstChild).toHaveClass('is-speaking');
 expect(screen.getByRole('status')).toHaveTextContent('Speaking');
 rerender(<HologramVoiceGuide phase="listening"/>);
 expect(container.firstChild).not.toHaveClass('is-speaking');
 expect(screen.getByRole('status')).toHaveTextContent('listening');
});
test('live audio messages light the character only during scheduled playback and stop removes it',async()=>{
 const sources=[];const audio={currentTime:0,state:'running',sampleRate:24000,destination:{},resume:async()=>{},close:async()=>{},audioWorklet:{addModule:async()=>{}},createMediaStreamSource:()=>({connect(){},disconnect(){}}),createBuffer:(_channels,length)=>({duration:length/24000,getChannelData:()=>new Float32Array(length)}),createBufferSource:()=>{const node={connect(){},disconnect(){},start(){},stop:vi.fn()};sources.push(node);return node;}};
 vi.stubGlobal('AudioContext',function(){return audio;});vi.stubGlobal('AudioWorkletNode',function(){return {port:{},connect(){},disconnect(){}};});
 const previous=navigator.mediaDevices;Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}});
 let socket;vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();socket=this;}close(){}});vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:'test'})}));
 try{
  const renderStage=stage=><div className="simple-app"><textarea id="singing-lyrics" aria-label="Test lyrics" defaultValue="private words"/><LiveConsultation guided apiBase="/api" context={{assistantVersion:1,screen:{schemaVersion:1,stage,product:stage==="choose"?"unselected":"classic"}}}/></div>;
  const {container,rerender}=render(renderStage("choose"));fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await waitFor(()=>expect(socket).toBeDefined());
  act(()=>{socket.onmessage({data:JSON.stringify({type:'ready',maxSeconds:300})});socket.onmessage({data:JSON.stringify({type:'audio',audio:btoa('\0\x20'.repeat(2400))})});});
  expect(document.body.querySelector('.hologram-voice-guide')).not.toHaveClass('is-speaking');
  audio.currentTime=.18;await waitFor(()=>expect(document.body.querySelector('.hologram-voice-guide')).toHaveClass('is-speaking'));
  audio.currentTime=.3;await waitFor(()=>expect(document.body.querySelector('.hologram-voice-guide')).not.toHaveClass('is-speaking'));
  const lyricsField=screen.getByLabelText('Test lyrics');
  lyricsField.getBoundingClientRect=()=>({top:30,bottom:90,left:10,right:310,width:300,height:60});
  const changingPanel=document.createElement('div');container.querySelector('.simple-app').append(changingPanel);
  const pulse=setInterval(()=>{changingPanel.replaceChildren(document.createElement('span'));},30);
  try{fireEvent.scroll(window);await waitFor(()=>expect(socket.send.mock.calls.some(([raw])=>{const m=JSON.parse(raw);return m.type==='viewport_context'&&m.visible.includes('lyrics');})).toBe(true),{timeout:700});}finally{clearInterval(pulse);}
  act(()=>socket.onmessage({data:JSON.stringify({type:'viewport_ack',visible:['lyrics'],above:[],below:[]})}));expect(document.querySelector('.live-consultation')).toHaveAttribute('data-guide-visible','lyrics');
  lyricsField.getBoundingClientRect=()=>({top:window.innerHeight+40,bottom:window.innerHeight+100,left:10,right:310,width:300,height:60});
  fireEvent.scroll(window);await waitFor(()=>expect(socket.send.mock.calls.some(([raw])=>{const m=JSON.parse(raw);return m.type==='viewport_context'&&m.below.includes('lyrics')&&!m.visible.includes('lyrics');})).toBe(true));
  fireEvent.focusIn(screen.getByLabelText('Test lyrics'));await waitFor(()=>expect(socket.send).toHaveBeenCalledWith(JSON.stringify({type:'control_context',target:'lyrics'})),{timeout:3500});expect(JSON.stringify(socket.send.mock.calls)).not.toContain('private words');
  act(()=>socket.onmessage({data:JSON.stringify({type:'audio',audio:btoa('\0\x20'.repeat(2400)),revision:0})}));
  // Even a deliberate scroll to different controls must preserve current audio.
  const stoppedBeforeScroll=sources.reduce((sum,node)=>sum+node.stop.mock.calls.length,0);
  fireEvent.wheel(window);fireEvent.scroll(window);fireEvent.touchMove(window);fireEvent.scroll(window);
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,650));});
  expect(socket.send.mock.calls.filter(([raw])=>JSON.parse(raw).type==='view_transition')).toHaveLength(0);
  expect(sources.reduce((sum,node)=>sum+node.stop.mock.calls.length,0)).toBe(stoppedBeforeScroll);
  audio.currentTime=.48;rerender(renderStage('story'));
  await waitFor(()=>expect(socket.send.mock.calls.some(([raw])=>JSON.parse(raw).type==='view_transition')).toBe(true),{timeout:2000});
  const revision=socket.send.mock.calls.map(([raw])=>JSON.parse(raw)).findLast(m=>m.type==='view_transition').revision;
  expect(socket.send.mock.calls.map(([raw])=>JSON.parse(raw)).findLast(m=>m.type==='view_transition').settled).toBe(false);
  expect(socket.send.mock.calls.some(([raw])=>JSON.parse(raw).type==='view_arrived')).toBe(false);
  // Scrolls during a real stage transition cannot restart its revision/timer.
  fireEvent.scroll(window);fireEvent.scroll(window);
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,400));});
  expect(socket.send.mock.calls.filter(([raw])=>JSON.parse(raw).type==='view_transition')).toHaveLength(1);
  const before=sources.length;expect(sources.at(-1).stop).toHaveBeenCalled();
  act(()=>{socket.onmessage({data:JSON.stringify({type:'viewport_ack',visible:['lyrics'],above:[],below:[]})});socket.onmessage({data:JSON.stringify({type:'audio',audio:btoa('\0\x20'.repeat(2400)),revision})});socket.onmessage({data:JSON.stringify({type:'transcript',role:'assistant',delta:'obsolete screen sentence',revision:0})});});
  expect(sources).toHaveLength(before);expect(screen.queryByText('obsolete screen sentence')).not.toBeInTheDocument();
  await waitFor(()=>expect(socket.send.mock.calls.some(([raw])=>{const m=JSON.parse(raw);return m.type==='view_arrived'&&m.revision===revision;})).toBe(true),{timeout:2000});
  act(()=>{socket.onmessage({data:JSON.stringify({type:'playback_ready',revision})});socket.onmessage({data:JSON.stringify({type:'audio',audio:btoa('\0\x20'.repeat(2400)),revision})});});expect(sources).toHaveLength(before+1);
  expect(document.querySelector('.golden-guide-stop')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Stop AI voice guide'}));expect(document.body.querySelector('.hologram-voice-guide')).toBeNull();
 }finally{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:previous});}
});
test('actual audio clock controls speaking including cushion, gaps, suspend and cleanup',()=>{
 const audio={currentTime:0,state:'running',destination:{},createBuffer:(_channels,length)=>({duration:length/24000,getChannelData:()=>new Float32Array(length)}),createBufferSource:()=>({connect(){},disconnect(){},start(){},stop(){}})};
 const playback=new VoicePlayback(audio);playback.append(btoa('\0\x20'.repeat(2400)));
 expect(playback.isPlaying()).toBe(false);audio.currentTime=.18;expect(playback.isPlaying()).toBe(true);
 audio.state='suspended';expect(playback.isPlaying()).toBe(false);audio.state='running';audio.currentTime=.3;expect(playback.isPlaying()).toBe(false);
 playback.append(btoa('\0\x20'.repeat(2400)));audio.currentTime=.47;expect(playback.isPlaying()).toBe(true);
 playback.clear();expect(playback.isPlaying()).toBe(false);
});
