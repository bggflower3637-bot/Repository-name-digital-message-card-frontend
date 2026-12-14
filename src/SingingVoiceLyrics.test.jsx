import React,{forwardRef} from 'react';
import {render,screen,fireEvent,act,cleanup} from '@testing-library/react';
import {test,expect,vi,afterEach} from 'vitest';
const captured=vi.hoisted(()=>({props:null}));
vi.mock('./LiveConsultation',()=>({default:forwardRef((props,_ref)=>{captured.props=props;return null;})}));
import App from './App';
afterEach(()=>{cleanup();sessionStorage.clear();localStorage.clear();});
test('voice lyric plan populates Singing editor without starting video and Classic plans cannot overwrite it',()=>{
 sessionStorage.clear();localStorage.clear();global.fetch=vi.fn();window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();
 render(<App/>);fireEvent.click(screen.getByRole('button',{name:/Let your photo sing/}));fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));fireEvent.click(screen.getByRole('button',{name:'Male',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));
 act(()=>captured.props.onPlan({product:'singing',plan:{stage:'draft',message:'A new song just for Mom'}}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('A new song just for Mom');
 act(()=>captured.props.onPlan({product:'classic',plan:{stage:'draft',message:'Wrong card'}}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('A new song just for Mom');expect(fetch).not.toHaveBeenCalled();
});
