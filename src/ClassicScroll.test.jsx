import React from 'react';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,test,vi} from 'vitest';
import flights from './drone-catalog.json';
import SimpleStudio from './SimpleStudio';
import {viewportContext} from './assistant/viewportContext.mjs';

const first={stage:'draft',title:'A letter',message:'My card message',script:'My spoken words',reply:'Ready.',tone:'warm',musicEnabled:true,voiceStyle:'female_soft',backgroundId:'blossoms'};
const button=name=>screen.getByRole('button',{name});
const preview=()=>screen.getByRole('region',{name:'Preview'});
function open(manual){
 render(<SimpleStudio assistantV1 apiBase="/api"/>);
 fireEvent.click(screen.getByRole('link',{name:manual?'Create it myself':'Create with AI help'}));
 fireEvent.click(button(/01 \/ CLASSIC/));
}
function checkOrder(text){
 const music=screen.getByLabelText('Choose background music');
 const video=screen.getByLabelText('Choose background video');
 expect(music).toBeEnabled();expect(video).toBeEnabled();
 expect(music.compareDocumentPosition(video)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(video.compareDocumentPosition(preview())&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(preview()).toHaveTextContent(text);
 expect(screen.queryByRole('button',{name:/^Continue|Refine my recommendation|Start a new idea/})).toBeNull();
 expect(screen.queryByLabelText(/Music you have in mind/)).toBeNull();
}
beforeEach(()=>{
 sessionStorage.clear();localStorage.clear();
 window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();
 vi.stubGlobal('fetch',vi.fn());
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});

test('own words reveal editable choices immediately; preview follows changes with production still gated',()=>{
 open(true);
 const editor=screen.getByLabelText('Your message');
 fireEvent.change(editor,{target:{value:'My own words'}});
 checkOrder('My own words');
 expect(button(flights[0].name)).toHaveAttribute('aria-pressed','true');
 expect(preview().querySelector('video')).toHaveAttribute('src','/video-library/'+flights[0].file);
 fireEvent.change(screen.getByLabelText('Choose background music'),{target:{value:'romantic'}});
 fireEvent.click(button('Cloud drift'));
 fireEvent.change(editor,{target:{value:'Revised words'}});
 expect(preview()).toHaveTextContent('Revised words');
 fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));
 expect(editor).toHaveValue('Revised words');
 expect(editor).toBeVisible();
 expect(preview()).toHaveTextContent('Revised words');
 expect(screen.getByLabelText('Choose background music')).toHaveValue('romantic');
 expect(within(preview()).getByLabelText('Preview background').getAttribute('src')).toContain('cloud');
 expect(preview()).toHaveTextContent('Cloud drift');
 fireEvent.click(screen.getByLabelText('Include background music'));
 expect(preview()).toHaveTextContent('No background music');
 expect(button(/Buy Classic/)).toBeEnabled();
 expect(screen.queryByText('Request details')).toBeNull();
 expect(screen.queryByLabelText('Order number')).toBeNull();
 expect(screen.queryByRole('button',{name:/Approve &/})).toBeNull();
 expect(fetch).not.toHaveBeenCalled();
});

test('typed draft waits for acceptance; words and independent script survive scene and wording edits',async()=>{
 fetch.mockResolvedValue({ok:true,json:async()=>({ok:true,textChat:true,plan:first})});
 open(false);
 fireEvent.change(screen.getByLabelText('Message AI Help'),{target:{value:'A letter please'}});
 fireEvent.click(button('Send'));
 const apply=await screen.findByRole('button',{name:'Use this draft'});
 expect(screen.queryByLabelText('Choose background music')).toBeNull();
 fireEvent.click(apply);checkOrder(first.message);
 expect(button(flights[0].name)).toHaveAttribute('aria-pressed','true');
 expect(preview().querySelector('video')).toHaveAttribute('src','/video-library/'+flights[0].file);
 fireEvent.click(button('Edit'));
 fireEvent.change(screen.getByLabelText('Message inside your card'),{target:{value:'Adjusted wording'}});
 expect(preview()).toHaveTextContent('Adjusted wording');
 expect(screen.getByLabelText('Your message')).toHaveValue(first.script);
 fireEvent.click(button('Done'));
 expect(fetch).toHaveBeenCalledTimes(1);
});
test('voice delivers directly into a scrollable card without moving, including after customer media selection',async()=>{
 let socket;
 vi.stubGlobal('WebSocket',class{constructor(){socket=this;}readyState=1;send=vi.fn();close(){}});
 vi.stubGlobal('AudioContext',class{sampleRate=24000;resume=async()=>{};close=async()=>{};audioWorklet={addModule:async()=>{}};createMediaStreamSource(){return {connect(){},disconnect(){}};}});
 vi.stubGlobal('AudioWorkletNode',class{port={};connect(){}disconnect(){}});
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[]})}});
 fetch.mockResolvedValue({ok:true,json:async()=>({ticket:'fixture'})});
 open(false);
 fireEvent.click(button('Use voice guidance'));
 await waitFor(()=>expect(socket?.onmessage).toBeTruthy());
 const emit=data=>act(()=>{socket.onmessage({data:JSON.stringify(data)});});
 emit({type:'ready'});
 const plan=message=>emit({type:'plan',mode:'quick',draftId:'id',plan:{...first,message}});
 const animate=vi.fn(()=>({finished:Promise.resolve(),cancel(){}}));
 document.getElementById('create-card').animate=animate;
 plan('Voice draft');checkOrder('Voice draft');
 expect(button(flights[0].name)).toHaveAttribute('aria-pressed','true');
 expect(preview().querySelector('video')).toHaveAttribute('src','/video-library/'+flights[0].file);
 fireEvent.click(button('Cloud drift'));
 fireEvent.change(screen.getByLabelText('Choose background music'),{target:{value:'romantic'}});
 plan('New voice draft');checkOrder('New voice draft');
 expect(screen.getByLabelText('Choose background music')).toHaveValue('romantic');
 expect(preview()).toHaveTextContent('Cloud drift');
 emit({type:'navigation_command',id:'nav',target:'advance_classic'});
 expect(animate).not.toHaveBeenCalled();
 const box=document.querySelector('[data-card-preview]');
 box.getBoundingClientRect=()=>({top:60,bottom:310,height:250,width:250,left:0,right:250});
 expect(viewportContext().visible).toContain('classic_preview');
 expect(viewportContext().visible).not.toContain('classic_next');
 expect(fetch).toHaveBeenCalledTimes(1);
});

