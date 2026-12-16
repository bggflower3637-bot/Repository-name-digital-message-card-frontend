import React from 'react';
import {render,screen,fireEvent,act} from '@testing-library/react';
import {vi,test,expect,beforeEach,afterEach} from 'vitest';
const capture=vi.hoisted(()=>({props:null}));
vi.mock('./LiveConsultation',async()=>{const R=await import('react');return {default:R.forwardRef((props,ref)=>{capture.props=props;R.useImperativeHandle(ref,()=>({start(){},stop(){}}));return null;})};});
import App from './App';
beforeEach(()=>{sessionStorage.clear();localStorage.clear();window.history.replaceState({},'','/card-studio');global.fetch=vi.fn();window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue({top:20,bottom:80,left:0,right:300,width:300,height:60});});
afterEach(()=>vi.restoreAllMocks());
async function move(){let result;await act(async()=>{result=await capture.props.onNavigate('review');});expect(result).toBe(true);}
test('AI navigation shares readiness with final review and preserves data on Back',async()=>{
 render(<App/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself',exact:true}));fireEvent.click(screen.getByRole('button',{name:/Start with your words/}));fireEvent.change(screen.getByRole('textbox',{name:'Your message',exact:true}),{target:{value:'Happy birthday, Mom'}});fireEvent.click(screen.getByRole('button',{name:'Review wording',exact:true}));
 expect(capture.props.context.screen.contactReady).toBe(false);await move();expect(document.getElementById('card-request-details')).toHaveFocus();
 fireEvent.change(screen.getByLabelText('Your email'),{target:{value:'invalid'}});expect(capture.props.context.screen.contactReady).toBe(false);
 fireEvent.change(screen.getByLabelText('Your email'),{target:{value:'qa@example.test'}});fireEvent.change(screen.getByLabelText('Order number'),{target:{value:'TEST-001'}});fireEvent.change(screen.getByLabelText('Name on your order'),{target:{value:'QA'}});expect(capture.props.context.screen.contactReady).toBe(true);await move();expect(document.getElementById('production-review-action')).toHaveFocus();
 fireEvent.click(screen.getByRole('button',{name:/Review production details/}));expect(capture.props.context.screen.stage).toBe('production_review');await move();expect(document.getElementById('message-preview')).toHaveFocus();expect(screen.getByRole('button',{name:'Approve & request production',exact:true})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Back',exact:true}));expect(screen.getByRole('region',{name:'Message inside your card',exact:true})).toHaveTextContent('Happy birthday, Mom');expect(screen.getByLabelText('Your email')).toHaveValue('qa@example.test');expect(fetch).not.toHaveBeenCalled();
},15000);
