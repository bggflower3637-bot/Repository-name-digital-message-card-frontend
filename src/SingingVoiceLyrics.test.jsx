import React,{forwardRef} from 'react';
import {render,screen,fireEvent,act,cleanup} from '@testing-library/react';
import {test,expect,vi,afterEach} from 'vitest';
const captured=vi.hoisted(()=>({props:null}));
vi.mock('./LiveConsultation',()=>({default:forwardRef((props,_ref)=>{captured.props=props;return null;})}));
import App from './App';
afterEach(()=>{cleanup();sessionStorage.clear();localStorage.clear();});
test('voice lyric plan populates Singing editor without starting video and Classic plans cannot overwrite it',()=>{
 sessionStorage.clear();localStorage.clear();global.fetch=vi.fn();window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();
 render(<App/>);fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));fireEvent.click(screen.getByRole('button',{name:/Let your photo sing/}));fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));fireEvent.click(screen.getByRole('button',{name:'Male',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));
 act(()=>captured.props.onPlan({product:'singing',plan:{stage:'draft',message:'A new song just for Mom'}}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('A new song just for Mom');
 act(()=>captured.props.onPlan({product:'classic',plan:{stage:'draft',message:'Wrong card'}}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('A new song just for Mom');expect(fetch).toHaveBeenCalledTimes(1);expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/singing-checkout$/),expect.not.objectContaining({method:'POST'}));
});

test.each([/01 \/ CLASSIC/,/02 \/ TALKING PHOTO/])('in-place voice draft immediately fills the current manual message: %s',async choice=>{
 global.fetch=vi.fn();window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();render(<App/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:choice}));fireEvent.change(screen.getByRole('textbox',{name:'Your message'}),{target:{value:'My initial idea'}});fireEvent.click(screen.getByRole('button',{name:'Speak your language'}));window.scrollTo.mockClear();let receipt;act(()=>{receipt=captured.props.onPlan({mode:choice.source.includes('CLASSIC')?'quick':'photo',product:choice.source.includes('CLASSIC')?'classic':'photo',plan:{stage:'draft',message:'Wishing you a bright and happy birthday.',script:'Wishing you a bright and happy birthday.',tone:'warm'}});});expect(await receipt).toEqual({applied:true,target:'message'});expect(screen.getByRole('region',{name:'Message inside your card'})).toHaveTextContent('Wishing you a bright and happy birthday.');expect(screen.getByRole('region',{name:'AI conversation'})).toBeVisible();expect(fetch).not.toHaveBeenCalled();
});
