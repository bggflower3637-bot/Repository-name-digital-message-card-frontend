import {test,expect,vi} from 'vitest';
import {VoicePlayback} from '../voicePlayback';
test('screen transition fades the current queue, retires all old scheduled audio and starts a separate new gain',()=>{
 const gains=[],nodes=[];const audio={currentTime:1,state:'running',destination:{},createGain:()=>{const group={sources:0,gain:{value:1,cancelScheduledValues:vi.fn(),setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn()},connect:vi.fn(),disconnect:vi.fn()};gains.push(group);return group;},createBuffer:(_c,n)=>({duration:n/24000,getChannelData:()=>new Float32Array(n)}),createBufferSource:()=>{const node={connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn()};nodes.push(node);return node;}};
 const player=new VoicePlayback(audio),pcm=btoa('\0\x20'.repeat(2400));player.append(pcm);player.append(pcm);audio.currentTime=1.18;expect(player.isAudible()).toBe(true);
 player.fadeOutAndClear();expect(gains[0].gain.linearRampToValueAtTime).toHaveBeenCalledWith(0,1.24);expect(nodes[0].stop).toHaveBeenCalledWith(1.24);expect(nodes[1].stop).toHaveBeenCalledWith(1.24);expect(player.isAudible()).toBe(false);expect(player.remaining()).toBe(0);
 player.append(pcm);expect(gains).toHaveLength(2);expect(nodes[2].connect).toHaveBeenCalledWith(gains[1]);player.clear();expect(player.nodes.size).toBe(0);expect(gains.every(g=>g.disconnect.mock.calls.length>0)).toBe(true);
});
