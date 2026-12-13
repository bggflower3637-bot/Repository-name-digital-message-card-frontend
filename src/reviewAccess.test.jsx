import {test,expect,beforeEach} from 'vitest';
import {readReviewAccess} from './reviewAccess';
beforeEach(()=>{sessionStorage.clear();localStorage.clear();window.history.replaceState(null,'','/card-studio');});
test('private link survives a new tab session in the same browser and hides the token',()=>{
 const token='a'.repeat(64);window.history.replaceState(null,'','/card-studio#review='+token);expect(readReviewAccess()).toBe(token);expect(window.location.hash).not.toContain(token);sessionStorage.clear();expect(readReviewAccess()).toBe(token);
});
test('expired or malformed browser records never enable private generation',()=>{
 localStorage.setItem('dmc:review-access',JSON.stringify({token:'a'.repeat(64),expiresAt:Date.now()-1}));expect(readReviewAccess()).toBe('');expect(localStorage.getItem('dmc:review-access')).toBeNull();localStorage.setItem('dmc:review-access','invalid');expect(readReviewAccess()).toBe('');
});
test('public visit remains public and legacy authorized tabs can migrate',()=>{
 expect(readReviewAccess()).toBe('');sessionStorage.setItem('dmc:review-token','b'.repeat(64));expect(readReviewAccess()).toBe('b'.repeat(64));sessionStorage.clear();expect(readReviewAccess()).toBe('b'.repeat(64));
});
