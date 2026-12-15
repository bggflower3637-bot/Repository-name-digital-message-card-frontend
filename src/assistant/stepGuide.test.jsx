import {test,expect,vi} from 'vitest';
import {stepGuide,guideLanguage,StepGuideAudio} from './stepGuide.mjs';
import {clips} from './stepGuide.mjs';
test('fixed guides describe enabled visible controls only and never approve production',()=>{
 expect(Object.values(clips).every(c=>c.en&&c.ko&&c.en.length<140&&c.ko.length<140)).toBe(true);expect(stepGuide({stage:'story',product:'photo'},{visible:['photo']})).toBe('select_photo');expect(stepGuide({stage:'story',product:'photo',photo:true},{visible:['photo_permission']})).toBe('photo_permission');expect(stepGuide({stage:'story',product:'photo'},{below:['photo']})).toBeNull();expect(stepGuide({stage:'singing_singer',singerSelected:true},{visible:['choose_song'],disabled:['choose_song']})).toBeNull();expect(stepGuide({stage:'generating'},{visible:['production_approval']})).toBeNull();expect(stepGuide({stage:'story',error:'upload'},{visible:['photo']})).toBeNull();
});
test('unsupported languages fall back rather than playing English over the customer',()=>{expect(guideLanguage('한국말로 해주세요')).toBe('ko');expect(guideLanguage('Please help with my photo')).toBe('en');for(const text of ['Hola, quiero una tarjeta','Bonjour','日本語で','Sí, gracias'])expect(guideLanguage(text)).toBeNull();});
test('prepared buffers are reused without synthesis and failed preload is safe',async()=>{
 const original=global.fetch;const buffer={duration:2};global.fetch=vi.fn().mockResolvedValue({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)});try{const cache=new StepGuideAudio({decodeAudioData:async()=>buffer},'/api');cache.prefetch('ko');await vi.waitFor(()=>expect(cache.get({stage:'story',product:'photo'},{visible:['photo']},'ko')?.buffer).toBe(buffer));const calls=fetch.mock.calls.length;cache.prefetch('ko');expect(fetch).toHaveBeenCalledTimes(calls);cache.close();expect(cache.get({stage:'story',product:'photo'},{visible:['photo']},'ko')).toBeNull();}finally{global.fetch=original;}
});
