// A small playout cushion absorbs variable WebSocket arrival times. Never
// discard speech for network jitter; explicit screen changes may retire it.
export class VoicePlayback {
 constructor(audio){this.audio=audio;this.next=0;this.nodes=new Set();this.windows=new Map();}
 isPlaying(){const time=this.audio.currentTime;return this.audio.state!=="suspended"&&this.audio.state!=="closed"&&[...this.windows.values()].some(w=>time>=w.start&&time<w.end);}
 isAudible(){
  if(!this.isPlaying())return false;
  const time=this.audio.currentTime;
  for(const w of this.windows.values()){
   if(time<w.start||time>=w.end)continue;
   const offset=Math.floor((time-w.start)*24000),end=Math.min(w.samples.length,offset+480);
   let energy=0;for(let i=offset;i<end;i++)energy+=w.samples[i]*w.samples[i];
   if(end>offset&&Math.sqrt(energy/(end-offset))>.008)return true;
  }
  return false;
 }
 remaining(){return Math.max(0,this.next-this.audio.currentTime);}
 fadeOutAndClear(fadeSeconds=.06){
  if(!this.output){this.clear();return;}
  const output=this.output,now=this.audio.currentTime,fade=Math.min(.25,Math.max(.02,fadeSeconds));
  output.gain.cancelScheduledValues(now);output.gain.setValueAtTime(output.gain.value,now);output.gain.linearRampToValueAtTime(0,now+fade);
  for(const node of this.nodes){if(this.windows.has(node)){try{node.stop(now+fade);}catch{}this.windows.delete(node);}}
  this.next=0;this.output=null;if(!output.sources){output.disconnect();this.groups.delete(output);}
 }
 clear(){for(const node of this.nodes){node.onended=null;try{node.stop();}catch{}node.disconnect();}this.nodes.clear();this.windows.clear();this.next=0;for(const group of this.groups||[])group.disconnect();this.groups?.clear();this.output=null;}
 append(encoded){
  const binary=atob(encoded);if(!binary.length||binary.length%2)throw Error('Invalid PCM');
  if(this.remaining()>8)throw Error('Playback backlog');
  const buffer=this.audio.createBuffer(1,binary.length/2,24000),samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++){let value=binary.charCodeAt(i*2)|(binary.charCodeAt(i*2+1)<<8);if(value>=32768)value-=65536;samples[i]=value/32768;}
  return this.appendBuffer(buffer,samples);
 }
 appendBuffer(buffer,samples=buffer.getChannelData(0)){
  const node=this.audio.createBufferSource();node.buffer=buffer;
  if(!this.output&&this.audio.createGain){this.output=this.audio.createGain();this.output.connect(this.audio.destination);this.output.sources=0;this.groups??=new Set();this.groups.add(this.output);}
  const output=this.output;if(output)output.sources++;
  node.connect(output||this.audio.destination);this.nodes.add(node);
  node.onended=()=>{this.nodes.delete(node);this.windows.delete(node);node.disconnect();if(output&&--output.sources===0&&output!==this.output){output.disconnect();this.groups.delete(output);}};
  const now=this.audio.currentTime,start=this.next>now+.01?this.next:now+.16;
  node.start(start);this.next=start+buffer.duration;this.windows.set(node,{start,end:this.next,samples});
 }
}
