import React from 'react';
import {render,screen,fireEvent,cleanup,act} from '@testing-library/react';
import {vi,test,expect,afterEach} from 'vitest';
import SimpleStudio from './SimpleStudio';
const calls=vi.hoisted(()=>({start:vi.fn(),props:null}));
vi.mock('./LiveConsultation',()=>({default:React.forwardRef(function Guide(props,ref){calls.props=props;const[active,setActive]=React.useState(false);React.useImperativeHandle(ref,()=>({start:()=>{calls.start(props.context);setActive(true);props.onActiveChange(true);},stop:()=>{setActive(false);props.onActiveChange(false);}}));return active?<button onClick={()=>{setActive(false);props.onActiveChange(false);}}>Stop AI voice guide</button>:null;})}));
afterEach(()=>{cleanup();sessionStorage.clear();calls.start.mockClear();vi.restoreAllMocks();});
function begin(){vi.spyOn(HTMLElement.prototype,"getBoundingClientRect").mockReturnValue({x:0,y:0,top:0,left:0,right:390,bottom:600,width:390,height:600});window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();global.fetch=vi.fn();render(<SimpleStudio assistantV1 apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));}
test.each([/01 \/ CLASSIC/,/02 \/ TALKING PHOTO/])('summoning and stopping voice keeps manual writing and screen: %s',card=>{
 begin();fireEvent.click(screen.getByRole('button',{name:card}));fireEvent.change(screen.getByRole('textbox',{name:'Your message'}),{target:{value:'Keep these exact personal words'}});const focus=document.activeElement;window.scrollTo.mockClear();fireEvent.click(screen.getByRole('button',{name:'Call AI voice guide'}));expect(calls.start).toHaveBeenCalledWith(expect.objectContaining({story:'Keep these exact personal words',screen:expect.objectContaining({stage:'story'})}));expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('Keep these exact personal words');expect(window.scrollTo).not.toHaveBeenCalled();
 // The real stop control is portalled; the mock lives under the hidden voice panel.
 fireEvent.click(screen.getByText('Stop AI voice guide'));expect(screen.getByRole('button',{name:'Call AI voice guide'})).toBeVisible();fireEvent.click(screen.getByRole('button',{name:'Call AI voice guide'}));expect(calls.start).toHaveBeenCalledTimes(2);expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('Keep these exact personal words');
});
test('singing can summon AI with current lyrics without changing singer or style',()=>{
 begin();fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));fireEvent.click(screen.getByRole('button',{name:'Male',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'My own chorus'}});fireEvent.click(screen.getByRole('button',{name:'Call AI voice guide'}));expect(calls.start).toHaveBeenCalledWith(expect.objectContaining({product:'singing',story:'My own chorus',screen:expect.objectContaining({stage:'singing_lyrics',singerSelected:true})}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('My own chorus');
});


test.each([['choose_classic','Create your message video'],['choose_photo','Create your talking photo'],['choose_singing','Create your singing card']])('confirmed AI navigation opens only the selected %s screen',async(target,region)=>{
 begin();fireEvent.click(screen.getByRole('button',{name:'Call AI voice guide'}));expect(screen.getByRole('group',{name:'Choose how to create'})).toBeVisible();let accepted,pending;act(()=>{pending=calls.props.onNavigate(target);});await act(async()=>{accepted=await pending;});expect(accepted).toBe(true);expect(screen.getByRole('region',{name:region})).toBeVisible();expect(await calls.props.onNavigate('generate_video')).toBe(false);expect(fetch).not.toHaveBeenCalled();
});

test('header language invitation replaces the create link and summons the same guide in place',()=>{
 window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();global.fetch=vi.fn();render(<SimpleStudio assistantV1 apiBase="/api"/>);expect(screen.queryByRole('link',{name:/Create a message/})).not.toBeInTheDocument();const invitation=screen.getByRole('button',{name:'Speak your language'});fireEvent.click(invitation);expect(calls.start).toHaveBeenCalledTimes(1);expect(invitation).toHaveAttribute('aria-pressed','true');expect(window.scrollTo).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
});

test('voice lyrics are visible before a singer or photo is chosen and survive stopping voice',async()=>{
 begin();fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));fireEvent.click(screen.getByRole('button',{name:'Call AI voice guide'}));act(()=>calls.props.onPlan({product:'singing',mode:'quick',plan:{stage:'draft',message:'엄마 생일 축하해요\n늘 함께할게요'}}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('엄마 생일 축하해요\n늘 함께할게요');expect(screen.getByRole('group',{name:'Choose your singer'})).toBeVisible();expect(fetch).not.toHaveBeenCalled();fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'수정한 가사'}});fireEvent.click(screen.getByText('Stop AI voice guide'));expect(screen.getByLabelText('Your lyrics')).toHaveValue('수정한 가사');fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));fireEvent.click(screen.getByRole('button',{name:'Male',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('수정한 가사');expect(screen.getAllByLabelText('Your lyrics')).toHaveLength(1);expect(fetch).not.toHaveBeenCalled();
});
