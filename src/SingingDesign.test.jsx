import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {test,expect,beforeEach,afterEach,vi} from 'vitest';
import SimpleStudio from './SimpleStudio';
vi.mock('./LiveConsultation',()=>({default:React.forwardRef(function Guide(props,ref){React.useImperativeHandle(ref,()=>({start:vi.fn(),stop:vi.fn()}));return <p>Voice guide</p>;})}));
beforeEach(()=>{sessionStorage.clear();localStorage.clear();global.fetch=vi.fn();window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();});
afterEach(cleanup);
test.each(['Create with AI help','Create it myself'])('both entry routes offer the same third singing card: %s',entry=>{
 render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:entry}));
 const group=screen.getByRole('group',{name:'Choose how to create'});expect(group.querySelectorAll('button')).toHaveLength(3);
 fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));expect(screen.getByRole('region',{name:'Create your singing card'})).toBeVisible();expect(document.activeElement.id).toBe('create-card');
 expect(screen.getByRole('button',{name:/My photo/})).toHaveAttribute('aria-pressed','true');expect(fetch).not.toHaveBeenCalled();
});
test('singer selection survives refresh and back without creating an order',()=>{
 const view=render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));fireEvent.click(screen.getByRole('button',{name:'Male',exact:true}));
 view.unmount();render(<SimpleStudio apiBase="/api"/>);expect(screen.getByRole('button',{name:'Male',exact:true})).toHaveAttribute('aria-pressed','true');fireEvent.click(screen.getByRole('button',{name:'Back'}));expect(screen.getByRole('heading',{name:'Who will sing?'})).toBeVisible();fireEvent.click(screen.getByRole('button',{name:'Back'}));expect(screen.getByRole('group',{name:'Choose how to create'})).toBeVisible();expect(fetch).not.toHaveBeenCalled();
});

test('My photo opens upload step and retains portrait and permission when returning',()=>{
 URL.createObjectURL=vi.fn(()=>"blob:singing-portrait");URL.revokeObjectURL=vi.fn();
 render(<SimpleStudio apiBase="/api"/>);
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));
 fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));
 fireEvent.click(screen.getByRole('button',{name:/My photo/}));
 expect(screen.getByRole('heading',{name:'Add your photo.'})).toBeVisible();
 expect(screen.queryByRole('button',{name:/K-pop singer/})).not.toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Choose my song'})).toBeDisabled();
 expect(screen.getByText('Choose a photo first, then confirm permission to continue.')).toBeVisible();
 expect(screen.getByLabelText(/Choose a photo/)).toHaveClass('singing-file-input');
 fireEvent.change(screen.getByLabelText(/Choose a photo/),{target:{files:[new File(['portrait'],'portrait.jpg',{type:'image/jpeg'})]}});
 expect(screen.getByAltText('Your singing portrait')).toHaveAttribute('src','blob:singing-portrait');
 expect(screen.getByRole('button',{name:'Choose my song'})).toBeDisabled();
 expect(screen.getByText('Confirm photo permission below to choose your song.')).toBeVisible();
 fireEvent.click(screen.getByRole('checkbox'));
 expect(screen.getByText('Your photo is ready for your singing card.')).toBeVisible();
 expect(screen.getByRole('button',{name:'Choose my song'})).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'Back'}));
 fireEvent.click(screen.getByRole('button',{name:/My photo/}));
 expect(screen.getByAltText('Your singing portrait')).toBeVisible();
 expect(screen.getByRole('checkbox')).toBeChecked();
 expect(fetch).not.toHaveBeenCalled();
});

test('song choices retain lyrics on back and public visitors cannot start a billed generation',()=>{
 render(<SimpleStudio apiBase="/api"/>);
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));
 fireEvent.click(screen.getByRole('button',{name:'Male',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));
 fireEvent.click(screen.getByRole('button',{name:/Birthday sunshine/}));
 expect(screen.getByLabelText('Your lyrics').value).toContain('Today is yours');
 expect(screen.getByRole('button',{name:'Create my singing video'})).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox'));
 fireEvent.click(screen.getByRole('button',{name:'Create my singing video'}));
 expect(screen.getByRole('button',{name:'Create my singing video'})).toBeDisabled();expect(screen.getByText('Choose your singer and personalize your lyrics. Video creation is not open yet.')).toBeVisible();expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Back'}));expect(screen.getByRole('button',{name:'Male',exact:true})).toHaveAttribute('aria-pressed','true');
 fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));expect(screen.getByLabelText('Your lyrics').value).toContain('Today is yours');
});

 test('private app connects singer and custom lyrics to the real generation controller',async()=>{
 sessionStorage.setItem('dmc:review-token','a'.repeat(64));
 global.fetch=vi.fn(async(_url,options)=>({ok:true,json:async()=>options?.method==='POST'?{jobId:'existing',accessToken:'job-token',status:'completed',step:'ready',videoUrl:'https://example.test/existing.mp4'}:{status:'completed',step:'ready',videoUrl:'https://example.test/existing.mp4'}}));
 render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));fireEvent.click(screen.getByRole('button',{name:'Male',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));fireEvent.click(screen.getByRole('button',{name:/Always with you/}));fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'My own lyrics'}});fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'Create my singing video'}));
 await screen.findByRole('link',{name:'Open my finished video'});const [,options]=fetch.mock.calls.find(([,o])=>o?.method==='POST');expect(options.body.get('gender')).toBe('Male');expect(options.body.get('lyrics')).toBe('My own lyrics');expect(options.body.get('songId')).toBe('love-ballad');expect(document.querySelector('video.singing-finished-video')).toHaveAttribute('src','https://example.test/existing.mp4');
 });
