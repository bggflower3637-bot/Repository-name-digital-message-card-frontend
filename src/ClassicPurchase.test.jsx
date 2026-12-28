import React from 'react';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {test,vi,expect,afterEach} from 'vitest';
import {ClassicReturn,checkoutUrl} from './ClassicPurchase';
import ClassicPreview from './ClassicPreview';
const plan={tone:'warm',backgroundId:'cloud-drift',script:'Hello',message:'Hello there',musicEnabled:true};
const path='/success?flow=classic&order_id=order_'+ 'a'.repeat(36)+'#session_id=fixture';
const result=data=>({ok:true,json:async()=>data});
afterEach(()=>{cleanup();vi.unstubAllGlobals();sessionStorage.clear();window.history.replaceState(null,'','/');});
test('same purchase retries one checkout, edits start a new attempt',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(result({url:'https://checkout.stripe.com/test'})));
 for(const p of [plan,plan,{...plan,message:'Revised'}])expect(await checkoutUrl('/api',p)).toBe('https://checkout.stripe.com/test');
 const [a,b,c]=fetch.mock.calls.map(call=>JSON.parse(call[1].body));
 expect(a.requestId).toBe(b.requestId);expect(c.requestId).not.toBe(a.requestId);
 expect(a.messageData).toMatchObject({mode:'quick',customText:'Hello',card:{message:'Hello there'},backgroundId:'cloud-drift',musicEnabled:true});
 expect(a).toMatchObject({flow:'classic',productionApproved:true,productionApprovalVersion:1});
});
test('expanded preview keeps checkout error in place, without creating a second request',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({...result({error:'Try again'}),ok:false}));
 render(<ClassicPreview plan={plan} checkoutApi="/api"/>);
 fireEvent.click(screen.getByText('Full screen'));
 fireEvent.click(document.querySelector('.classic-modal-buy button'));
 await waitFor(()=>expect(document.querySelector('.classic-modal-buy')).toHaveTextContent('Try again'));
 expect(fetch).toHaveBeenCalledTimes(1);
});
test('private return shows real finished media and waits for an explicit send',async()=>{
 window.history.replaceState(null,'',path);
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(result({paymentStatus:'paid',videoUrl:'/outputs/test.mp4',senderReview:{ready:true,revision:1,jobId:'j',card:{id:'pink-poppy',title:'Hi',message:'Hello'}}})));
 render(<ClassicReturn apiBase="https://api.example.test"/>);
 fireEvent.click(await screen.findByRole('button',{name:'Open your card'}));
 expect(screen.getByLabelText('Play your personal video')).toHaveAttribute('src','https://api.example.test/outputs/test.mp4');
 expect(screen.queryByText('Request a remake')).toBeNull();
 fireEvent.click(screen.getByText('Send by Email'));
 expect(screen.getByText('Confirm & send card')).toBeDisabled();
 expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer fixture');
 expect(fetch).toHaveBeenCalledTimes(1);
});
test('cancel returns to editor and never starts production',()=>{
 window.history.replaceState(null,'','/cancel?flow=classic');vi.stubGlobal('fetch',vi.fn());
 render(<ClassicReturn apiBase="/api"/>);expect(screen.getByRole('link')).toHaveAttribute('href','/card-studio#create-card');expect(fetch).not.toHaveBeenCalled();
});
test('photo consent, separate retry key and optional layers in multipart checkout',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(result({url:'https://checkout.stripe.com/test'})));
 const portrait={subject:'person',file:new File(['fixture'],'portrait.jpg',{type:'image/jpeg'})};
 await expect(checkoutUrl('/api',plan,portrait)).rejects.toThrow(/permission/);
 expect(fetch).not.toHaveBeenCalled();
 portrait.consent=true;
 await expect(checkoutUrl('/api',plan,portrait)).rejects.toThrow(/voice/);
 for(const p of [plan,plan,{...plan,captionsEnabled:true,backgroundEnabled:true}])await checkoutUrl('/api',{...p,photoVoice:'female_soft'},portrait);
 const [a,b,c]=fetch.mock.calls.map(call=>call[1].body);
 expect(a.get('flow')).toBe('photo');expect(a.get('photo').name).toBe('portrait.jpg');
 expect(a.get('requestId')).toBe(b.get('requestId'));expect(a.get('requestId')).not.toBe(c.get('requestId'));
 expect(JSON.parse(a.get('messageData'))).toMatchObject({mode:'photo',voiceStyle:'female_soft',photoConsent:true,photoSubject:'person',backgroundEnabled:false,captionsEnabled:false});
 expect(JSON.parse(c.get('messageData'))).toMatchObject({backgroundEnabled:true,captionsEnabled:true});
});
test('photo waiting follows real milestones and does not assume payment',async()=>{
 const {PhotoProgress}=await import('./TalkingPhoto');
 const view=status=><PhotoProgress orderId="demo" status={status}/>;
 const {rerender}=render(view({paymentStatus:'pending'}));
 expect(screen.getByRole('status')).toHaveTextContent('Checking your payment');
 expect(screen.queryByText('Payment confirmed')).toBeNull();
 for(const [step,label] of [['waiting_in_queue','in the queue'],['generating_tts','Preparing your message'],['creating_photo_video','coming to life']]){
  rerender(view({step,paymentStatus:'paid'}));
  expect(screen.getByRole('status')).toHaveTextContent(label);
  expect(screen.getByText('Payment confirmed')).toBeVisible();
 }
});
test.each([true,false])('photo status after payment, needsHelp=%s',async needsHelp=>{
 window.history.replaceState(null,'',path.replace('classic','photo'));
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(result({paymentStatus:'paid',step:'creating_photo_video',needsHelp})));
 render(<ClassicReturn apiBase="/api"/>);
 if(needsHelp){expect(await screen.findByRole('alert')).toBeVisible();expect(screen.queryByRole('status')).toBeNull();}
 else expect(await screen.findByText(/coming to life/)).toBeVisible();
});
test.each(['classic','photo','singing'])('%s failed production lets the buyer request review once without paying again',async flow=>{
 window.history.replaceState(null,'',path.replace('classic',flow));
 const failed={paymentStatus:'paid',status:'interrupted',needsHelp:true,reference:'abc12345'};
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(result(failed))
  .mockResolvedValueOnce({ok:false,status:503}).mockResolvedValueOnce(result({supportRequested:true}))
  .mockResolvedValueOnce(result({...failed,supportRequested:true})));
 const {unmount}=render(<ClassicReturn apiBase="/api"/>);
 const request=await screen.findByRole('button',{name:'Request order review'});
 fireEvent.click(request);
 expect(await screen.findByText(/couldn’t save your request/i)).toBeVisible();
 fireEvent.click(request);fireEvent.click(request);
 expect(await screen.findByText(/review requested/i)).toBeVisible();
 expect(fetch).toHaveBeenCalledTimes(3);
 for(const [url,init] of fetch.mock.calls.slice(1)){
  expect(url).toBe('/api/orders/order_'+'a'.repeat(36)+'/support');
  expect(init.method).toBe('POST');expect(init.headers.Authorization).toBe('Bearer fixture');
 }
 unmount();render(<ClassicReturn apiBase="/api"/>);
 expect(await screen.findByText(/review requested/i)).toBeVisible();
 expect(screen.queryByRole('button',{name:'Request order review'})).toBeNull();
});