test('Classic offers portrait landscapes, theme filtering and full-resolution selection without changing music',()=>{
 open(true);
 fireEvent.change(screen.getByLabelText('Your message'),{target:{value:'Our next trip'}});
 const music=screen.getByLabelText('Choose background music');
 fireEvent.change(music,{target:{value:'romantic'}});
 const scene=screen.getByLabelText('Choose background video');
 expect(scene.options.length).toBeGreaterThanOrEqual(18);
 expect(scene.value).toBe(flights[0].id);
 fireEvent.click(button('Mountains'));
 fireEvent.click(button(/Zhangjiajie/));
 expect(preview().querySelector('video')).toHaveAttribute('src','/video-library/sky-pillars.mp4');
 fireEvent.click(button('Ocean'));
 fireEvent.click(button(/Bali/));
 expect(preview()).toHaveTextContent('Turquoise cove');
 expect(preview().querySelector('video')).toHaveAttribute('poster','/video-library/bali-cove.jpg');
 expect(music.value).toBe('romantic');
 expect(preview()).toHaveTextContent('Our next trip');
 fireEvent.change(scene,{target:{value:'daisies'}});
 expect(button('Daisies in bloom')).toHaveAttribute('aria-pressed','true');
});

test('Drone flights filters Classic footage and preserves music and message',()=>{
 open(true);
 fireEvent.change(screen.getByLabelText('Your message'),{target:{value:'Here we go'}});
 fireEvent.change(screen.getByLabelText('Choose background music'),{target:{value:'romantic'}});
 fireEvent.click(button('Drone flights'));
 expect(document.querySelectorAll('.scene-choice').length).toBeGreaterThanOrEqual(15);
 expect(screen.queryByRole('button',{name:/Yosemite/})).toBeNull();
 fireEvent.click(button('Emerald shoreline'));
 expect(preview().querySelector('video')).toHaveAttribute('src','/video-library/emerald-surf.mp4');
 expect(preview().querySelector('audio')).toHaveAttribute('src','/collection/romantic.mp3');
 expect(preview()).toHaveTextContent('Here we go');
 expect(preview()).toHaveTextContent('Jack The Human');
 expect(preview().querySelector('a')).toHaveAttribute('href','/flights.html#emerald-surf');
 fireEvent.click(button('All scenes'));
 expect(button('Emerald shoreline')).toHaveAttribute('aria-pressed','true');
});

test('All scenes starts at the first drone on entry and after a non-drone selection',()=>{
 vi.spyOn(HTMLElement.prototype,'offsetLeft','get').mockImplementation(function(){
  return this.classList.contains('scene-choice')?Array.from(this.parentNode.children).indexOf(this)*250:0;
 });
 open(true);
 fireEvent.change(screen.getByLabelText('Your message'),{target:{value:'Our adventure'}});
 const gallery=document.querySelector('.scene-grid');
 const menu=screen.getByLabelText('Choose background video');
 expect(button('All scenes')).toHaveAttribute('aria-pressed','true');
 expect(Array.from(gallery.children).slice(0,flights.length).map(el=>el.getAttribute('aria-label'))).toEqual(flights.map(f=>f.name));
 expect(Array.from(menu.options).slice(0,flights.length).map(el=>el.value)).toEqual(flights.map(f=>f.id));
 expect(gallery.scrollLeft).toBe(0);
 expect(menu.value).toBe(flights[0].id);
 const second=button(flights[1].name);
 fireEvent.click(second);
 expect(second.querySelector('video')).toHaveAttribute('src','/video-library/'+flights[1].file);
 expect(button(flights[0].name).querySelector('video')).toBeNull();
 expect(gallery.scrollLeft).toBe(0);
 gallery.scrollLeft=250;
 fireEvent.click(button(flights[2].name));
 expect(gallery.scrollLeft).toBe(250);
 expect(gallery.querySelector('video').parentElement).toBe(button(flights[2].name));
 fireEvent.click(button('Flowers'));
 fireEvent.click(button('Daisies in bloom'));
 fireEvent.click(button('All scenes'));
 expect(gallery.scrollLeft).toBe(0);
 expect(menu.value).toBe('daisies');
 fireEvent.change(menu,{target:{value:'sky-pillars'}});
 expect(gallery.scrollLeft).toBeGreaterThan(0);
});

