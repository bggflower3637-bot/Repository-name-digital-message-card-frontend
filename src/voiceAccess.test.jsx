import {test,expect,afterEach,vi} from 'vitest';
import {voiceReviewCode,rememberVoiceAccess,voiceDeviceLink} from './voiceAccess';
const code='a'.repeat(64);
afterEach(()=>{localStorage.clear();sessionStorage.clear();history.replaceState({},'','/');vi.useRealTimers();vi.restoreAllMocks();});
test('an approved link is retained when a new tab has empty session storage',()=>{
 history.replaceState({},'','/#voice_review='+code);expect(voiceReviewCode()).toBe(code);
 sessionStorage.clear();history.replaceState({},'','/');expect(voiceReviewCode()).toBe(code);
 expect(voiceReviewCode()).toBe(code);
});
test('migrates access from an existing approved tab',()=>{sessionStorage.setItem('dmc:voice-review',code);expect(voiceReviewCode()).toBe(code);sessionStorage.clear();expect(voiceReviewCode()).toBe(code);});
test('server expiry is enforced and expired session values cannot restore access',()=>{
 vi.useFakeTimers();rememberVoiceAccess(code,new Date(Date.now()+1000).toISOString());sessionStorage.setItem('dmc:voice-review',code);vi.advanceTimersByTime(1001);expect(voiceReviewCode()).toBe('');expect(sessionStorage.getItem('dmc:voice-review')).toBeNull();
});
test('newer explicit links replace older browser access',()=>{rememberVoiceAccess(code);const next='b'.repeat(64);history.replaceState({},'','/#voice_review='+next);expect(voiceReviewCode()).toBe(next);});
test('corrupt or malformed stored values never become a credential',()=>{localStorage.setItem('dmc:voice-access','bad json');sessionStorage.setItem('dmc:voice-review','bad');expect(voiceReviewCode()).toBe('');});
test('device links reuse approved access and never extend its expiry',()=>{
 expect(voiceDeviceLink()).toBe('');vi.useFakeTimers();rememberVoiceAccess(code,new Date(Date.now()+1000).toISOString());
 const before=localStorage.getItem('dmc:voice-access');expect(voiceDeviceLink()).toBe('https://dmcgreetings.com/card-studio#voice_review='+code);expect(localStorage.getItem('dmc:voice-access')).toBe(before);
 vi.advanceTimersByTime(1001);expect(voiceDeviceLink()).toBe('');
});
