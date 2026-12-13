import {test,expect} from 'vitest';
import {VoicePlayback} from '../voicePlayback';
test('rotation follows audible PCM, stops within silence in the same queued buffer and ignores future audio',()=>{
 const audio={currentTime:0,state:'running',destination:{},createBuffer:(_c,n)=>({duration:n/24000,getChannelData:()=>new Float32Array(n)}),createBufferSource:()=>({connect(){},disconnect(){},start(){},stop(){}})};
 const player=new VoicePlayback(audio);
 player.append(btoa('\0\x20'.repeat(2400)+'\0'.repeat(4800)+'\0\x20'.repeat(2400)));
 expect(player.isAudible()).toBe(false);
 audio.currentTime=.18;expect(player.isAudible()).toBe(true);
 audio.currentTime=.28;expect(player.isPlaying()).toBe(true);expect(player.isAudible()).toBe(false);
 audio.currentTime=.38;expect(player.isAudible()).toBe(true);
 audio.state='suspended';expect(player.isAudible()).toBe(false);
 audio.state='running';player.clear();expect(player.isAudible()).toBe(false);
});
