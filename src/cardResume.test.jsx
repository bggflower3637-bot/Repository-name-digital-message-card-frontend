import {test,expect} from 'vitest';
import {resumeState,welcome} from './cardResume';
import {cardRecord} from './cardShelf';
test('Classic distinguishes defaults, customer choices and actual preview playback',()=>{
 const base={words:'Happy birthday',draft:{message:'Happy birthday',tone:'warm',backgroundId:'default'}};
 const at=x=>resumeState('quick',{...base,...x}).step;
 expect(at({})).toBe('music');
 expect(at({media:{musicEnabled:false}})).toBe('background');
 expect(at({media:{musicEnabled:true,backgroundId:'b'}})).toBe('preview');
 expect(at({previewed:true})).toBe('review');
 expect(at({previewed:true,editing:true})).toBe('message');
 expect(cardRecord('id','quick',{...base,previewed:true},null).content.previewed).toBe(true);
});
test('Talking Photo does not assume voice or permission and handles pets',()=>{
 const at=x=>resumeState('photo',{words:'Hi',draft:{message:'Hi'},...x}).step;
 expect(at({})).toBe('portrait');
 expect(at({photo:true})).toBe('voice');
 expect(at({photo:true,subject:'pet'})).toBe('permission');
 expect(at({photo:true,draft:{message:'Hi',photoVoice:'ash'},consent:true})).toBe('review');
});
test('Singing keeps the lyrics while asking for fresh permissions',()=>{
 const singing={source:'character',step:'song',songId:'a',singerId:'b',lyrics:'별빛'};
 const c=resumeState('singing',{singing,words:'별빛'});
 expect(c.step).toBe('rights');
 expect(welcome(c,'별빛','ko-KR')).toContain('가사');
 expect(resumeState('singing',{singing:{...singing,source:'photo'},photo:true}).step).toBe('permission');
 expect(resumeState('singing',{singing:{...singing,lyrics:''}}).step).toBe('lyrics');
});
