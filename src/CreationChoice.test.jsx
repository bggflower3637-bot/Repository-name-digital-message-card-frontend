import React from 'react';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {vi,test,expect,beforeEach,afterEach} from 'vitest';
import SimpleStudio from './SimpleStudio';
beforeEach(()=>{sessionStorage.clear();window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();global.fetch=vi.fn();});
afterEach(cleanup);
test.each(['Start with your words.','Let your photo speak.'])('self creation retains words through optional AI help, back and refresh: %s',async name=>{
 const view=render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:new RegExp(name)}));fireEvent.change(screen.getByRole('textbox',{name:'Your message'}),{target:{value:'My own words, exactly as written.'}});
 fireEvent.click(screen.getByRole('button',{name:'Help me polish this'}));expect(screen.getByRole('textbox',{name:/Who is it for/})).toHaveValue('My own words, exactly as written.');fireEvent.click(screen.getByRole('button',{name:'Continue on my own'}));expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('My own words, exactly as written.');
 fireEvent.click(screen.getByRole('button',{name:'Back'}));fireEvent.click(screen.getByRole('button',{name:new RegExp(name)}));expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('My own words, exactly as written.');view.unmount();render(<SimpleStudio apiBase="/api"/>);expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('My own words, exactly as written.');
 fireEvent.click(screen.getByRole('button',{name:'Review my message'}));expect(screen.getByRole('region',{name:'Message inside your card'})).toHaveTextContent('My own words, exactly as written.');expect(fetch).not.toHaveBeenCalled();
});
test('optional AI polishing sends the retained words and returns to the existing review',async()=>{
 global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ok:true,plan:{stage:'draft',title:'For you',message:'Polished words.',script:'Polished words.',tone:'warm',voiceStyle:'female_soft'}})});
 render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/Start with your words/}));fireEvent.change(screen.getByRole('textbox',{name:'Your message'}),{target:{value:'My personal story.'}});fireEvent.click(screen.getByRole('button',{name:'Help me polish this'}));fireEvent.click(screen.getByRole('button',{name:'Help me create something personal'}));await waitFor(()=>expect(screen.getByRole('region',{name:'Message inside your card'})).toHaveTextContent('Polished words.'));expect(JSON.parse(fetch.mock.calls[0][1].body).story).toBe('My personal story.');
});

test('returning to self writing keeps the edited draft rather than the original brief',()=>{
 sessionStorage.setItem('dmc:simple-draft',JSON.stringify({creationStyle:'manual',mode:'quick',choosing:false,editing:true,draft:{title:'For Mom',message:'The final edited wording.',script:'The final edited wording.',tone:'warm',voiceStyle:'female_soft'},consultations:{quick:{story:'Original brief',aiHelp:true}}}));render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('button',{name:'Continue on my own'}));expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('The final edited wording.');fireEvent.click(screen.getByRole('button',{name:'Review my message'}));expect(screen.getByRole('region',{name:'Message inside your card'})).toHaveTextContent('The final edited wording.');
});
