// A small playout cushion absorbs variable WebSocket arrival times. Never
// discard a spoken sentence just because the provider sends ahead of playback.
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
 clear(){for(const node of this.nodes){node.onended=null;try{node.stop();}catch{}node.disconnect();}this.nodes.clear();this.windows.clear();this.next=0;}
 append(encoded){
  const binary=atob(encoded);if(!binary.length||binary.length%2)throw Error('Invalid PCM');
  if(this.remaining()>8)throw Error('Playback backlog');
  const buffer=this.audio.createBuffer(1,binary.length/2,24000),samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++){let value=binary.charCodeAt(i*2)|(binary.charCodeAt(i*2+1)<<8);if(value>=32768)value-=65536;samples[i]=value/32768;}
  const node=this.audio.createBufferSource();node.buffer=buffer;node.connect(this.audio.destination);this.nodes.add(node);
  node.onended=()=>{this.nodes.delete(node);this.windows.delete(node);node.disconnect();};
  const now=this.audio.currentTime,start=this.next>now+.01?this.next:now+.16;
  node.start(start);this.next=start+buffer.duration;this.windows.set(node,{start,end:this.next,samples});
 }
}
