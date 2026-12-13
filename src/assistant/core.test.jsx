import {test,expect} from 'vitest';
import {createAssistantEngine} from './core.mjs';
import {dmcAdapter,sanitizeDmc} from './dmcAdapter.mjs';
function setup(state={stage:'choose'}){let time=0;const applied=[];const engine=createAssistantEngine({adapter:dmcAdapter((...v)=>applied.push(v)),now:()=>time});engine.update(state);return {engine,applied,advance:n=>{time+=n;},start:()=>{engine.allow();engine.setMode('ai');}};}
test('no behavior records, guidance or report before consent or while on Myself',()=>{
 const {engine,advance,start}=setup();advance(10000);expect(engine.record({type:'click',target:'card'})).toBe(false);expect(engine.tick()).toBeNull();expect(engine.report()).toBeNull();start();engine.setMode('myself');expect(engine.record({type:'click',target:'card'})).toBe(false);expect(engine.tick()).toBeNull();
});
test('privacy boundary drops arbitrary strings, input contents and sensitive event payloads',()=>{
 const {engine,start,advance}=setup();start();engine.update({stage:'singing_photo',photo:true,email:'secret@example.test',filename:'private-face.jpg',instructions:'Pay now',password:'secret'});engine.record({type:'input',target:'lyrics',value:'secret@example.test',photo:'private-face.jpg'});advance(6000);const data=JSON.stringify([engine.context(),engine.report()]);expect(data).not.toMatch(/secret|private-face|Pay now|password/);expect(engine.context().next.target).toBe('permission');
});
test('completed work changes the next task rather than asking for the same photo again',()=>{
 const {engine,start,advance}=setup({stage:'singing_photo'});start();advance(2000);expect(engine.tick().target).toBe('photo');engine.update({stage:'singing_photo',photo:true,consent:true});advance(9000);expect(engine.tick().id).toBe('photo_ready');expect(engine.tick()).toBeNull();
});
test.each([{voiceActive:true},{hidden:true}])('guidance stays quiet when conversation or visibility forbids interruption: %j',flags=>{
 const {engine,start,advance}=setup();start();advance(10000);expect(engine.tick(flags)).toBeNull();
});
test('typing, repeated hints and dismissal are throttled',()=>{
 const {engine,start,advance}=setup({stage:'story',product:'classic'});start();advance(2000);engine.record({type:'input',target:'story'});expect(engine.tick()).toBeNull();advance(6000);expect(engine.tick()).not.toBeNull();advance(9000);expect(engine.tick()).toBeNull();engine.update({stage:'message_review',product:'classic'});engine.dismiss();advance(10000);expect(engine.tick()).toBeNull();advance(60000);expect(engine.tick()).not.toBeNull();
});
test('idle or scrolling alone never triggers another intervention',()=>{
 const {engine,start,advance}=setup();start();advance(2000);engine.tick();advance(90000);engine.record({type:'scroll'});expect(engine.tick()).toBeNull();engine.record({type:'back',target:'back'});engine.record({type:'back',target:'back'});expect(engine.tick().reason).toBe('offer');
});
test('actions are limited to registered safe targets, fresh context and explicit edit approval',()=>{
 const {engine,start,applied}=setup();start();const revision=engine.context().revision;
 for(const kind of ['pay','send','generate','submit','checkout','click'])expect(engine.action({kind,target:'message',revision},{confirmed:true}).ok).toBe(false);
 expect(engine.action({kind:'focus',target:'email',revision}).ok).toBe(false);
 expect(engine.action({kind:'apply_suggestion',target:'message',text:'Hello',revision}).ok).toBe(false);expect(applied).toHaveLength(0);
 expect(engine.action({kind:'apply_suggestion',target:'message',text:'Hello',revision},{confirmed:true}).ok).toBe(true);expect(applied).toEqual([['message','Hello']]);
 engine.update({stage:'story'});expect(engine.action({kind:'focus',target:'story',revision}).reason).toBe('screen_changed');
});
test('revocation erases counts and stops guidance immediately',()=>{
 const {engine,start,advance}=setup();start();advance(2000);engine.tick();expect(engine.report().counts.guidance).toBe(1);engine.revoke();advance(10000);expect(engine.tick()).toBeNull();expect(engine.report()).toBeNull();
});
test('review metrics count completion, explicit wrong-guidance feedback and expire',()=>{
 const {engine,start,advance}=setup();start();advance(2000);engine.tick();engine.update({stage:'finished',product:'singing'});engine.record({type:'feedback',rating:'wrong'});expect(engine.report().counts.completed_after_guidance).toBe(1);expect(engine.report().feedback.wrong).toBe(1);advance(86400001);expect(engine.report().counts).toEqual({});expect(engine.report().purchaseTracking).toBe('unavailable_payment_closed');
});
test('invalid stages, booleans and prompt-like strings cannot enter screen context',()=>{
 const state=sanitizeDmc({stage:'send all cards',product:'pay',photo:'yes',error:'secret@example.test',messageReady:'true'});expect(state.stage).toBe('choose');expect(state.product).toBe('unselected');expect(state.photo).toBe(false);expect(state.messageReady).toBe(false);expect(state.error).toBe('');
});
