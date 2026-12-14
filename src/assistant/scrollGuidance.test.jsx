import {test,expect} from 'vitest';
import {meaningfulScrollChange} from './scrollGuidance';
test('small scrolls and adding controls preserve the current sentence',()=>{
 expect(meaningfulScrollChange('classic,photo,singing','photo,singing')).toBe(false);
 expect(meaningfulScrollChange('story','story,music,background')).toBe(false);
 expect(meaningfulScrollChange('story,music','music,background')).toBe(false);
});
test('moving to a different group redirects while transient empty viewport does not',()=>{
 expect(meaningfulScrollChange('story,music','preview,send')).toBe(true);
 expect(meaningfulScrollChange('story','')).toBe(false);
 expect(meaningfulScrollChange('','story')).toBe(false);
 expect(meaningfulScrollChange('story,music','story,music')).toBe(false);
});
