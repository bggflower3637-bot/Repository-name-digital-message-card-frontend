import React from 'react';import {render,screen,fireEvent,act,cleanup} from '@testing-library/react';import {test,expect,vi,beforeEach,afterEach} from 'vitest';
const capture=vi.hoisted(()=>({props:null}));
vi.mock('./LiveConsultation.jsx',async()=>{const R=await import('react');return {default:R.forwardRef((props,ref)=>{capture.props=props;R.useImperativeHandle(ref,()=>({start(){},stop(){}}));return null;})};});
import App from './App.jsx';
beforeEach(()=>{sessionStorage.clear();localStorage.clear();window.history.replaceState({},'','/card-studio?classic-steps=1');global.fetch=vi.fn(()=>{throw Error('All network disabled in structural audit');});window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue({top:20,bottom:80,left:0,right:300,width:300,height:60});});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const tap=name=>fireEvent.click(screen.getByRole('button',{name}));
const message=()=>screen.getByRole('region',{name:'Message inside your card'});
function start(manual=false){
 render(<App/>);
 fireEvent.click(screen.getByRole('link',{name:manual?'Create it myself':'Create with AI help'}));
 tap(/01 \/ CLASSIC/);
 if(manual)tap('Speak your language');
}
async function apply(text){
 let saved;
 act(()=>{saved=capture.props.onPlan({mode:'quick',product:'classic',plan:{
  stage:'draft',message:text,script:text,tone:'warm',musicEnabled:true
 }});});
 expect(await saved).toEqual({applied:true,target:'message'});
 expect(message()).toHaveTextContent(text);
}
test('voice draft acknowledgement waits for React commit and preserves music on revision',async()=>{
 start();await apply('For my dad.');
 fireEvent.change(screen.getByLabelText('Choose background music'),{target:{value:'calm'}});
 await apply('Thank you Dad.');
 expect(screen.getByLabelText('Choose background music')).toHaveValue('calm');
 expect(fetch).not.toHaveBeenCalled();
});
test('empty manual Classic editor accepts a voice draft in place',async()=>{
 start(true);
 expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('');
 await apply('For Mom.');
 expect(capture.props.onNavigate).toBeUndefined();
 expect(screen.getByRole('button',{name:'Play preview'})).toBeVisible();
});
test('edits survive returning through card choices and do not place an order',async()=>{
 start();await apply('First version.');
 tap('Edit');
 fireEvent.change(screen.getByRole('textbox',{name:'Message inside your card'}),{target:{value:'My edit'}});
 tap('Done');tap('Back');tap(/01 \/ CLASSIC/);
 expect(message()).toHaveTextContent('My edit');
 expect(fetch).not.toHaveBeenCalled();
});
test('late voice draft cannot replace an edit in progress',async()=>{
 start();await apply('First version.');tap('Edit');
 const input=screen.getByRole('textbox',{name:'Message inside your card'});
 fireEvent.change(input,{target:{value:'Newest edit'}});
 expect(capture.props.onPlan({mode:'quick',plan:{stage:'draft',message:'Old',script:'Old'}})).toEqual({applied:false});
 expect(input).toHaveValue('Newest edit');
});
test('return to choices rejects a stale draft and keeps checkout private',async()=>{
 start();await apply('First version.');tap('Back');
 expect(capture.props.onPlan({mode:'quick',plan:{stage:'draft',message:'Old',script:'Old'}})).toEqual({applied:false});
 expect(screen.queryByRole('button',{name:/Buy Classic/})).toBeNull();
 expect(fetch).not.toHaveBeenCalled();
});
