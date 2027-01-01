import React,{useState} from 'react';
import {render,screen,fireEvent,waitFor,cleanup,act} from '@testing-library/react';
import {test,expect,vi,afterEach} from 'vitest';
import SingingSong from './SingingSong';
afterEach(cleanup);
test('generation submits once, displays finished video and reload only polls the saved job',async()=>{
 let saved;const onStageChange=vi.fn();
 const initial={source:'photo',gender:'Female',songId:'birthday-pop',lyrics:'A little song for you',lyricsConsent:true};
 function Harness({initialValue=initial}){const [value,setValue]=useState(initialValue);return <SingingSong value={value} onChange={v=>{saved=v;setValue(v);}} photo={new File(['portrait'],'portrait.jpg',{type:'image/jpeg'})} consent apiBase="/api" reviewToken="private-review" generationEnabled onStageChange={onStageChange}/>;}
 let finishStatus;const completed=new Promise(resolve=>{finishStatus=resolve;});
 global.fetch=vi.fn(async(url,options)=>({ok:true,json:async()=>{if(options?.method==='POST')return {jobId:'sing_saved',accessToken:'private-job',status:'queued',step:'waiting'};await completed;return {jobId:'sing_saved',status:'completed',step:'ready',videoUrl:'https://example.test/finished.mp4'};}}));
 const view=render(<Harness/>);fireEvent.click(screen.getByRole('checkbox',{name:/I approve these final/}));const button=screen.getByRole('button',{name:'Create my singing video'});
 fireEvent.click(button);fireEvent.click(button);
 await waitFor(()=>expect(onStageChange).toHaveBeenCalledTimes(1));finishStatus();
 await screen.findByText('Your singing card is ready.');
 expect(fetch.mock.calls.filter(([,o])=>o?.method==='POST')).toHaveLength(1);
 await waitFor(()=>expect(onStageChange).toHaveBeenCalledTimes(2));
 const body=fetch.mock.calls.find(([,o])=>o?.method==='POST')[1].body;
 expect(body.get('source')).toBe('photo');expect(body.get('lyrics')).toBe(initial.lyrics);expect(body.get('photo').name).toBe('portrait.jpg');
 expect(document.querySelector('video')).toHaveAttribute('src','https://example.test/finished.mp4');expect(screen.queryByRole('button',{name:'Check again'})).not.toBeInTheDocument();expect(screen.getByRole('link',{name:'Open my finished video'})).toHaveAttribute('target','_blank');
 view.unmount();fetch.mockClear();render(<Harness initialValue={saved}/>);
 await waitFor(()=>expect(document.querySelector('video')).toBeInTheDocument());
 expect(fetch.mock.calls.every(([,o])=>o?.method!=='POST')).toBe(true);
});
test('uncertain responses keep the same request id on retry',async()=>{
 let saved;
 function Harness(){const [value,setValue]=useState({source:'character',gender:'Male',songId:'thank-you',lyrics:'Thank you',lyricsConsent:true});return <SingingSong value={value} onChange={v=>{saved=v;setValue(v);}} apiBase="/api" reviewToken="private-review" generationEnabled/>;}
 global.fetch=vi.fn().mockRejectedValue(Error('Connection lost.'));render(<Harness/>);fireEvent.click(screen.getByRole('checkbox',{name:/I approve these final/}));
 fireEvent.click(screen.getByRole('button',{name:'Create my singing video'}));await screen.findByRole('alert');
 const id=saved.attemptId;expect(screen.getByLabelText('Your lyrics')).toBeDisabled();expect(screen.getByText(/Retry checks the same saved request/)).toBeVisible();expect(screen.queryByText('Ready to create your singing video.')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Retry the same request'}));
 await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));
 expect(fetch.mock.calls[0][1].body.get('requestId')).toBe(id);expect(fetch.mock.calls[1][1].body.get('requestId')).toBe(id);
});
test('public preview preserves custom Korean lyrics across song styles and blocks creation even with a saved review token',()=>{
 global.fetch=vi.fn();
 function Harness(){const [value,setValue]=useState({source:'character',gender:'Male'});return <SingingSong value={value} onChange={setValue} apiBase="/api" reviewToken="saved-review-token"/>;}
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:/Birthday sunshine/}));
 fireEvent.click(screen.getByText('Write my own lyrics'));fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'너의 꿈을 응원할게'}});
 fireEvent.click(screen.getByRole('button',{name:/Always with you/}));expect(screen.getByLabelText('Your lyrics')).toHaveValue('너의 꿈을 응원할게');
 fireEvent.click(screen.getByRole('checkbox',{name:/These are my own lyrics/}));const create=screen.getByRole('button',{name:'Create my singing video'});expect(create).toBeDisabled();fireEvent.click(create);expect(fetch).not.toHaveBeenCalled();
 expect(screen.getByText('Choose your singer and personalize your lyrics. Video creation is not open yet.')).toBeVisible();
});

