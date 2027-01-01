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
 expect(screen.getByRole('button',{name:/My photo/})).toHaveAttribute('aria-pressed','false');expect(fetch).not.toHaveBeenCalled();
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
 expect(screen.getByLabelText('Your lyrics')).not.toBeVisible();fireEvent.click(screen.getByText('Write my own lyrics'));expect(screen.getByLabelText('Your lyrics')).toHaveValue('');fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'Test chorus'}});
 expect(screen.getByText('Create my singing video')).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox',{name:/These are my own lyrics/}));
 fireEvent.click(screen.getByText('Create my singing video'));
 expect(screen.getByText('Create my singing video')).toBeDisabled();expect(screen.getByText('Choose your singer and personalize your lyrics. Video creation is not open yet.')).toBeVisible();expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Back'}));expect(screen.getByRole('button',{name:'Male',exact:true})).toHaveAttribute('aria-pressed','true');
 fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('Test chorus');
});

 test('private app connects singer and custom lyrics to the real generation controller',async()=>{
 sessionStorage.setItem('dmc:review-token','a'.repeat(64));
 global.fetch=vi.fn(async(_url,options)=>({ok:true,json:async()=>options?.method==='POST'?{jobId:'existing',accessToken:'job-token',status:'completed',step:'ready',videoUrl:'https://example.test/existing.mp4'}:{status:'completed',step:'ready',videoUrl:'https://example.test/existing.mp4'}}));
 render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));fireEvent.click(screen.getByRole('button',{name:'Male',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));fireEvent.click(screen.getByRole('button',{name:/Always with you/}));fireEvent.click(screen.getByText('Write my own lyrics'));fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'My own lyrics'}});fireEvent.click(screen.getByRole('checkbox',{name:/These are my own lyrics/}));fireEvent.click(screen.getByRole('checkbox',{name:/I approve these final/}));fireEvent.click(screen.getByText('Create my singing video'));
 await screen.findByRole('link',{name:'Open my finished video'});const [,options]=fetch.mock.calls.find(([,o])=>o?.method==='POST');expect(options.body.get('gender')).toBe('Male');expect(options.body.get('lyrics')).toBe('My own lyrics');expect(options.body.get('songId')).toBe('love-ballad');expect(document.querySelector('video.singing-finished-video')).toHaveAttribute('src','https://example.test/existing.mp4');
 });

test('saved card and fresh singing draft stay separate through back, view and refresh',async()=>{
 const old={source:'character',gender:'Male',songId:'love-ballad',lyrics:'Old lyrics',lyricsConsent:true,step:'song',attemptId:'old-attempt',job:{jobId:'old-card',accessToken:'old-token',status:'completed'}};
 sessionStorage.setItem('dmc:simple-draft',JSON.stringify({singingSelected:true,singing:old,creationStyle:'manual',choosing:false}));
 global.fetch=vi.fn(async()=>({ok:true,json:async()=>({status:'completed',step:'ready',videoUrl:'https://example.test/old.mp4'})}));
 const view=render(<SimpleStudio apiBase="/api"/>);expect(screen.getByRole('heading',{name:'Your singing cards.'})).toBeVisible();expect(screen.queryByText('Your little performance.')).not.toBeInTheDocument();expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Create a new singing card'}));expect(screen.getByRole('heading',{name:'Who will sing?'})).toBeVisible();fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));expect(screen.getByRole('button',{name:'Female',exact:true})).toHaveAttribute('aria-pressed','false');expect(screen.getByRole('button',{name:'Choose my song'})).toBeDisabled();fireEvent.click(screen.getByRole('button',{name:'Female',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('');expect(screen.queryByText('Your little performance.')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:/A little thank you/}));fireEvent.click(screen.getByText('Write my own lyrics'));fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'New draft lyrics'}});
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));fireEvent.click(screen.getByRole('button',{name:'View my singing card'}));await screen.findByRole('link',{name:'Open my finished video'});expect(screen.getByRole('heading',{name:'Your singing card.'})).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Back'}));expect(screen.getByRole('heading',{name:'Your singing cards.'})).toBeVisible();fireEvent.click(screen.getByRole('button',{name:'Continue my draft'}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('New draft lyrics');
 view.unmount();render(<SimpleStudio apiBase="/api"/>);expect(screen.getByLabelText('Your lyrics')).toHaveValue('New draft lyrics');fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));expect(screen.getByRole('button',{name:'View my singing card'})).toBeVisible();expect(fetch.mock.calls.every(([,options])=>options?.method!=='POST')).toBe(true);
});

