import React from 'react';import {render,screen,fireEvent,act,cleanup} from '@testing-library/react';import {test,expect,vi,beforeEach,afterEach} from 'vitest';
const capture=vi.hoisted(()=>({props:null}));
vi.mock('./LiveConsultation.jsx',async()=>{const R=await import('react');return {default:R.forwardRef((props,ref)=>{capture.props=props;R.useImperativeHandle(ref,()=>({start(){},stop(){}}));return null;})};});
import App from './App.jsx';
beforeEach(()=>{sessionStorage.clear();localStorage.clear();window.history.replaceState({},'','/card-studio?classic-steps=1');global.fetch=vi.fn(()=>{throw Error('All network disabled in structural audit');});window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue({top:20,bottom:80,left:0,right:300,width:300,height:60});});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
test.each([['classic',/01 \/ CLASSIC/,'quick'],['photo',/02 \/ TALKING PHOTO/,'photo']])(
 'AI Help applies an initial draft and a requested revision for %s without losing music',async(product,choice,mode)=>{
  render(<App/>);
  fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));
  fireEvent.click(screen.getByRole('button',{name:choice}));
  const plan={stage:'draft',message:'For Dad',script:'For Dad',tone:'warm',musicEnabled:true};
  for(const text of ['For Dad','Happy birthday, Dad']){
   let receipt;
   act(()=>{receipt=capture.props.onPlan({mode,product,plan:{...plan,message:text,script:text}});});
   expect((await receipt).applied).toBe(true);
   expect(screen.getByRole('region',{name:'Message inside your card'})).toHaveTextContent(text);
   const music=screen.getByLabelText('Choose background music');
   if(text===plan.message)fireEvent.change(music,{target:{value:'calm'}});
   else expect(music).toHaveValue('calm');
  }
  expect(capture.props.context.manualNavigation).toBe(true);
  expect(capture.props.context.screen.messageReady).toBe(true);
  expect(capture.props.onNavigate).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
 });