test('explains missing lyrics consent and enables the create button when checked',()=>{
 function Harness(){const [value,setValue]=useState({source:'character',gender:'Male',songId:'love-ballad',lyrics:'For you'});return <SingingSong value={value} onChange={setValue} apiBase="/api" reviewToken="private-review" generationEnabled/>;}
 render(<Harness/>);expect(screen.getByRole('button',{name:'Create my singing video'})).toBeDisabled();expect(screen.getByText('Check the lyrics permission box above to enable video creation.')).toBeVisible();fireEvent.click(screen.getByRole('checkbox',{name:/These are my own lyrics/}));expect(screen.getByRole('button',{name:'Create my singing video'})).toBeDisabled();fireEvent.click(screen.getByRole('checkbox',{name:/I approve these final/}));expect(screen.getByRole('button',{name:'Create my singing video'})).toBeEnabled();expect(screen.getByText('Ready to create your singing video.')).toBeVisible();
});

test('Check again retries only the saved status and disappears once the existing video is ready',async()=>{
 const value={job:{jobId:'saved',accessToken:'private-job'}};
 global.fetch=vi.fn().mockRejectedValueOnce(Error('Network')).mockResolvedValue({ok:true,json:async()=>({status:'completed',step:'ready',videoUrl:'https://example.test/saved.mp4'})});
 render(<SingingSong value={value} onChange={()=>{}} apiBase="/api"/>);await screen.findByRole('alert');fireEvent.click(screen.getByRole('button',{name:'Check again'}));
 await screen.findByRole('link',{name:'Open my finished video'});expect(screen.queryByRole('button',{name:'Check again'})).not.toBeInTheDocument();expect(fetch).toHaveBeenCalledTimes(2);expect(fetch.mock.calls.every(([url,options])=>url==='/api/singing-videos/saved'&&options.method!=='POST')).toBe(true);
});

test('AI writes editable lyrics without generating a song and requires permission review again',async()=>{
 let saved;function Harness(){const [value,setValue]=useState({songId:'birthday-pop',lyrics:'Old words',lyricsConsent:true});return <SingingSong value={value} onChange={v=>{saved=v;setValue(v);}} apiBase="/api"/>;}
 global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({plan:{stage:'draft',message:'Shine today, Mom'}})});
 render(<Harness/>);fireEvent.click(screen.getByText('Create lyrics with AI'));fireEvent.change(screen.getByLabelText('Who is it for, and what would you like to say?'),{target:{value:'Birthday lyrics for Mom'}});fireEvent.click(screen.getByRole('button',{name:'Generate lyrics'}));
 const use=await screen.findByRole('button',{name:'Use these lyrics'});
 expect(saved.lyrics).toBe('Old words');expect(saved.lyricsConsent).toBe(true);
 fireEvent.click(use);await screen.findByText(/AI lyrics added/);expect(saved.lyrics).toBe('Shine today, Mom');expect(saved.lyricsConsent).toBe(false);expect(fetch).toHaveBeenCalledTimes(1);expect(fetch.mock.calls[0][0]).toBe('/api/card-concierge');expect(JSON.parse(fetch.mock.calls[0][1].body).product).toBe('singing');
});

test('late AI lyrics do not overwrite edits made while waiting',async()=>{
 let resolve;global.fetch=vi.fn().mockImplementation(()=>new Promise(r=>resolve=r));function Harness(){const [value,setValue]=useState({songId:'birthday-pop',lyricStory:'Test',lyrics:'Original'});return <SingingSong value={value} onChange={setValue} apiBase="/api"/>;}
 render(<Harness/>);fireEvent.click(screen.getByText('Create lyrics with AI'));fireEvent.click(screen.getByRole('button',{name:'Generate lyrics'}));fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'My new edit'}});resolve({ok:true,json:async()=>({plan:{stage:'draft',message:'Stale AI draft'}})});
 await screen.findByText(/Your edits have been kept/);expect(screen.getByLabelText('Your lyrics')).toHaveValue('My new edit');
});

