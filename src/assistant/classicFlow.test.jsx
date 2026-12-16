import {test,expect,vi} from 'vitest';
import {classicFlow,createClassicMover} from './classicFlow.mjs';
test('Classic progression has one explicit next destination and no production action',()=>{
 expect(classicFlow({}).stage).toBe('story');expect(classicFlow({draft:true}).targets.review).toBe('#card-request-details');expect(classicFlow({draft:true,detailsReady:true}).targets.review).toBe('#production-review-action');expect(classicFlow({draft:true,complete:true}).targets.review).toBe('#message-preview');expect(classicFlow({submitted:true}).targets).toEqual({});expect(classicFlow({draft:true,editing:true}).targets.review).toBeUndefined();
});
test('arrival is required and superseded navigation cannot report success',async()=>{
 let flow=classicFlow({draft:true});const releases=[];const node={isConnected:true,closest:()=>null,getBoundingClientRect:()=>({width:300,height:60,top:20,bottom:80})};const move=vi.fn();const go=createClassicMover({getFlow:()=>flow,find:()=>node,move,wait:()=>new Promise(r=>releases.push(r))});
 const old=go('review'),latest=go('music');releases.shift()();expect(await old).toBe(false);releases.shift()();expect(await latest).toBe(true);
 const changing=go('review');flow=classicFlow({draft:true,detailsReady:true});releases.shift()();expect(await changing).toBe(false);expect(await go('photo')).toBe(false);
});
test('missing or offscreen destinations never count as arrival',async()=>{
 const node={isConnected:true,closest:()=>null,getBoundingClientRect:()=>({width:300,height:60,top:99999,bottom:100059})};const go=createClassicMover({getFlow:()=>classicFlow({draft:true}),find:()=>node,move:()=>{},wait:async()=>{}});expect(await go('review')).toBe(false);
});
