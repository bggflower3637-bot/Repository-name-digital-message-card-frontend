import React from 'react';
import {createRequire} from 'node:module';
import {EventEmitter} from 'node:events';
import {render,screen,fireEvent,waitFor,act,cleanup} from '@testing-library/react';
import {test,expect,vi,beforeEach,afterEach} from 'vitest';
import App from './App';
const {bridge,boundedContext}=createRequire(import.meta.url)('../../backend/lib/live-concierge.js');
let session,upstream,ticketContext,wire=[];
class Provider extends EventEmitter {constructor(){super();this.readyState=1;this.bufferedAmount=0;upstream=this;}send(raw){const msg=JSON.parse(raw);wire.push({direction:'provider',...msg});if(msg.type==='session.instructions.append'&&msg.event_id)queueMicrotask(()=>this.emit('message',JSON.stringify({type:'session.instructions.appended',client_event_id:msg.event_id})));}close(){if(this.readyState===3)return;this.readyState=3;this.emit('close');}terminate(){this.close();}}
class Client extends EventEmitter {constructor(ui){super();this.ui=ui;this.readyState=1;}send(raw){const msg=JSON.parse(raw);wire.push({direction:'to_ui',...msg});this.ui.onmessage?.({data:raw});}close(){this.readyState=3;} }
beforeEach(()=>{
 wire=[];session=null;upstream=null;sessionStorage.clear();localStorage.clear();window.history.replaceState({},'','/card-studio');window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(){const top=this.id==='card-request-details'&&document.activeElement!==this?2000:20;return {top,bottom:top+60,left:10,right:310,width:300,height:60};});
 window.AudioContext=vi.fn(function(){return {sampleRate:24000,currentTime:0,state:'running',destination:{},resume:async()=>{},close:async()=>{},audioWorklet:{addModule:async()=>{}},createMediaStreamSource:()=>({connect(){},disconnect(){}})};});window.AudioWorkletNode=vi.fn(function(){return {port:{},connect(){},disconnect(){}};});Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:vi.fn().mockResolvedValue({getTracks:()=>[{stop(){}}]})}});
 vi.stubGlobal('fetch',vi.fn(async(url,options)=>{if(!String(url).endsWith('/live-concierge/ticket'))throw Error('QA blocks all unexpected network calls');ticketContext=boundedContext(JSON.parse(options.body).context);return {ok:true,json:async()=>({ticket:'isolated-ticket',maxSeconds:300})};}));
 vi.stubGlobal('WebSocket',class {constructor(){this.readyState=1;this.bufferedAmount=0;const ui=this;this.server=new Client(ui);session=bridge({client:this.server,context:ticketContext,apiKey:'offline-not-a-key',Socket:Provider,generate:async()=>{throw Error('QA must not generate');},onSettle:()=>{},semanticClassify:async({text})=>({status:'ok',decision:text==='네 부탁드려요'?'accept':'unclear'})});queueMicrotask(()=>{this.onopen?.();upstream.emit('open');upstream.emit('message',JSON.stringify({type:'session.started'}));});}send(raw){const msg=JSON.parse(raw);wire.push({direction:'from_ui',...msg});if(!msg.ticket)this.server.emit('message',raw);}close(){this.readyState=3;this.server.emit('close');}});
});
afterEach(async()=>{cleanup();session?.close();upstream?.emit('message',JSON.stringify({type:'session.closed'}));await new Promise(r=>setImmediate(r));vi.restoreAllMocks();vi.unstubAllGlobals();});
test.each(['예, 좋아요','아니요','네 부탁드려요','Yes, please','Sí','はい'])(
 'real bridge keeps Classic in customer control on %s',async text=>{
  render(<App/>);
  const tap=name=>fireEvent.click(screen.getByRole('button',{name}));
  fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));
  tap(/Start with your words/);
  fireEvent.change(screen.getByRole('textbox',{name:'Your message'}),{target:{value:'Happy birthday, Mom.'}});
  tap('Review wording');
  tap('Speak your language');
  tap(/(Use|Resume) voice guidance/);
  await waitFor(()=>expect(upstream).toBeTruthy());
  expect(ticketContext.manualNavigation).toBe(true);
  await act(async()=>{
   upstream.emit('message',JSON.stringify({type:'session.input_transcript.delta',delta:text}));
   await new Promise(r=>setTimeout(r,1050));
  });
  expect(screen.getByRole('log',{name:'Conversation text'})).toHaveTextContent(text);
  expect(wire.some(e=>['navigation_command','navigation_proposal','workflow_navigation'].includes(e.type))).toBe(false);
  expect(screen.queryByRole('dialog',{name:'AI navigation confirmation'})).toBeNull();
  expect(screen.getByRole('region',{name:'Message inside your card'})).toHaveTextContent('Happy birthday, Mom.');
  expect(document.getElementById('card-request-details')).toBeNull();
  tap('End voice conversation');
  expect(fetch).toHaveBeenCalledTimes(1);
 },15000);
