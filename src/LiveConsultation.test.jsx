import React from "react";
import {render,screen,fireEvent,waitFor,cleanup} from "@testing-library/react";
import {vi,afterEach,test,expect} from "vitest";
import LiveConsultation from "./LiveConsultation";
function setupAudio(){const stop=vi.fn(),close=vi.fn().mockResolvedValue();window.AudioContext=vi.fn(function(){return {sampleRate:24000,resume:vi.fn().mockResolvedValue(),close,audioWorklet:{addModule:vi.fn().mockResolvedValue()},createMediaStreamSource:()=>({connect:vi.fn(),disconnect:vi.fn()})};});window.AudioWorkletNode=vi.fn(function(){return {port:{},connect:vi.fn(),disconnect:vi.fn()};});Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:vi.fn().mockResolvedValue({getTracks:()=>[{stop}]})}});return {stop,close};}
test('exhausted guest access explains the phone link before requesting microphone',async()=>{
 setupAudio();global.fetch=vi.fn().mockResolvedValue({ok:false,status:403,json:async()=>({code:'VOICE_TRIAL_EXHAUSTED',error:'All guest voice trial places have been used.'})});
 render(<LiveConsultation apiBase="/api" context={{}}/>);fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await screen.findByText(/Open your approved voice test link on this phone/);expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();expect(screen.queryByText('Use voice on my phone')).toBeNull();
});
test('approved access can be exposed for another owned device without starting a call',async()=>{
 localStorage.setItem('dmc:voice-access',JSON.stringify({code:'a'.repeat(64),expiresAt:Date.now()+60000}));global.fetch=vi.fn();render(<LiveConsultation apiBase="/api" context={{}}/>);
 const details=screen.getByText('Use voice on my phone').closest('details');details.open=true;fireEvent(details,new Event('toggle'));expect(await screen.findByRole('textbox',{name:'Private voice test link'})).toHaveValue('https://dmcgreetings.com/card-studio#voice_review='+'a'.repeat(64));expect(fetch).not.toHaveBeenCalled();
});
afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();sessionStorage.clear();localStorage.clear();});

