// Local review only. Real Chromium + app + bridge; voice provider and mic are offline fixtures.
const {chromium}=require('playwright');
const {EventEmitter}=require('node:events');
const {bridge,boundedContext}=require('../../backend/lib/live-concierge');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const output=path.resolve(__dirname,'../../verification/classic-release-gate');
async function run(){
 const browser=await chromium.launch({headless:true,executablePath:'C:/Users/bggfl/AppData/Local/ms-playwright/chromium-1181/chrome-win/chrome.exe'});
 const results=[];
 try{for(const mobile of [false,true]){
  const ctx=await browser.newContext({viewport:mobile?{width:412,height:915}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile});
  const page=await ctx.newPage(),wire=[],errors=[];let ticketContext,upstream,session;
  page.on('pageerror',e=>errors.push(e.message));
  await ctx.addInitScript(()=>{
   window.AudioContext=class{constructor(){this.sampleRate=24000;this.currentTime=0;this.state='running';this.destination={};this.audioWorklet={addModule:async()=>{}};}async resume(){}async close(){}createMediaStreamSource(){return{connect(){},disconnect(){}}}};
   window.AudioWorkletNode=class{constructor(){this.port={};}connect(){}disconnect(){}};
   Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}});
  });
  await page.route('**/live-concierge/ticket',async route=>{ticketContext=boundedContext(route.request().postDataJSON().context);await route.fulfill({json:{ticket:'offline-ticket',maxSeconds:300}});});
  await page.route('**/live-step-guides/**',route=>route.abort());
  await page.routeWebSocket('**/live-concierge/socket',socket=>{
   class Provider extends EventEmitter{constructor(){super();this.readyState=1;this.bufferedAmount=0;upstream=this;}send(raw){const m=JSON.parse(raw);if(m.type==='session.instructions.append'&&m.event_id)queueMicrotask(()=>this.emit('message',JSON.stringify({type:'session.instructions.appended',client_event_id:m.event_id})));}close(){this.readyState=3;this.emit('close');}terminate(){this.close();}}
   const client=new EventEmitter();client.readyState=1;client.send=raw=>{wire.push({to:'ui',...JSON.parse(raw)});socket.send(raw);};client.close=()=>{};
   socket.onMessage(raw=>{const m=JSON.parse(raw);wire.push({to:'server',...m});if(!m.ticket)client.emit('message',raw);});
   session=bridge({client,context:ticketContext,apiKey:'offline',Socket:Provider,generate:async()=>{throw Error('Generation blocked');},onSettle:()=>{},semanticClassify:async()=>({status:'ok',decision:'accept'})});
   queueMicrotask(()=>{upstream.emit('open');upstream.emit('message',JSON.stringify({type:'session.started'}));});
  });
  try{
   await page.goto(process.env.DMC_QA_URL||'http://127.0.0.1:3002/card-studio?semantic-review=1&classic-steps=1');
   await page.getByRole('link',{name:'Create it myself',exact:true}).click();
   await page.getByRole('button',{name:/Start with your words/}).click();
   await page.getByRole('textbox',{name:'Your message',exact:true}).fill('Happy birthday, Mom. Wishing you health and happiness.');
   await page.getByRole('button',{name:'Call AI voice guide',exact:true}).click();
   const stages=[];
   for(const step of ['message','music','details','confirm']){
    const dialog=page.getByRole('dialog',{name:'AI navigation confirmation'});await dialog.waitFor();
    const before=await page.locator('[data-classic-stage]').getAttribute('data-classic-stage');
    // Provider transcript fixture follows the identical server speech-consent path.
    upstream.emit('message',JSON.stringify({type:'session.input_transcript.delta',delta:'네 부탁드려요'}));
    await page.locator('[data-classic-stage="'+step+'"]').waitFor();
    await page.waitForFunction(()=>!document.querySelector('[role="dialog"][aria-label="AI navigation confirmation"]'));
    if(step==='details'){
     await page.getByLabel('Your email',{exact:true}).fill('qa@example.test');
     await page.getByLabel('Order number',{exact:true}).fill('TEST-BROWSER-STAGES');
     await page.getByLabel('Name on your order',{exact:true}).fill('Synthetic QA');
    }
    stages.push({from:before,to:step});
   }
   await page.getByRole('status',{name:'Message preview'}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Approve & request production',exact:true}).isDisabled(),true);
   await page.waitForTimeout(1300);
   assert.equal(wire.filter(x=>x.type==='navigation_result'&&x.moved===true).length,4);
   await page.screenshot({path:path.join(output,mobile?'classic-steps-mobile.png':'classic-steps-desktop.png'),fullPage:false});
   await page.getByRole('button',{name:'Back',exact:true}).click();
   assert.equal(await page.getByLabel('Your email',{exact:true}).inputValue(),'qa@example.test');
   assert.deepEqual(errors,[]);
   results.push({viewport:mobile?'mobile emulation':'desktop',stages,arrivalAcknowledgements:4,backPreservesDetails:true,pageErrors:errors,realMicrophone:false,realModel:false});
  }finally{session?.close();await ctx.close();}
 }}finally{await browser.close();}
 fs.writeFileSync(path.join(output,'classic-stage-browser-results.json'),JSON.stringify({results,paidCalls:0},null,2));console.log(JSON.stringify(results));
}
run().catch(e=>{console.error(e);process.exitCode=1;});
