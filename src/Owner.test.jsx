import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {unzipSync,strFromU8} from 'fflate';
import Owner from './Owner';
import {filterOrders,workbook} from './ownerOrders';
const a={createdAt:'2026-01-08T12:00:00',reference:'A1',channel:'DMC',product:'Classic',payment:'paid',production:'completed',delivery:'link_ready',email:'one@example.test',buyer:{phone:'+12025550101',consent:'buyer_opt_in',savedAt:'2026-01-08'},recipient:{phone:'+12025550102',consent:'buyer_attests_recipient_permission',savedAt:'2026-01-08'},amount:499,currency:'usd'};
const b={...a,reference:'B2',buyer:null,recipient:null,createdAt:'2026-01-09T12:00:00',email:'two@example.test'};
const json=data=>({ok:true,json:async()=>data});
it('highlights open review requests and distinguishes recovered orders',async()=>{
 const flagged={...b,production:'interrupted',supportRequestedAt:b.createdAt};
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(json({challenge:'test'})).mockResolvedValueOnce(json({token:'fixture-token',expiresIn:900000})).mockResolvedValueOnce(json({orders:[{...a,supportRequestedAt:a.createdAt},flagged]})));
 render(<Owner apiBase="/api"/>);
 fireEvent.change(screen.getByLabelText('이메일'),{target:{value:'owner@example.test'}});
 fireEvent.click(screen.getByText('인증번호 받기'));
 fireEvent.change(await screen.findByLabelText('인증번호'),{target:{value:'12345678'}});
 fireEvent.click(screen.getByText('로그인'));
 expect(await screen.findByText(/고객 검토 요청 1건/)).toBeVisible();
 expect(screen.getAllByRole('article')[0]).toHaveTextContent(b.email);
 expect(screen.getAllByRole('article')[0]).toHaveTextContent('제작 중단 확인 필요');
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('owner signs in, filters both numbers and history, then removes data on logout',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(json({challenge:'test'})).mockResolvedValueOnce(json({token:'fixture-token',expiresIn:900000})).mockResolvedValueOnce(json({orders:[a,b]})).mockResolvedValueOnce({ok:true,status:204}));
 render(<Owner apiBase="/api"/>);
 expect(fetch).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('이메일'),{target:{value:'owner@example.test'}});
 fireEvent.click(screen.getByText('인증번호 받기'));
 fireEvent.change(await screen.findByLabelText('인증번호'),{target:{value:'12345678'}});
 fireEvent.click(screen.getByText('로그인'));
 await screen.findByText(a.email);expect(screen.getByText(b.email)).toBeVisible();
 expect(fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer fixture-token');
 expect(JSON.stringify(sessionStorage)+JSON.stringify(localStorage)).not.toContain('fixture-token');
 for(const value of ['202-555-0101','(202) 555-0102','one@','A1']){
  fireEvent.change(screen.getByLabelText('주문 검색'),{target:{value}});expect(screen.queryByText(b.email)).toBeNull();expect(screen.getByText(a.email)).toBeVisible();
 }
 fireEvent.click(screen.getByText('이 고객의 구매 이력'));expect(screen.queryByText(b.email)).toBeNull();
 fireEvent.click(screen.getByText('전체 보기'));expect(screen.getByText(b.email)).toBeVisible();
 fireEvent.click(screen.getByText('로그아웃'));expect(screen.queryByText(a.email)).toBeNull();
 expect(fetch.mock.calls.at(-1)[0]).toBe('/api/owner/logout');
});
it('rejects unauthorized reads and clears the view',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(json({challenge:'test'})).mockResolvedValueOnce(json({token:'invalid',expiresIn:900000})).mockResolvedValue({ok:false,status:401}));
 render(<Owner apiBase="/api"/>);
 fireEvent.change(screen.getByLabelText('이메일'),{target:{value:'owner@example.test'}});
 fireEvent.click(screen.getByText('인증번호 받기'));
 fireEvent.change(await screen.findByLabelText('인증번호'),{target:{value:'12345678'}});
 fireEvent.click(screen.getByText('로그인'));
 expect(await screen.findByRole('alert')).toBeVisible();expect(screen.queryByText('엑셀 다운로드')).toBeNull();
});
it('inclusive dates, exact customer matching and safe Excel text cells',()=>{
 expect(filterOrders([a,b],{from:'2026-01-08',to:'2026-01-08'})).toEqual([a]);
 expect(filterOrders([a,b],{buyer:'ONE@EXAMPLE.TEST'})).toEqual([a]);
 const xml=strFromU8(unzipSync(workbook([{...a,reference:'=1+1<&'}]))['xl/worksheets/sheet1.xml']);
 expect(xml).toContain('=1+1&lt;&amp;');expect(xml).not.toContain('<f>');expect(xml).toContain('+12025550102');
 expect(new DOMParser().parseFromString(xml,'application/xml').querySelector('parsererror')).toBeNull();
});
