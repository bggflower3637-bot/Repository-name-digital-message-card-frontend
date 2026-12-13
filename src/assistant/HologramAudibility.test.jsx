import {test,expect} from 'vitest';
import {drawHologram} from './hologramScene.mjs';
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

test('inner light is absent at rest and rendered only for the speech glow',()=>{
 let gradients=0;
 const ctx=new Proxy({createRadialGradient(){gradients++;return {addColorStop(){}};}},{get(target,key){return key in target?target[key]:()=>{};}});
 drawHologram(ctx,{angle:.35,time:0,glow:0});expect(gradients).toBe(1);
 gradients=0;drawHologram(ctx,{angle:1,time:1,glow:1});expect(gradients).toBe(2);
});
