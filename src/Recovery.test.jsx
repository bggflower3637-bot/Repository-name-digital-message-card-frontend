import React from 'react';
import {test,vi,expect,afterEach} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,act} from '@testing-library/react';
import {ClassicReturn} from './ClassicPurchase';
import {AccountCards} from './AccountCards';
import {Decision} from './Owner';
import {rememberCustomer} from './customerShelf';
import {messages} from './recoveryMessages';
const id='order_'+'a'.repeat(36);
const json=data=>({ok:true,json:async()=>data});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();sessionStorage.clear();window.history.replaceState(null,'','/')});
function setup(){window.history.replaceState(null,'','/success?flow=classic&order_id='+id+'#session_id=mock');return render(<ClassicReturn apiBase="/api"/>)}
test('review keeps polling and cancels on exit',async()=>{
 vi.useFakeTimers();
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(json({paymentStatus:'paid',needsHelp:true,recoveryState:'review'}))
 .mockResolvedValueOnce(json({paymentStatus:'paid',recoveryState:'recovering'}))
 .mockResolvedValueOnce(json({paymentStatus:'paid',recoveryState:'refund_pending'}))
 .mockResolvedValue(json({paymentStatus:'refunded',recoveryState:'refunded'})));
 const v=setup();
 await act(async()=>{await vi.advanceTimersByTimeAsync(0)});
 for(const state of ['review','recovering','refund_pending','refunded']){
  expect(screen.getByText(messages[state])).toBeVisible();
  await act(async()=>{await vi.advanceTimersByTimeAsync(4000)});
 }
 expect(fetch).toHaveBeenCalledTimes(4);
 v.unmount();expect(fetch.mock.calls.at(-1)[1].signal.aborted).toBe(true);
});
test('409 on support refreshes current order without repeating request',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(json({paymentStatus:'paid',needsHelp:true,recoveryState:'review'}))
 .mockResolvedValueOnce({ok:false,status:409}).mockResolvedValue(json({paymentStatus:'paid',recoveryState:'recovering'})));
 setup();fireEvent.click(await screen.findByText('Request order review'));
 expect(await screen.findByText(messages.recovering)).toBeVisible();
 expect(fetch.mock.calls.filter(c=>c[1].method==='POST')).toHaveLength(1);
});
test('last known state survives a connection failure',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(json({paymentStatus:'paid',recoveryState:'refund_pending'})).mockRejectedValue(Error()));
 setup();fireEvent.click(await screen.findByText('Check again'));await screen.findByRole('alert');
 expect(screen.getByText(messages.refund_pending)).toBeVisible();
});
test('refunded buyer history survives reload',async()=>{
 rememberCustomer({token:'fixture',until:Date.now()+60000,email:'qa@example.test'});
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(json({drafts:[],orders:[{id,status:'Refunded',product:'quick',amount:499,updated:Date.now(),recoveryState:'refunded'}]})));
 for(let i=0;i<2;i++){
  const v=render(<AccountCards base="/api" pending={{current:Promise.resolve()}} cards={[]}/>);
  expect(await screen.findByText(messages.refunded)).toBeVisible();
  expect(screen.getByText('View order').href).toContain('library=1');v.unmount();
 }
});
test('owner approval binds displayed proposal and requires confirmation and reason',async()=>{
 const decide=vi.fn();
 render(<Decision row={{reference:id,production:'error',review:{version:3,state:'review',proposal:{id:'p',currency:'usd',amount:999}}}} decide={decide}/>);
 fireEvent.click(screen.getByText(/제작 복구/));expect(screen.getByText('환불 승인')).toBeDisabled();
 fireEvent.change(screen.getByLabelText('결정 근거'),{target:{value:'approved'}});
 fireEvent.click(screen.getByText('환불 승인'));expect(decide).not.toHaveBeenCalled();
 fireEvent.click(screen.getByText('전액 환불 최종 승인'));
 expect(decide).toHaveBeenCalledWith(id,{version:3,proposalId:'p',action:'approve',note:'approved'});
});
