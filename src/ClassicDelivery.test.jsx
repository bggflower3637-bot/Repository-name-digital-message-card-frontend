import React from 'react';
import {test,vi,expect,afterEach} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import SenderCardReview from './SenderCardReview';

const cardUrl='https://cards.example.test/card#'+'b'.repeat(64);
const status={videoUrl:'/finished.mp4',senderReview:{revision:1,jobId:'v1',ready:true,card:{id:'pink-poppy',version:1,title:'For you',message:'Hello'}}};
const click=name=>fireEvent.click(screen.getByRole('button',{name}));
const input=(name,value)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
const body=i=>JSON.parse(fetch.mock.calls[i][1].body);
function start(){
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({cardUrl,saved:true})}));
 render(<SenderCardReview apiBase="https://api.example.test" order={{orderId:'demo',accessToken:'private'}} status={status} allowRemake={false} classicDelivery onRefresh={()=>{}}/>);
 expect(screen.queryByText('Share Link')).toBeNull();
 click('Open your card');
}
afterEach(()=>{cleanup();sessionStorage.clear();vi.unstubAllGlobals();});
for(const ua of ['iPhone','Android'])test(ua+' prepares the card link locally and never submits the phone by default',async()=>{
 vi.stubGlobal('navigator',{userAgent:ua});start();click('Send by Text');
 input('Recipient phone number','123');
 expect(screen.getByText(/I reviewed my card/)).toBeDisabled();
 input('Recipient phone number','(202) 555-0123');
 expect(fetch).not.toHaveBeenCalled();
 click(/I reviewed my card/);
 const href=(await screen.findByText('Open Messages')).getAttribute('href');
 expect(href.startsWith('sms:+12025550123'+(ua==='iPhone'?'&':'?')+'body=')).toBe(true);
 expect(decodeURIComponent(href)).toContain(cardUrl);
 expect(fetch).toHaveBeenCalledTimes(1);
 expect(fetch.mock.calls[0][0]).toMatch(/\/share$/);
 expect(body(0)).toEqual({jobId:'v1',revision:1,confirmed:true});
 expect(href).not.toContain('private');
});
test('sharing and copying use the recipient URL, with no automatic delivery',async()=>{
 const share=vi.fn(),writeText=vi.fn();
 vi.stubGlobal('navigator',{share,clipboard:{writeText}});start();click('Share Link');click(/I reviewed my card/);
 await screen.findByText('Share card');click('Share card');click('Copy link');
 await screen.findByText('Card link copied.');
 expect(share).toHaveBeenCalledWith({title:'A card for you',url:cardUrl});
 expect(writeText).toHaveBeenCalledWith(cardUrl);expect(fetch).toHaveBeenCalledTimes(1);
});
test('consent is scoped to the specific number and role',async()=>{
 start();click('Send by Text');input('Recipient phone number','2025550123');
 fireEvent.click(screen.getByLabelText(/recipient’s permission/));
 input('Recipient phone number','2025550124');
 expect(screen.getByLabelText(/recipient’s permission/)).not.toBeChecked();
 expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByLabelText(/recipient’s permission/));click('Save recipient number');
 await screen.findByText('Number saved for this order.');
 fireEvent.click(screen.getByText(/Add your phone/));input(/Your phone number/,'2025550101');
 expect(screen.getByLabelText(/I agree/)).not.toBeChecked();
 fireEvent.click(screen.getByLabelText(/I agree/));click('Save my number');
 await waitFor(()=>expect(screen.getAllByText('Number saved for this order.')).toHaveLength(2));
 expect(body(0)).toMatchObject({role:'recipient',recipientPermission:true,consent:true,phone:'+12025550124'});
 expect(body(1)).toMatchObject({role:'buyer',consent:true,phone:'+12025550101'});
 expect(fetch.mock.calls.every(([url])=>url.endsWith('/contact'))).toBe(true);
});
test('switching delivery methods revokes email confirmation',()=>{
 start();click('Send by Email');input('Delivery email','friend@example.test');fireEvent.click(screen.getByLabelText(/I have reviewed/));
 expect(screen.getByText('Confirm & send card')).toBeEnabled();click('Share Link');click('Send by Email');
 expect(screen.getByText('Confirm & send card')).toBeDisabled();expect(fetch).not.toHaveBeenCalled();
});