test('too many lyric lines are explained before any video request starts',()=>{
 global.fetch=vi.fn();function Harness(){const [value,setValue]=useState({source:'character',gender:'Male',songId:'thank-you',lyrics:'one\ntwo\nthree\nfour\nfive\nsix\nseven',lyricsConsent:true});return <SingingSong value={value} onChange={setValue} apiBase="/api" reviewToken="private" generationEnabled/>;}
 render(<Harness/>);expect(screen.getByText(/7 \/ 6 lines/)).toBeVisible();expect(screen.getByRole('button',{name:'Create my singing video'})).toBeDisabled();expect(screen.getByText('Keep your lyrics within 180 characters and 6 lines.')).toBeVisible();
 fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'one\ntwo\nthree\nfour\nfive\nsix'}});const rights=screen.getByRole('checkbox',{name:/These are my own/});expect(rights).not.toBeChecked();fireEvent.click(rights);fireEvent.click(screen.getByRole('checkbox',{name:/I approve these final/}));expect(screen.getByRole('button',{name:'Create my singing video'})).toBeEnabled();expect(fetch).not.toHaveBeenCalled();
});

test('pending lyric drafts can be cancelled without starting a video or accepting stale results',async()=>{
 let resolve;global.fetch=vi.fn(()=>new Promise(r=>resolve=r));
 function Harness(){const [value,setValue]=useState({source:'character',gender:'Male',songId:'love-ballad',lyrics:'My original words',lyricStory:'For Mom',lyricsConsent:true});return <SingingSong value={value} onChange={setValue} apiBase="/api" reviewToken="private" generationEnabled/>;}
 render(<Harness/>);fireEvent.click(screen.getByRole('checkbox',{name:/I approve these final/}));fireEvent.click(screen.getByText('Create lyrics with AI'));
 const write=screen.getByRole('button',{name:'Generate lyrics'});fireEvent.click(write);fireEvent.click(write);
 expect(fetch).toHaveBeenCalledTimes(1);expect(screen.getByText('Create my singing video')).toBeDisabled();expect(screen.getByRole('button',{name:/Always with you/})).toBeDisabled();
 const signal=fetch.mock.calls[0][1].signal;fireEvent.click(screen.getByRole('button',{name:'Cancel lyric draft'}));expect(signal.aborted).toBe(true);expect(screen.getByText('Create my singing video')).toBeEnabled();
 resolve({ok:true,json:async()=>({plan:{stage:'draft',message:'Late draft'}})});await waitFor(()=>expect(screen.getByText(/Writing cancelled/)).toBeVisible());expect(screen.getByLabelText('Your lyrics')).toHaveValue('My original words');expect(screen.getByLabelText('Who is it for, and what would you like to say?')).toHaveValue('For Mom');
});