test('resuming voice carries the previous customer words and conversation into the new admission',async()=>{
 setupAudio();const sockets=[];vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();this.close=vi.fn();sockets.push(this);}});global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:'test'})});const {act}=await import('@testing-library/react');
 render(<LiveConsultation guided apiBase="/api" context={{entryGuide:true,mode:'photo'}}/>);fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await waitFor(()=>expect(sockets).toHaveLength(1));act(()=>{sockets[0].onmessage({data:JSON.stringify({type:'ready'})});sockets[0].onmessage({data:JSON.stringify({type:'transcript',role:'user',delta:'엄마 생일 카드예요'})});});fireEvent.click(screen.getByRole('button',{name:'End voice conversation'}));fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));const c=JSON.parse(fetch.mock.calls[1][1].body).context;expect(c.resuming).toBe(true);expect(c.story).toBe('엄마 생일 카드예요');expect(c.history).toContainEqual({role:'user',content:'엄마 생일 카드예요'});
});
test("preview admission happens before microphone permission and denial leaves text usable",async()=>{
 const {close}=setupAudio();global.fetch=vi.fn().mockResolvedValue({ok:false,json:async()=>({error:"Voice preview requires a review link."})});
 render(<LiveConsultation apiBase="https://api.example.test" context={{mode:"quick"}} onPlan={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Talk to the card assistant"}));await screen.findByText("Voice preview requires a review link.");expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();expect(close).toHaveBeenCalled();expect(screen.getByRole("button",{name:"Talk to the card assistant"})).toBeEnabled();
});

test.each([90,300,600])("the %s-second consultation warns and retains the conversation after releasing media",async seconds=>{
 const {stop,close}=setupAudio(),onHandoff=vi.fn();let socket;
 vi.stubGlobal("WebSocket",class {constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();this.close=vi.fn();socket=this;}});
 global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:"test"})});
 render(<LiveConsultation apiBase="https://api.example.test" context={{}} onPlan={vi.fn()} onHandoff={onHandoff}/>);
 fireEvent.click(screen.getByRole("button",{name:"Talk to the card assistant"}));await waitFor(()=>expect(socket).toBeDefined());
 const {act}=await import("@testing-library/react");vi.useFakeTimers();
 act(()=>{socket.onmessage({data:JSON.stringify({type:"ready",maxSeconds:seconds})});socket.onmessage({data:JSON.stringify({type:"transcript",role:"user",delta:"A card for Mom"})});vi.advanceTimersByTime((seconds-20)*1000);});
 expect(screen.getByText(/Wrapping up — 20s/)).toBeVisible();expect(stop).not.toHaveBeenCalled();
 act(()=>vi.advanceTimersByTime(20000));
 expect(screen.getByText(/This short voice preview has ended/)).toBeVisible();expect(screen.getByText("A card for Mom")).toBeVisible();expect(stop).toHaveBeenCalled();expect(close).toHaveBeenCalled();expect(onHandoff).toHaveBeenCalledTimes(1);expect(screen.getByRole("button",{name:"Talk to the card assistant"})).toBeEnabled();
});
test("microphone refusal releases the audio context and gives an actionable fallback",async()=>{
 const {close}=setupAudio();global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:"test"})});navigator.mediaDevices.getUserMedia.mockRejectedValue(Object.assign(Error("denied"),{name:"NotAllowedError"}));
 render(<LiveConsultation apiBase="https://api.example.test" context={{}} onPlan={vi.fn()}/>);fireEvent.click(screen.getByRole("button",{name:"Talk to the card assistant"}));await screen.findByText(/Microphone access was not allowed/);expect(close).toHaveBeenCalled();
});
test("ending while microphone permission is pending stops late tracks",async()=>{
 const {stop}=setupAudio();let resolve;global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:"test"})});navigator.mediaDevices.getUserMedia.mockImplementation(()=>new Promise(r=>resolve=r));
 render(<LiveConsultation apiBase="https://api.example.test" context={{}} onPlan={vi.fn()}/>);fireEvent.click(screen.getByRole("button",{name:"Talk to the card assistant"}));await waitFor(()=>expect(resolve).toBeTypeOf("function"));fireEvent.click(screen.getByRole("button",{name:"End voice conversation"}));resolve({getTracks:()=>[{stop}]});await waitFor(()=>expect(stop).toHaveBeenCalled());
});
test("a voice recommendation is displayed for review and stopping releases media",async()=>{
 const {stop,close}=setupAudio(),onPlan=vi.fn(),onActiveChange=vi.fn();let socket;
 vi.stubGlobal("WebSocket",class {constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();this.close=vi.fn();socket=this;}});
 global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:"test"})});
 render(<LiveConsultation apiBase="https://api.example.test" context={{}} onPlan={onPlan} onActiveChange={onActiveChange}/>);fireEvent.click(screen.getByRole("button",{name:"Talk to the card assistant"}));await waitFor(()=>expect(socket).toBeDefined());
 const {act}=await import("@testing-library/react");act(()=>{socket.onopen();socket.onmessage({data:JSON.stringify({type:"ready"})});socket.onmessage({data:JSON.stringify({type:"plan",plan:{title:"For Mom"}})});});
 expect(onPlan).toHaveBeenCalledWith(expect.objectContaining({type:"plan"}));fireEvent.click(screen.getByRole("button",{name:"End voice conversation"}));expect(stop).toHaveBeenCalled();expect(close).toHaveBeenCalled();expect(socket.close).toHaveBeenCalled();expect(onActiveChange).toHaveBeenLastCalledWith(false);vi.unstubAllGlobals();
});

