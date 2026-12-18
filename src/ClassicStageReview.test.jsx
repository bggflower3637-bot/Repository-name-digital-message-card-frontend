import React from 'react';
import {createRequire} from 'node:module';
import {render,screen,fireEvent,act,waitFor} from '@testing-library/react';
import {test,expect,vi,beforeEach,afterEach} from 'vitest';
const capture=vi.hoisted(()=>({props:null}));
vi.mock('./LiveConsultation.jsx',async()=>{const R=await import('react');return {default:R.forwardRef((props,ref)=>{capture.props=props;R.useImperativeHandle(ref,()=>({start(){},stop(){}}));return null;})};});
import App from './App.jsx';
const {createVoiceNavigation}=createRequire(import.meta.url)('../../backend/lib/voice-navigation.js');
beforeEach(()=>{sessionStorage.clear();localStorage.clear();window.history.replaceState({},'','/card-studio?semantic-review=1&classic-steps=1');global.fetch=vi.fn(()=>{throw Error('No network in stage gate');});window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue({top:20,bottom:80,left:0,right:300,width:300,height:60});});afterEach(()=>vi.restoreAllMocks());
function enter(){render(<App/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself',exact:true}));fireEvent.click(screen.getByRole('button',{name:/Start with your words/}));fireEvent.change(screen.getByRole('textbox',{name:'Your message',exact:true}),{target:{value:'Happy birthday, Mom.'}});}
async function consentNext(expected){const offers=[];let moving;const nav=createVoiceNavigation({screen:()=>capture.props.context.screen,offer:p=>offers.push(p),move:p=>{moving=capture.props.onNavigate(p.target);},clear:()=>{},steer:()=>{}});const before=capture.props.context.screen.classicStep;expect(nav.request('advance_classic')).toBe(true);expect(offers).toHaveLength(1);expect(capture.props.context.screen.classicStep).toBe(before);act(()=>{nav.confirm(offers[0].id,true);});await waitFor(()=>expect(capture.props.context.screen.classicStep).toBe(expected));let moved;await act(async()=>{moved=await moving;});expect(moved).toBe(true);expect(document.querySelector('[data-classic-stage="'+expected+'"]')).not.toBeNull();}
test.each([1,2,3])('review journey %i changes actual stage content rather than just scroll',async()=>{enter();await consentNext('message');expect(screen.queryByRole('textbox',{name:'Your message',exact:true})).not.toBeInTheDocument();expect(screen.getByRole('region',{name:'Message inside your card',exact:true})).toHaveTextContent('Happy birthday, Mom.');expect(screen.queryByLabelText('Your email')).not.toBeInTheDocument();await consentNext('music');expect(screen.queryByRole('region',{name:'Message inside your card',exact:true})).not.toBeInTheDocument();expect(screen.getByLabelText('Choose background music')).toBeVisible();await consentNext('details');expect(screen.queryByLabelText('Choose background music')).not.toBeInTheDocument();expect(screen.getByLabelText('Your email')).toBeVisible();expect(capture.props.context.screen.classicReady).toBe(false);expect(await capture.props.onNavigate('advance_classic')).toBe(false);
 fireEvent.change(screen.getByLabelText('Your email'),{target:{value:'qa@example.test'}});fireEvent.change(screen.getByLabelText('Order number'),{target:{value:'TEST-CLASSIC-STEPS'}});fireEvent.change(screen.getByLabelText('Name on your order'),{target:{value:'Synthetic QA'}});await consentNext('confirm');expect(screen.getByRole('status',{name:'Message preview'})).toBeVisible();expect(screen.queryByLabelText('Your email')).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'Approve & request production',exact:true})).toBeDisabled();expect(await capture.props.onNavigate('advance_classic')).toBe(false);expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Back',exact:true}));expect(capture.props.context.screen.classicStep).toBe('details');expect(screen.getByLabelText('Your email')).toHaveValue('qa@example.test');fireEvent.click(screen.getByRole('button',{name:'Back',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Back',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Back',exact:true}));expect(capture.props.context.screen.classicStep).toBe('story');fireEvent.change(screen.getByRole('textbox',{name:'Your message',exact:true}),{target:{value:'My revised birthday wish'}});await consentNext('message');expect(screen.getByRole('region',{name:'Message inside your card',exact:true})).toHaveTextContent('My revised birthday wish');
},25000);

test('rapid duplicate advance cannot skip a stage and Back cancels arrival acknowledgement',async()=>{
 enter();let first,duplicate;
 act(()=>{first=capture.props.onNavigate('advance_classic');duplicate=capture.props.onNavigate('advance_classic');});
 expect(await duplicate).toBe(false);expect(capture.props.context.screen.classicStep).toBe('message');
 fireEvent.click(screen.getByRole('button',{name:'Back',exact:true}));
 expect(await first).toBe(false);expect(capture.props.context.screen.classicStep).toBe('story');
 expect(screen.getByRole('textbox',{name:'Your message',exact:true})).toHaveValue('Happy birthday, Mom.');
 await consentNext('message');expect(capture.props.context.screen.classicStep).toBe('message');
 expect(fetch).not.toHaveBeenCalled();
},10000);

test('a voice-prepared draft stays in the editor until consent opens message review',async()=>{
 render(<App/>);fireEvent.click(screen.getByRole('link',{name:'Create with AI help',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Use screen guidance',exact:true}));fireEvent.click(screen.getByRole('button',{name:/Start with your words/}));
 const plan={stage:'draft',title:'For Mom',message:'A warm wish from your child.',script:'A warm wish from your child.',tone:'warm',musicEnabled:true,musicReason:'Gentle piano.',visualReason:'Soft blossoms.'};
 let saved;act(()=>{saved=capture.props.onPlan({mode:'quick',product:'classic',plan});});await waitFor(()=>expect(screen.getByPlaceholderText(/It’s my mom/)).toHaveValue(plan.message));expect(await saved).toEqual({applied:true,target:'message'});
 expect(capture.props.context.screen.classicStep).toBe('story');
 expect(screen.getByPlaceholderText(/It’s my mom/)).toHaveValue(plan.message);
 act(()=>capture.props.onTranscript('네 부탁드려요'));
 await consentNext('message');
 expect(screen.getByRole('region',{name:'Message inside your card',exact:true})).toHaveTextContent(plan.message);
 expect(fetch).not.toHaveBeenCalled();
},10000);

test('voice arrival waits for the incoming panel animation to finish',async()=>{
 enter();let finish;const animation={finished:new Promise(resolve=>{finish=resolve;}),cancel:vi.fn()};
 const original=HTMLElement.prototype.animate;HTMLElement.prototype.animate=vi.fn(()=>animation);
 try{let moving,settled=false;act(()=>{moving=capture.props.onNavigate('advance_classic');moving.then(()=>{settled=true;});});
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,1000));});expect(settled).toBe(false);
 await act(async()=>{finish();expect(await moving).toBe(true);});expect(settled).toBe(true);
 }finally{if(original)HTMLElement.prototype.animate=original;else delete HTMLElement.prototype.animate;}
},5000);
