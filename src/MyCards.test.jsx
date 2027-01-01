import {test,expect} from 'vitest';
import {cardRecord} from './cardShelf';
test('classic keeps the selected media and words, without unrelated cards, chat or contact info',()=>{
 const state={creationStyle:'manual',consultations:{quick:{story:'First',history:['private']},photo:{story:'Other'}},classicMedia:{musicId:'piano',backgroundId:'ocean'},phone:'private',email:'private',order:'private'};
 const first=cardRecord('one','quick',state,null);
 expect(first.content.classicMedia).toEqual(state.classicMedia);
 expect(first.content.consultations.quick.story).toBe('First');
 expect(JSON.stringify(first)).not.toMatch(/Other|private/);
 expect(cardRecord('two','quick',state,null).id).not.toBe(first.id);
});
test('photo and singing snapshots omit approval, submission and payment state',()=>{
 const state={photoSubject:'pet',draft:{message:'Hi',photoVoice:'ash'},consent:true,productionApproved:true,singing:{source:'character',lyrics:'Test',lyricsConsent:true,attemptId:'private',job:{accessToken:'private'},singerId:'aria',songId:'test'}};
 const photo=cardRecord('a','photo',state,{});
 expect(photo.content).toMatchObject({hasPhoto:true,photoSubject:'pet',draft:{message:'Hi',photoVoice:'ash'}});
 const song=cardRecord('b','singing',state,null);
 expect(song.content.singing).toMatchObject({lyrics:'Test',songId:'test',singerId:'aria'});
 expect(JSON.stringify([song,photo])).not.toMatch(/consent|private|productionApproved/i);
});
test('empty new cards stay out of the shelf',()=>{
 expect(cardRecord('empty','quick',{},null)).toBeNull();
 expect(cardRecord('empty','singing',{singing:{step:'choose'}},null)).toBeNull();
});
test('My Cards keeps a singing pet selected without reusing consent',()=>{
 const saved=cardRecord('pet','singing',{singing:{source:'photo',photoSubject:'pet',step:'song',lyrics:'Test',photoConsent:true}},{}).content;
 expect(saved.singing.photoSubject).toBe('pet');
 expect(saved.singing.step).toBe('photo');
 expect(saved.singing.photoConsent).toBeUndefined();
});