test('real refresh clears the creation flow but keeps completed cards only in saved cards',()=>{
 const prior=Object.getOwnPropertyDescriptor(window.performance,'getEntriesByType');Object.defineProperty(window.performance,'getEntriesByType',{configurable:true,value:()=>[{type:'reload'}]});
 try{
  sessionStorage.setItem('dmc:simple-draft',JSON.stringify({singingSelected:true,creationStyle:'manual',choosing:false,singing:{source:'character',gender:'Male',songId:'love-ballad',lyrics:'Old lyrics',lyricsConsent:true,job:{jobId:'saved',accessToken:'token',status:'completed'}},sender:'Old sender'}));
  render(<SimpleStudio apiBase="/api"/>);expect(screen.getByRole('heading',{name:'One story. Three ways to tell it.'})).toBeVisible();expect(screen.queryByText('Your little performance.')).not.toBeInTheDocument();expect(window.location.hash).toBe('#top');expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));expect(screen.getByRole('button',{name:'View my singing card'})).toBeVisible();expect(screen.queryByRole('button',{name:'Continue my draft'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Create a new singing card'}));fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));fireEvent.click(screen.getByRole('button',{name:'Female',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('');expect(fetch).not.toHaveBeenCalled();
 }finally{if(prior)Object.defineProperty(window.performance,'getEntriesByType',prior);else delete window.performance.getEntriesByType;}
});

test('AI lyric story and edited lyrics survive repeated back and return without requests',()=>{
 render(<SimpleStudio apiBase="/api"/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));fireEvent.click(screen.getByRole('button',{name:/K-pop singer/}));fireEvent.click(screen.getByRole('button',{name:'Male',exact:true}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));
 fireEvent.click(screen.getByRole('button',{name:/Birthday sunshine/}));fireEvent.click(screen.getByText('Create lyrics with AI'));fireEvent.change(screen.getByLabelText('Who is it for, and what would you like to say?'),{target:{value:'A birthday for Mom'}});fireEvent.click(screen.getByText('Write my own lyrics'));fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'My edited chorus'}});
 for(let i=0;i<5;i++){fireEvent.click(screen.getByRole('button',{name:'Back'}));fireEvent.click(screen.getByRole('button',{name:'Choose my song'}));fireEvent.click(screen.getByText('Create lyrics with AI'));expect(screen.getByLabelText('Who is it for, and what would you like to say?')).toHaveValue('A birthday for Mom');expect(screen.getByLabelText('Your lyrics')).toHaveValue('My edited chorus');}expect(fetch).not.toHaveBeenCalled();
});

test.each([['Male','Jae'],['Female','Aria']])('K-pop %s portrait persists to checkout without uploading another photo',async(gender,name)=>{
 global.fetch=vi.fn(async url=>url.endsWith('/singing-checkout')?{ok:true,json:async()=>({enabled:true,character:true,amount:1499,currency:'usd'})}:{ok:false,json:async()=>({error:'Mock stop'})});
 const {default:App}=await import('./App');render(<App/>);
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));
 const click=name=>fireEvent.click(screen.getByRole('button',{name}));
 click(/03 \/ SINGING/);click(/K-pop singer/);
 expect(screen.getByAltText(name)).toBeVisible();
 click(gender);click('Choose my song');
 click(/Birthday sunshine/);fireEvent.click(screen.getByText('Write my own lyrics'));fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'Test chorus'}});expect(screen.getByAltText(name+' for this production')).toBeVisible();
 fireEvent.click(screen.getByRole('checkbox',{name:/These are my own/}));
 const buy=await screen.findByRole('button',{name:/Buy K-pop Singer.*14.99/});
 fireEvent.click(screen.getByRole('checkbox',{name:/I approve these final/}));
 fireEvent.click(buy);await screen.findByText('Mock stop');
 const data=fetch.mock.calls.find(([url])=>url.endsWith('/create-checkout-session'))[1].body;
 expect(data.get('gender')).toBe(gender);expect(data.get('source')).toBe('character');expect(data.has('photo')).toBe(false);
});
test('saved paid card returns to its private review in the current tab',async()=>{
 const {rememberPerformance}=await import('./SingingLibrary');
 const id='order_'+'a'.repeat(36);
 const status={mode:'singing',singer:'character',gender:'Female',songId:'birthday-pop',paymentStatus:'paid',senderReview:{ready:true}};
 rememberPerformance(id,'fixture',status);rememberPerformance(id,'fixture',status);
 render(<SimpleStudio apiBase="/api"/>);
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));fireEvent.click(screen.getByRole('button',{name:/03 \/ SINGING/}));
 expect(screen.getByAltText('Aria')).toBeVisible();
 expect(screen.getByRole('link',{name:'View my singing card'})).toHaveAttribute('href','/success?flow=singing&order_id='+id+'#session_id=fixture');
});

