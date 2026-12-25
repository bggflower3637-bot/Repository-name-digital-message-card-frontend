import {beforeEach,test,expect} from 'vitest';
import {resetStudioInputs} from './studioStartup';
beforeEach(()=>sessionStorage.clear());
test('document startup clears every input independent of navigation type, preserving saved video references',()=>{
 sessionStorage.setItem('dmc:simple-draft',JSON.stringify({singingSelected:true,singing:{source:'character',gender:'Male',lyrics:'Old lyrics',songId:'love-ballad',job:{jobId:'old',accessToken:'secret'}},sender:'Old sender',hasPhoto:true}));
 resetStudioInputs();const saved=JSON.parse(sessionStorage.getItem('dmc:simple-draft'));expect(saved.resetOnReload).toBe(true);expect(saved.singing).toBeUndefined();expect(saved.sender).toBeUndefined();expect(saved.hasPhoto).toBeUndefined();expect(saved.singingCards).toHaveLength(1);expect(saved.singingCards[0].job.jobId).toBe('old');resetStudioInputs();expect(JSON.parse(sessionStorage.getItem('dmc:simple-draft')).singingCards).toHaveLength(1);
});
test('unknown submissions retain a recovery ID separately, never repopulating the new form',()=>{
 sessionStorage.setItem('dmc:simple-draft',JSON.stringify({singing:{gender:'Male',lyrics:'Pending',attemptId:'pending-id'}}));resetStudioInputs();expect(JSON.parse(sessionStorage.getItem('dmc:simple-draft')).singing).toBeUndefined();expect(JSON.parse(sessionStorage.getItem('dmc:singing-pending-request')).attemptId).toBe('pending-id');
});
test.each(['quick','photo','singing'])('preserve %s editor through cancel then studio startup',mode=>{
 const saved={mode:mode==='singing'?'':mode,singingSelected:mode==='singing',singing:{lyrics:'Tiny star'},draft:{message:'Hello',musicId:'a',backgroundId:'b'},hasPhoto:mode!=='quick'};
 sessionStorage.setItem('dmc:simple-draft',JSON.stringify(saved));
 sessionStorage.setItem('dmc:checkout-return',String(Date.now()));
 try{
  for(const url of ['/cancel?flow='+mode,'/card-studio#create-card']){
   history.replaceState(null,'',url);resetStudioInputs();
   expect(JSON.parse(sessionStorage.getItem('dmc:simple-draft'))).toEqual(saved);
  }
  history.replaceState(null,'','/success');resetStudioInputs();
  expect(sessionStorage.getItem('dmc:checkout-return')).toBeNull();
  expect(JSON.parse(sessionStorage.getItem('dmc:simple-draft')).draft).toBeUndefined();
 }finally{history.replaceState(null,'','/')}
});