test('guided entry starts imperatively and card choice keeps the same microphone session',async()=>{
 const {stop}=setupAudio(),ref=React.createRef();let socket;vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();this.close=vi.fn();socket=this;}});global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:'test'})});
 const {act}=await import('@testing-library/react');const view=render(<LiveConsultation ref={ref} guided apiBase="https://api.example.test" context={{entryGuide:true,mode:'quick',modeSelected:false}} onActiveChange={vi.fn()}/>);
 expect(fetch).not.toHaveBeenCalled();act(()=>{ref.current.start({modeSelected:false});});await waitFor(()=>expect(socket).toBeDefined());
 view.rerender(<LiveConsultation ref={ref} guided apiBase="https://api.example.test" context={{entryGuide:true,mode:'photo',modeSelected:true}} onActiveChange={vi.fn()}/>);
 act(()=>{socket.onopen();socket.onmessage({data:JSON.stringify({type:'ready'})});});expect(socket.send).toHaveBeenCalledWith(JSON.stringify({type:'card_mode',mode:'photo'}));expect(stop).not.toHaveBeenCalled();expect(fetch).toHaveBeenCalledTimes(1);
});

test('guided screen changes report only bounded UI state without reconnecting or sending photo details',async()=>{
 setupAudio();let socket;vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();this.close=vi.fn();socket=this;}});global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:'test'})});const {act}=await import('@testing-library/react');const view=render(<LiveConsultation guided apiBase="/api" context={{mode:'photo',modeSelected:true,screen:{stage:'story',photo:false}}}/>);fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await waitFor(()=>expect(socket).toBeDefined());act(()=>socket.onmessage({data:JSON.stringify({type:'ready'})}));view.rerender(<LiveConsultation guided apiBase="/api" context={{mode:'photo',modeSelected:true,screen:{stage:'story',photo:true,consent:true,filename:'private.jpg'}}}/>);expect(socket.send).toHaveBeenCalledWith(JSON.stringify({type:'screen_context',stage:'story',photo:true,consent:true}));expect(JSON.stringify(socket.send.mock.calls)).not.toContain('private.jpg');expect(fetch).toHaveBeenCalledTimes(1);
});


test("a new tab sends the browser's approved access before microphone admission",async()=>{
 setupAudio();localStorage.setItem('dmc:voice-access',JSON.stringify({code:'a'.repeat(64),expiresAt:Date.now()+60000}));
 global.fetch=vi.fn().mockResolvedValue({ok:false,status:429,json:async()=>({code:'VOICE_BUDGET_LIMIT',error:'The remaining approved voice test budget cannot cover another session.'})});
 render(<LiveConsultation apiBase="https://api.example.test" context={{}}/>);fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));
 await screen.findByText(/Voice test budget reached/);expect(JSON.parse(fetch.mock.calls[0][1].body).reviewCode).toBe('a'.repeat(64));expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();expect(localStorage.getItem('dmc:voice-access')).not.toBeNull();
});

test('a stalled connection times out and allows another start without refresh',async()=>{
 setupAudio();global.fetch=vi.fn(()=>new Promise(()=>{}));const {act}=await import('@testing-library/react');render(<LiveConsultation guided apiBase="/api" context={{}}/>);vi.useFakeTimers();fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await act(async()=>{});act(()=>vi.advanceTimersByTime(25000));expect(screen.getByText(/could not connect in time/)).toBeVisible();expect(screen.getByRole('button',{name:'Talk to the card assistant'})).toBeEnabled();fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await act(async()=>{});expect(fetch).toHaveBeenCalledTimes(2);
});

test('backgrounding releases voice and permits restart while keeping transcript',async()=>{
 setupAudio();const sockets=[];vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();this.close=vi.fn();sockets.push(this);}});global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:'test'})});const {act}=await import('@testing-library/react');render(<LiveConsultation guided apiBase="/api" context={{}}/>);fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await waitFor(()=>expect(sockets).toHaveLength(1));act(()=>{sockets[0].onmessage({data:JSON.stringify({type:'ready'})});sockets[0].onmessage({data:JSON.stringify({type:'transcript',role:'user',delta:'Keep my story'})});});vi.spyOn(document,'hidden','get').mockReturnValue(true);fireEvent(document,new Event('visibilitychange'));expect(screen.getByText(/Voice paused while you were away/)).toBeVisible();expect(sockets[0].close).toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await waitFor(()=>expect(sockets).toHaveLength(2));expect(screen.getByText('Keep my story')).toBeVisible();
});

