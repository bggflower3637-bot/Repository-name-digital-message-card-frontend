import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {vi,test,expect,afterEach} from 'vitest';
import SimpleStudio from './SimpleStudio';
vi.mock('./LiveConsultation',()=>({default:React.forwardRef(function Guide(props,ref){React.useImperativeHandle(ref,()=>({start:()=>props.onActiveChange(true),stop:()=>props.onActiveChange(false)}));return <><button onClick={()=>props.onPlan({mode:'quick',transcript:'For Mom',history:[],plan:{stage:'draft',title:'For Mom',message:'Stay happy, Mom.',script:'Stay happy, Mom.',tone:'warm'}})}>Ready draft</button><button onClick={()=>{props.onActiveChange(false);props.onHandoff();}}>Finish with draft</button><button onClick={()=>{props.onTranscript('For Mom, wishing her health and happiness.');props.onActiveChange(false);props.onHandoff();}}>Simulate voice expiry</button></>;})}));
afterEach(()=>{cleanup();sessionStorage.clear();});
test.each(['Classic message','Talking photo'])('expiry carries the spoken story into the selected %s editor',choice=>{
 sessionStorage.clear();window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();render(<SimpleStudio apiBase="/api"/>);
 fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));fireEvent.click(screen.getByRole('button',{name:choice==='Classic message'?/Start with your words/:/Let your photo speak/}));fireEvent.click(screen.getByRole('button',{name:'Simulate voice expiry'}));
 expect(screen.getByRole('textbox',{name:/Who is it for/})).toHaveValue('For Mom, wishing her health and happiness.');expect(screen.queryByRole('heading',{name:'Let’s make something personal.'})).not.toBeInTheDocument();
});

test('a finished recommendation opens message review without another request',()=>{
 sessionStorage.clear();window.scrollTo=vi.fn();render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));fireEvent.click(screen.getByRole('button',{name:/Start with your words/}));fireEvent.click(screen.getByRole('button',{name:'Ready draft'}));fireEvent.click(screen.getByRole('button',{name:'Finish with draft'}));expect(screen.getByRole('region',{name:'Message inside your card'})).toHaveTextContent('Stay happy, Mom.');
});
test('unfinished spoken corrections stay editable without replacing the approved words',()=>{
 sessionStorage.clear();window.scrollTo=vi.fn();render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));fireEvent.click(screen.getByRole('button',{name:/Start with your words/}));fireEvent.click(screen.getByRole('button',{name:'Ready draft'}));fireEvent.click(screen.getByRole('button',{name:'Simulate voice expiry'}));expect(screen.getByRole('region',{name:'Message inside your card'})).toHaveTextContent('Stay happy, Mom.');
 const notes=screen.getByLabelText('Unfinished voice notes');
 expect(notes).toHaveValue('For Mom, wishing her health and happiness.');
 fireEvent.change(notes,{target:{value:'Use the short greeting.'}});
 expect(notes).toHaveValue('Use the short greeting.');
 fireEvent.click(screen.getByRole('button',{name:'Dismiss voice notes'}));
 expect(screen.queryByLabelText('Unfinished voice notes')).toBeNull();
});
test('expiry never replaces manual text or adds speech to the preview',()=>{
 window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();
 render(<SimpleStudio assistantV1 apiBase="/api"/>);
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));
 fireEvent.click(screen.getByRole('button',{name:/01 \/ CLASSIC/}));
 const entry=screen.getByRole('textbox',{name:'Your message'});
 fireEvent.change(entry,{target:{value:'My exact text'}});
 fireEvent.click(screen.getByRole('button',{name:'Speak your language'}));
 fireEvent.click(screen.getByText('Simulate voice expiry'));
 expect(entry).toHaveValue('My exact text');
 expect(screen.getByLabelText('Unfinished voice notes')).toHaveValue('For Mom, wishing her health and happiness.');
 expect(screen.getByRole('dialog')).toHaveTextContent('My exact text');
});
