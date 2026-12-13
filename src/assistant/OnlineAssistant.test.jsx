import React from 'react';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {test,expect,beforeEach,afterEach,vi} from 'vitest';
import SimpleStudio from '../SimpleStudio';
import OnlineAssistant from './OnlineAssistant';
const calls=vi.hoisted(()=>({start:vi.fn(),stop:vi.fn()}));
vi.mock('../LiveConsultation',()=>({default:React.forwardRef(function Voice(_props,ref){React.useImperativeHandle(ref,()=>calls);return <div>Voice preview control</div>;})}));
beforeEach(()=>{sessionStorage.clear();localStorage.clear();global.fetch=vi.fn();calls.start.mockClear();calls.stop.mockClear();window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();});
afterEach(()=>{cleanup();vi.useRealTimers();});
test('consent precedes observation or voice, and mode switching keeps the typed story',async()=>{
 render(<SimpleStudio apiBase="/api" assistantV1/>);
 fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));
 expect(screen.getByRole('complementary',{name:'AI guidance consent'})).toBeVisible();expect(fetch).not.toHaveBeenCalled();expect(calls.start).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Use screen guidance'}));
 fireEvent.click(screen.getByRole('button',{name:/01 \/ CLASSIC/}));
 const story=screen.getByPlaceholderText(/It’s my mom/);fireEvent.change(story,{target:{value:'A birthday wish for my sister'}});
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));
 await waitFor(()=>expect(screen.getByRole('heading',{name:'Write your message.'})).toBeVisible());expect(screen.getByPlaceholderText(/It’s my mom/)).toHaveValue('A birthday wish for my sister');expect(screen.queryByRole('complementary',{name:'Your online card assistant'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));expect(screen.getByPlaceholderText(/It’s my mom/)).toHaveValue('A birthday wish for my sister');expect(calls.start).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
});
test('screen guidance highlights the known target without clicking its action',()=>{
 const voice=vi.fn(),myself=vi.fn();const {container}=render(<><textarea id="singing-lyrics" aria-label="Test lyrics"/><OnlineAssistant intent mode="ai" snapshot={{stage:'singing_lyrics',product:'singing',musicSelected:true}} voiceActive={false} onEnable={vi.fn()} onMyself={myself} onVoice={voice}/></>);
 fireEvent.click(screen.getByRole('button',{name:'Use screen guidance'}));fireEvent.click(screen.getByRole('button',{name:'Show next step'}));expect(container.querySelector('#singing-lyrics')).toHaveClass('online-assistant-highlight');expect(voice).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'End AI help & erase guidance data'}));expect(container.querySelector('#singing-lyrics')).not.toHaveClass('online-assistant-highlight');expect(sessionStorage.getItem('dmc:assistant-v1:metrics')).toBeNull();expect(myself).toHaveBeenCalled();
});
test('voice starts only when the customer explicitly selects voice after the disclosure',()=>{
 render(<SimpleStudio apiBase="/api" assistantV1/>);fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));expect(calls.start).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Use voice guidance'}));expect(calls.start).toHaveBeenCalledTimes(1);
});
test('Myself alone has no proactive panel, metrics or provider calls',()=>{
 render(<SimpleStudio apiBase="/api" assistantV1/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));expect(screen.queryByRole('complementary')).not.toBeInTheDocument();expect(sessionStorage.getItem('dmc:assistant-v1:metrics')).toBeNull();expect(fetch).not.toHaveBeenCalled();expect(calls.start).not.toHaveBeenCalled();
});