test('Android photo picker can hide the page and return without ending or billing another voice session',async()=>{
 const {stop}=setupAudio();let socket;vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();this.close=vi.fn();socket=this;}});global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:'test'})});
 const {act}=await import('@testing-library/react');render(<><input type="file" aria-label="Test photo"/><LiveConsultation guided apiBase="/api" context={{}}/></>);fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await waitFor(()=>expect(socket).toBeDefined());act(()=>socket.onmessage({data:JSON.stringify({type:'ready',maxSeconds:300})}));
 vi.useFakeTimers();fireEvent.click(screen.getByLabelText('Test photo'));const hidden=vi.spyOn(document,'hidden','get').mockReturnValue(true);fireEvent(document,new Event('visibilitychange'));act(()=>vi.advanceTimersByTime(40000));expect(socket.close).not.toHaveBeenCalled();expect(stop).not.toHaveBeenCalled();
 hidden.mockReturnValue(false);fireEvent(document,new Event('visibilitychange'));fireEvent.change(screen.getByLabelText('Test photo'));expect(socket.close).not.toHaveBeenCalled();expect(fetch).toHaveBeenCalledTimes(1);expect(screen.getByRole('button',{name:'End voice conversation'})).toBeEnabled();
});

test('navigation confirmation waits for the server command and never runs on a proposal alone',async()=>{
 setupAudio();let socket;vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();this.close=vi.fn();socket=this;}});global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:'test'})});const navigate=vi.fn().mockResolvedValue(true),{act}=await import('@testing-library/react');render(<LiveConsultation guided apiBase="/api" context={{}} onNavigate={navigate}/>);fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await waitFor(()=>expect(socket).toBeDefined());act(()=>socket.onmessage({data:JSON.stringify({type:'navigation_proposal',id:'nav_1',target:'choose_photo',label:'Talking Photo card'})}));expect(navigate).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Go there'}));expect(socket.send).toHaveBeenCalledWith(JSON.stringify({type:'navigation_confirm',id:'nav_1',accepted:true}));expect(navigate).not.toHaveBeenCalled();await act(async()=>socket.onmessage({data:JSON.stringify({type:'navigation_command',id:'nav_1',target:'choose_photo'})}));expect(navigate).toHaveBeenCalledWith('choose_photo');expect(socket.send).toHaveBeenCalledWith(JSON.stringify({type:'navigation_result',id:'nav_1',moved:true}));
});


test('a confirmed server navigation command calls the app and acknowledges actual arrival',async()=>{
 setupAudio();const sockets=[];vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.bufferedAmount=0;this.send=vi.fn();this.close=vi.fn();sockets.push(this);}});global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:'test'})});const {act}=await import('@testing-library/react');const navigate=vi.fn().mockResolvedValue(true);
 render(<LiveConsultation guided apiBase="/api" context={{entryGuide:true,mode:'quick'}} onNavigate={navigate}/>);fireEvent.click(screen.getByRole('button',{name:'Talk to the card assistant'}));await waitFor(()=>expect(sockets).toHaveLength(1));
 await act(async()=>{sockets[0].onmessage({data:JSON.stringify({type:'ready'})});sockets[0].onmessage({data:JSON.stringify({type:'navigation_command',id:'nav_test',target:'choose_photo'})});});expect(navigate).toHaveBeenCalledWith('choose_photo');expect(sockets[0].send.mock.calls.map(([s])=>JSON.parse(s))).toContainEqual({type:'navigation_result',id:'nav_test',moved:true});fireEvent.click(screen.getByRole('button',{name:'End voice conversation'}));
});

