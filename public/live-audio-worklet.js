class DmcMicrophone extends AudioWorkletProcessor {
 constructor(){super();this.samples=[];}
 process(inputs){
  const input=inputs[0]?.[0];if(input){for(const sample of input)this.samples.push(Math.max(-1,Math.min(1,sample)));}
  if(this.samples.length>=2400){const values=this.samples.splice(0,2400),bytes=new ArrayBuffer(values.length*2),view=new DataView(bytes);values.forEach((v,i)=>view.setInt16(i*2,v<0?v*32768:v*32767,true));this.port.postMessage(bytes,[bytes]);}
  return true;
 }
}
registerProcessor("dmc-microphone",DmcMicrophone);