test('finished photo replaces the waiting screen with the private card',async()=>{
 window.history.replaceState(null,'',path.replace('classic','photo'));
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(result({paymentStatus:'paid',videoUrl:'/outputs/test.mp4',senderReview:{ready:true,revision:1,jobId:'j',card:{id:'pink-poppy',title:'Hi',message:'Hello'}}})));
 render(<ClassicReturn apiBase="https://api.example.test"/>);
 expect(await screen.findByRole('button',{name:'Open your card'})).toBeVisible();
 expect(screen.getByText(/Your card is ready/)).toBeVisible();
 expect(screen.queryByLabelText('Talking Photo progress')).toBeNull();
});

test.each([['creating_song','Composing your song'],['animating_singer','Animating your singer']])('Singing checkout shows the paid stage %s',async(step,label)=>{
 window.history.replaceState(null,'',path.replace('classic','singing'));
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(result({paymentStatus:'paid',status:'processing',step})));
 render(<ClassicReturn apiBase="/api"/>);
 expect(await screen.findByText(label)).toBeVisible();
});
test('Singing private return opens finished card for review before delivery',async()=>{
 window.history.replaceState(null,'',path.replace('classic','singing'));
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(result({paymentStatus:'paid',videoUrl:'/outputs/song.mp4',senderReview:{ready:true,revision:1,jobId:'j',card:{id:'pink-poppy',title:'Song',message:'Love'}}})));
 render(<ClassicReturn apiBase="https://api.example.test"/>);
 expect(await screen.findByRole('button',{name:'Open your card'})).toBeVisible();
 expect(fetch).toHaveBeenCalledTimes(1);
});

test('paid singing return downloads the reviewed MP4 without sending',async()=>{
 window.history.replaceState(null,'',path.replace('classic','singing'));
 const blob=new Blob(['mock'],{type:'video/mp4'});
 const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
 const create=URL.createObjectURL;URL.createObjectURL=vi.fn(()=>'blob:fixture');
 try{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(result({mode:'singing',paymentStatus:'paid',videoUrl:'/outputs/song.mp4',senderReview:{ready:true,revision:1,jobId:'j',card:{id:'pink-poppy',title:'Song',message:'Love'}}})).mockResolvedValueOnce({ok:true,blob:async()=>blob}));
  render(<ClassicReturn apiBase="https://api.example.test"/>);
  fireEvent.click(await screen.findByText('Save video to device'));
  await waitFor(()=>expect(click).toHaveBeenCalledTimes(1));
  expect(fetch.mock.calls[1][0]).toBe('https://api.example.test/outputs/song.mp4');
  expect(click.mock.instances[0].download).toBe('DMC-singing-card.mp4');
 }finally{click.mockRestore();URL.createObjectURL=create;}
});