test('Classic autoplays the default drone silently before any scene tap and switches from the menu',()=>{
 const pause=vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
 const play=vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
 open(true);
 fireEvent.change(screen.getByLabelText('Your message'),{target:{value:'A summer day'}});
 const music=screen.getByLabelText('Choose background music').value;
 const clips=()=>document.querySelectorAll('.scene-choice video');
 expect(document.querySelector('audio[autoplay]')).toBeNull();
 expect(clips()).toHaveLength(1);
 const clip=button(flights[0].name).querySelector('video');
 expect(clip.muted).toBe(true);
 expect(clip.loop).toBe(true);
 expect(clip.autoplay).toBe(true);
 expect(clip.playsInline).toBe(true);
 expect(clip.src).toContain(flights[0].file);
 fireEvent.click(button(flights[0].name));
 expect(play.mock.contexts).toContain(clip);
 fireEvent.click(button(flights[1].name));
 expect(pause.mock.contexts).toContain(clip);
 expect(clips()).toHaveLength(1);
 expect(clips()[0].src).toContain(flights[1].file);
 fireEvent.change(screen.getByLabelText('Choose background video'),{target:{value:'sky-pillars'}});
 expect(clips()).toHaveLength(1);
 expect(clips()[0].src).toContain('sky-pillars.mp4');
 expect(preview().querySelector('video').src).toEqual(clips()[0].src);
 expect(screen.getByLabelText('Choose background music')).toHaveValue(music);
 expect(preview()).toHaveTextContent('A summer day');
 expect(play.mock.contexts.every(el=>el===clip)).toBe(true);
 fireEvent.click(button('Flowers'));
 expect(clips()).toHaveLength(0);
});

test('offscreen Classic sample pauses and resumes when visible again',()=>{
 const observers=new Map();
 vi.stubGlobal('IntersectionObserver',class{
  constructor(callback){this.callback=callback;}
  observe(el){observers.set(el,this.callback);}
  disconnect(){}
 });
 const pause=vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
 const play=vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
 open(true);
 fireEvent.change(screen.getByLabelText('Your message'),{target:{value:'Sea day'}});
 const clip=button(flights[0].name).querySelector('video');
 const update=visible=>act(()=>observers.get(clip)([{target:clip,isIntersecting:visible}]));
 update(true);
 expect(play.mock.contexts).toContain(clip);
 pause.mockClear();
 update(false);
 expect(pause.mock.contexts).toContain(clip);
 play.mockClear();
 update(true);
 expect(play.mock.contexts).toEqual([clip]);
});

// A mobile tap starts and ends at the same viewport coordinates. Sliding the
// editor beneath it can activate the adjacent voice or miss the video tile.
test.each(['Classic','Talking Photo'])('%s controls stay in place throughout entry',kind=>{
 const animations=[];
 const old=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'animate');
 Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:function(frames){
  if(this.id==='create-card')animations.push(frames);
  return {finished:Promise.resolve(),cancel:vi.fn()};
 }});
 try{
  render(<SimpleStudio assistantV1 apiBase="/api"/>);
  fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));
  fireEvent.click(button(kind==='Classic'?/01 \/ CLASSIC/:/02 \/ TALKING PHOTO/));
  fireEvent.change(screen.getByLabelText('Your message'),{target:{value:'Happy birthday!'}});
  if(kind==='Talking Photo'){
   fireEvent.click(button('Review wording'));
   const male=screen.getByRole('radio',{name:'Male Ash'});
   fireEvent.click(male);
   expect(male).toBeChecked();
   expect(screen.getByRole('radio',{name:'Female Coral'})).not.toBeChecked();
   expect(screen.getByText(/Voice · Ash/)).toBeVisible();
  }else{
   for(const scene of [flights[1],flights[0],flights[1]])fireEvent.click(button(scene.name));
   expect(button(flights[1].name)).toHaveAttribute('aria-pressed','true');
   expect(preview().querySelector('video').src).toContain(flights[1].file);
  }
  expect(fetch).not.toHaveBeenCalled();
  for(const frames of animations){
   expect(frames.map(f=>f.transform||'none')).toEqual(frames.map(()=> 'none'));
  }
 }finally{
  if(old)Object.defineProperty(HTMLElement.prototype,'animate',old);
  else delete HTMLElement.prototype.animate;
 }
});
