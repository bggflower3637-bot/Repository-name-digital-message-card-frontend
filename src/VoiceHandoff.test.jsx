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
test('new speech invalidates an earlier draft so unfinished corrections remain editable',()=>{
 sessionStorage.clear();window.scrollTo=vi.fn();render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));fireEvent.click(screen.getByRole('button',{name:/Start with your words/}));fireEvent.click(screen.getByRole('button',{name:'Ready draft'}));fireEvent.click(screen.getByRole('button',{name:'Simulate voice expiry'}));expect(screen.queryByRole('region',{name:'Message inside your card'})).not.toBeInTheDocument();expect(screen.getByRole('textbox',{name:/Who is it for/})).toHaveValue('For Mom, wishing her health and happiness.');
});
