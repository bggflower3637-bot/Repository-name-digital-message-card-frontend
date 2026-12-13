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
