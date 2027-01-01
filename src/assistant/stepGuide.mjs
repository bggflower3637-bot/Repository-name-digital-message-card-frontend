import clips from './step-guide-clips.json';
function stepGuide(s={},v={}){
 if(s.error)return null;
 let id,controls;
 const photo=()=>{if(!s.photo)return ['select_photo',['photo','portrait','singing_portrait']];if(!s.consent)return ['photo_permission',['photo_permission']];return ['choose_song',['choose_song']];};
 if(s.stage==='story'){if(s.product==='photo'&&(!s.photo||!s.consent))[id,controls]=photo();else [id,controls]=[s.messageReady?'review_message':'write_message',['story','message']];}
 else if(s.stage==='singing_photo')[id,controls]=photo();
 else if(s.stage==='singing_source')[id,controls]=['choose_source',['my_photo','kpop','my_pet']];
 else if(s.stage==='singing_singer')[id,controls]=s.singerSelected?['choose_song',['choose_song']]:['choose_singer',['male','female']];
 else if(s.stage==='singing_lyrics')[id,controls]=!s.musicSelected?['choose_music',['song_styles']]:['write_message',['lyrics']];
 else if(['message_review','production_review'].includes(s.stage))[id,controls]=['review_message',['message','production_approval']];
 if(!id||!controls.some(c=>(v.visible||[]).includes(c)&&!(v.disabled||[]).includes(c)))return null;
 return id;
}

export function guideLanguage(text){if(/(?:Spanish|French|Japanese|Chinese|German|Italian|Portuguese|espa.ol|스페인어|일본어|중국어|불어|프랑스어)/i.test(text))return null;if(/(?:영어로|speak English|in English)/i.test(text))return 'en';if(/(?:한국어|Korean)/i.test(text))return 'ko';if(/[가-힣]/.test(text))return 'ko';if(/[^\x00-\x7f]/.test(text))return null;return /\b(my|your|please|would|want|birthday|thank|can|help|photo|singing)\b/i.test(text)?'en':null;}
export class StepGuideAudio{
 constructor(audio,base){this.audio=audio;this.base=base;this.buffers=new Map();this.pending=new Set();this.attempted=new Set();this.closed=false;this.controller=new AbortController();}
 prefetch(language){if(!['en','ko'].includes(language)||this.closed||typeof this.audio.decodeAudioData!=='function')return;for(const id of Object.keys(clips)){const key=language+'/'+id;if(this.buffers.has(key)||this.pending.has(key)||this.attempted.has(key))continue;this.pending.add(key);this.attempted.add(key);fetch(this.base+'/outputs/voice-steps-v1/'+key+'.mp3',{signal:this.controller.signal}).then(r=>{if(!r.ok)throw Error('Unavailable');return r.arrayBuffer();}).then(b=>this.audio.decodeAudioData(b)).then(buffer=>{if(!this.closed)this.buffers.set(key,buffer);}).catch(()=>{}).finally(()=>this.pending.delete(key));}}
 get(screen,viewport,language){const id=stepGuide(screen,viewport),buffer=this.buffers.get(language+'/'+id);return id&&buffer?{id,language,buffer,text:clips[id][language]}:null;}
 close(){this.closed=true;this.controller.abort();this.buffers.clear();}
}
export {stepGuide,clips};
