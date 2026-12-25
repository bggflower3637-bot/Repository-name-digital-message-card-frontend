import {names} from './cardShelf';

// Derive the next action from the restored editor, never from an earlier approval.
export function resumeState(product,{draft,words,editing,media={},photo,subject,consent,singing={},previewed}){
 const message=!!words?.trim();
 const ready=!!draft?.message?.trim()&&!editing;
 if(product==='quick'){
  const music=media.musicEnabled!==undefined;
  const background=!!media.backgroundId;
  const step=!ready?'message':previewed?'review':!music?'music':!background?'background':'preview';
  return {product:'classic',step,message,music,background,previewed:!!previewed};
 }
 if(product==='photo'){
  const voice=subject==='pet'||!!draft?.photoVoice;
  const step=!photo?'portrait':!ready?'message':!voice?'voice':!consent?'permission':'review';
  return {product:'photo',step,message,photo:!!photo,voice,consent};
 }
 const singer=singing.source==='photo'?!!photo:!!singing.singerId;
 const song=!!singing.songId,lyrics=!!singing.lyrics?.trim();
 const step=!singer?(singing.source==='photo'?'portrait':'singer'):singing.source==='photo'&&!consent?'permission':
  singing.step!=='song'||!song?'song':!lyrics?'lyrics':!singing.lyricsConsent?'rights':'review';
 return {product:'singing',step,message,singer,song,lyrics,photo:!!photo,consent};
}

const prompts={
 message:['Shall we finish the message together?','문구를 함께 마무리할까요?'],
 music:['Would you like to adjust the wording or choose music next?','문구를 다듬을까요, 아니면 음악을 골라볼까요?'],
 background:['Your music settings are saved. Shall we choose a background?','음악 설정이 저장돼 있어요. 배경을 골라볼까요?'],
 preview:['Your music and background are set. Ready to preview?','음악과 배경이 준비됐어요. 미리보기를 해볼까요?'],
 portrait:['Would you like help choosing a photo?','사용할 사진을 고르는 것부터 도와드릴까요?'],
 voice:['Your photo and message are here. Shall we choose a voice?','사진과 문구가 준비됐어요. 목소리를 골라볼까요?'],
 permission:['Your photo is saved. Please check photo permission again before continuing.','사진은 저장돼 있어요. 계속하려면 사진 사용 동의를 다시 확인해 주세요.'],
 singer:['Shall we pick a singer for your card?','노래할 가수를 골라볼까요?'],
 song:['Shall we continue with your song choice?','이어서 곡을 선택해 볼까요?'],
 lyrics:['Would you like help with the lyrics?','가사 쓰는 걸 도와드릴까요?'],
 rights:['Want to polish your lyrics before confirming you can use them?','가사 사용 권한을 확인하기 전에 가사를 다듬어 볼까요?'],
 review:['Shall we review your card or change something?','카드를 다시 확인할까요, 아니면 수정할 부분이 있나요?']
};
export function welcome(resume,words,language){
 const ko=/^ko\b/i.test(language)||/[가-힣]/.test(words);
 const label=resume.product==='classic'?'Classic':names[resume.product];
 const clean=Array.from((words||'').trim().replace(/\s+/g,' '));
 const excerpt=clean.length?' “'+clean.slice(0,32).join('')+(clean.length>32?'…':'')+'”':'';
 return (ko?label+' 카드'+excerpt+' 작업을 이어갈게요. ':'Let’s continue your '+label+' card'+excerpt+'. ')+prompts[resume.step][ko?1:0];
}