test('budget rejection remains visible outside a hidden guide panel without starting microphone or socket',async()=>{
 setupAudio();const ref=React.createRef();const socket=vi.fn();vi.stubGlobal('WebSocket',socket);
 global.fetch=vi.fn().mockResolvedValue({ok:false,status:429,json:async()=>({code:'VOICE_BUDGET_LIMIT'})});
 const {act}=await import('@testing-library/react');render(<div hidden><LiveConsultation ref={ref} guided apiBase="/api" context={{assistantVersion:1}}/></div>);
 await act(async()=>{await ref.current.start();});const alert=await screen.findByRole('alert',{name:'Voice consultation unavailable'});
 expect(alert).toBeVisible();expect(alert).toHaveTextContent('Voice test budget reached');expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();expect(socket).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Continue without voice'}));expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
test('a music sample pauses both directions, then resumes the same voice session',async()=>{
 setupAudio();
 const {VoicePlayback}=await import('./voicePlayback');
 const append=vi.spyOn(VoicePlayback.prototype,'append').mockImplementation(()=>{});
 const track={enabled:true,stop:vi.fn()};
 navigator.mediaDevices.getUserMedia.mockResolvedValue({getTracks:()=>[track]});
 const {act}=await import('@testing-library/react');
 let socket;
 vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.send=vi.fn();this.close=vi.fn();socket=this;}});
 global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ticket:'test'})});
 const ref=React.createRef();
 const {container}=render(<><LiveConsultation ref={ref} compact guided apiBase="/api" context={{manualNavigation:true,mode:'quick',screen:{product:'classic',stage:'story'}}}/><div className="media-choices"><audio/><audio/></div></>);
 act(()=>{ref.current.start()});await waitFor(()=>expect(socket).toBeDefined());
 act(()=>socket.onmessage({data:JSON.stringify({type:'ready'})}));
 const [first,next]=container.querySelectorAll('audio');
 fireEvent.play(first);expect(track.enabled).toBe(false);
 const incoming=()=>act(()=>socket.onmessage({data:JSON.stringify({type:'audio',audio:'mock'})}));
 incoming();expect(append).not.toHaveBeenCalled();
 fireEvent.play(next);fireEvent.pause(first);expect(track.enabled).toBe(false);
 fireEvent.ended(next);expect(track.enabled).toBe(true);
 incoming();expect(append).toHaveBeenCalledTimes(1);append.mockRestore();
 fireEvent.play(first);fireEvent.click(screen.getByRole('button',{name:'Resume voice'}));
 expect(track.enabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Pause voice'}));expect(track.enabled).toBe(false);
 fireEvent.play(next);fireEvent.pause(next);expect(track.enabled).toBe(false);
 fireEvent.click(screen.getByRole('button',{name:'Resume voice'}));
 expect(track.enabled).toBe(true);expect(socket.close).not.toHaveBeenCalled();expect(fetch).toHaveBeenCalledTimes(1);
});
test('a user restart waits for the old connection to close only on VOICE_BUSY',async()=>{
 setupAudio();const sockets=[];
 vi.stubGlobal('WebSocket',class{constructor(){this.readyState=1;this.send=vi.fn();this.close=vi.fn();sockets.push(this);}});
 const {act}=await import('@testing-library/react');
 const ok={ok:true,json:async()=>({ticket:'mock'})};
 global.fetch=vi.fn().mockResolvedValueOnce(ok).mockResolvedValueOnce({ok:false,status:429,json:async()=>({code:'VOICE_BUSY'})}).mockResolvedValue(ok);
 const ref=React.createRef();
 render(<LiveConsultation ref={ref} guided apiBase="/api" context={{manualNavigation:true,mode:'quick'}}/>);
 act(()=>{ref.current.start()});await waitFor(()=>expect(sockets).toHaveLength(1));
 act(()=>sockets[0].onmessage({data:JSON.stringify({type:'ready'})}));
 act(()=>ref.current.stop());act(()=>{ref.current.start()});
 await waitFor(()=>expect(sockets).toHaveLength(2),{timeout:2400});
 expect(fetch).toHaveBeenCalledTimes(3);expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(2);
});
