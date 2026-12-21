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
 for(const p of [plan,plan,{...plan,captionsEnabled:true,backgroundEnabled:true}])await checkoutUrl('/api',p,portrait);
 const [a,b,c]=fetch.mock.calls.map(call=>call[1].body);
 expect(a.get('flow')).toBe('photo');expect(a.get('photo').name).toBe('portrait.jpg');
 expect(a.get('requestId')).toBe(b.get('requestId'));expect(a.get('requestId')).not.toBe(c.get('requestId'));
 expect(JSON.parse(a.get('messageData'))).toMatchObject({mode:'photo',photoConsent:true,photoSubject:'person',backgroundEnabled:false,captionsEnabled:false});
 expect(JSON.parse(c.get('messageData'))).toMatchObject({backgroundEnabled:true,captionsEnabled:true});
});