test('leaving a pending lyric draft aborts its request',()=>{
 global.fetch=vi.fn(()=>new Promise(()=>{}));const view=render(<SingingSong value={{songId:'birthday-pop',lyricStory:'Test',lyrics:'Keep me'}} onChange={()=>{}} apiBase="/api"/>);fireEvent.click(screen.getByText('Create lyrics with AI'));fireEvent.click(screen.getByRole('button',{name:'Generate lyrics'}));const signal=fetch.mock.calls[0][1].signal;view.unmount();expect(signal.aborted).toBe(true);
});
test('dictate a story, compare another draft and edit before accepting',async()=>{
 let mic;
 vi.stubGlobal('SpeechRecognition',class{start(){mic=this;this.onstart();}stop(){this.onend();}abort(){}});
 try{
  function Harness(){const [value,setValue]=useState({source:'photo',songId:'birthday-pop',lyrics:'Original'});return <SingingSong value={value} onChange={setValue} apiBase="/api"/>;}
  const draft=message=>({ok:true,json:async()=>({plan:{stage:'draft',message}})});
  global.fetch=vi.fn().mockResolvedValueOnce(draft('First chorus')).mockResolvedValueOnce(draft('Second chorus'));
  render(<Harness/>);
  const click=name=>fireEvent.click(screen.getByRole('button',{name}));
  click('Write my own lyrics');
  fireEvent.change(screen.getByLabelText('Your lyrics'),{target:{value:'My own line'}});
  click('Create lyrics with AI');click('Dictate your story');
  act(()=>mic.onresult({results:[[{transcript:'엄마 생신을 축하하고 싶어요'}]]}));
  expect(screen.getByRole('button',{name:'Generate lyrics'})).toBeDisabled();
  expect(fetch).not.toHaveBeenCalled();
  click('Stop dictation');click('Generate lyrics');
  await screen.findByText('First chorus');
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({story:'엄마 생신을 축하하고 싶어요',product:'singing',music:expect.stringContaining('pop')});
  click('Try again');await screen.findByText('Second chorus');click('Edit myself');
  fireEvent.change(screen.getByLabelText('Edit the AI draft'),{target:{value:'Custom chorus'}});
  expect(screen.getByLabelText('Your lyrics')).toHaveValue('My own line');
  click('Use these lyrics');expect(screen.getByLabelText('Your lyrics')).toHaveValue('Custom chorus');
  expect(fetch.mock.calls.map(c=>c[0])).toEqual(['/api/card-concierge','/api/card-concierge']);
 }finally{vi.unstubAllGlobals();}
});

test.each(['person','pet'])('%s public photo waits for rights, approved details and server price before sending the exact lyrics to checkout',async subject=>{
 const photo=new File(['local'],'portrait.jpg',{type:'image/jpeg'});
 function Harness(){
  const [value,setValue]=useState({source:'photo',photoSubject:subject==='pet'?'pet':undefined,gender:'Female',songId:'birthday-pop',lyrics:'One song for you',lyricsConsent:false});
  return <SingingSong value={value} onChange={setValue} photo={photo} consent apiBase="/api"/>;
 }
 global.fetch=vi.fn(async url=>url.endsWith('/singing-checkout')?{ok:true,json:async()=>({enabled:true,amount:1499,currency:'usd'})}:{ok:false,json:async()=>({error:'Fixture checkout stopped'})});
 render(<Harness/>);
 const buy=await screen.findByRole('button',{name:/Buy Singing Photo.*14.99/});
 expect(buy).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox',{name:/These are my own/}));
 const approve=screen.getByRole('checkbox',{name:/I approve these final/});
 fireEvent.click(approve);expect(buy).toBeEnabled();
 fireEvent.click(screen.getByRole('radio',{name:'Male'}));expect(buy).toBeDisabled();
 fireEvent.click(approve);fireEvent.click(buy);fireEvent.click(buy);
 await screen.findByText('Fixture checkout stopped');
 expect(fetch).toHaveBeenCalledTimes(2);
 const [url,{body}]=fetch.mock.calls[1];expect(url).toBe('/api/create-checkout-session');expect(body.get('photoSubject')).toBe(subject==='pet'?'pet':null);
 expect(body.get('lyrics')).toBe('One song for you');expect(body.get('photo').name).toBe('portrait.jpg');
 expect(body.get('gender')).toBe('Male');expect(body.get('flow')).toBe('singing');
 expect(body.has('amount')).toBe(false);
});

test('style opens a choice without sample lyrics, empty stories cannot request a draft',()=>{
 global.fetch=vi.fn();const step=vi.fn();
 function Harness(){const [value,set]=useState({source:'photo'});return <SingingSong onLyricsStep={step} value={value} onChange={set} apiBase="/api"/>;}
 render(<Harness/>);
 const click=name=>fireEvent.click(screen.getByRole('button',{name}));
 click(/Always with you/);
 expect(step).toHaveBeenLastCalledWith('choose');
 expect(screen.getByLabelText('Your lyrics')).toHaveValue('');
 expect(screen.queryByRole('textbox')).toBeNull();
 click('Create lyrics with AI');
 expect(step).toHaveBeenLastCalledWith('story');
 expect(screen.getAllByRole('textbox')).toHaveLength(1);
 expect(screen.getByRole('button',{name:'Generate lyrics'})).toBeDisabled();
 click('Generate lyrics');expect(fetch).not.toHaveBeenCalled();
 click('Write my own lyrics');expect(screen.getByLabelText('Your lyrics')).toBeVisible();
});