test.each(['K-pop','Global Pop'])('%s has five singers per voice and keeps the specific portrait when returning',async group=>{
 const roster=(await import('./singers.json')).default.filter(s=>s.group===group);
 const {default:App}=await import('./App');
 global.fetch=vi.fn(async url=>url.endsWith('/singing-checkout')?{ok:true,json:async()=>({enabled:true,character:true,amount:1499,currency:'usd'})}:{ok:false,json:async()=>({error:'Mock stop'})});
 render(<App/>);
 const click=name=>fireEvent.click(screen.getByRole('button',{name}));
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));click(/03 \/ SINGING/);click(new RegExp(group+' singer'));
 for(const gender of ['Male','Female'])expect(roster.filter(s=>s.gender===gender)).toHaveLength(5);
 const buttons=screen.getByRole('group',{name:'Choose your '+group+' singer'}).querySelectorAll('button');
 expect(buttons).toHaveLength(10);
 for(const [i,s] of roster.entries()){
  fireEvent.click(buttons[i]);expect(buttons[i]).toHaveAttribute('aria-pressed','true');
  expect(buttons[i].querySelector('img')).toHaveAttribute('src','/singers/'+s.id+'.webp');
 }
 click('Choose my song');
 const artist=group==='K-pop'?'Nari':'Rose';
 expect(screen.getByAltText(artist)).toBeVisible();
 click('Back');expect(screen.getByAltText(artist).closest('button')).toHaveAttribute('aria-pressed','true');
 click('Choose my song');click(/Birthday sunshine/);fireEvent.click(screen.getByText('Write my own lyrics'));fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'Test chorus'}});
 expect(screen.getByAltText(artist+' for this production')).toBeVisible();
 const buy=await screen.findByRole('button',{name:new RegExp('Buy '+group+' Singer')});
 fireEvent.click(screen.getByRole('checkbox',{name:/These are my own/}));
 fireEvent.click(screen.getByRole('checkbox',{name:/I approve these final/}));
 fireEvent.click(buy);await screen.findByText('Mock stop');
 expect(fetch.mock.calls.find(([url])=>url.endsWith('/create-checkout-session'))[1].body.get('singerId')).toBe(artist.toLowerCase());
},15000);
test('pet and human singer never share image or consent',async()=>{
 render(<SimpleStudio apiBase="/api"/>);
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));
 const click=name=>fireEvent.click(screen.getByRole('button',{name}));
 click(/03 \/ SINGING/);click(/My pet/);
 expect(screen.getByText(/one dog or cat/i)).toBeVisible();
 fireEvent.change(document.querySelector('#singing-photo'),{target:{files:[new File(['fixture'],'pet.jpg',{type:'image/jpeg'})]}});
 const permit=screen.getByRole('checkbox',{name:/this pet photo/});
 expect(permit).not.toBeChecked();fireEvent.click(permit);
 expect(screen.getByRole('button',{name:'Choose my song'})).toBeEnabled();
 click('Back');click(/My photo/);
 expect(screen.queryByRole('checkbox')).toBeNull();
 expect(screen.getByRole('button',{name:'Choose my song'})).toBeDisabled();
});
