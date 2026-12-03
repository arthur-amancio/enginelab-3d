import { PulseDSP } from './PulseDSP.js';
class EnginePulseProcessor extends AudioWorkletProcessor {
  constructor(){super();this.dsp=new PulseDSP(sampleRate);this.frames=0;this.observe=false;this.port.onmessage=({data})=>{if(data.observe)this.observe=true;if(data.profile)this.dsp.setProfile(data.profile);if(data.state){this.dsp.time=currentTime;this.dsp.setState(data.state,data.time??currentTime);}};}
  process(inputs,outputs){
    const out=outputs[0];let peak=0;
    for(let i=0;i<out[0].length;i++){const s=this.dsp.tick();out[0][i]=s[0];if(out[1])out[1][i]=s[1];peak=Math.max(peak,Math.abs(s[0]),Math.abs(s[1]));}
    this.frames+=out[0].length;
    if(this.frames>=2048){this.frames=0;if(this.observe)this.port.postMessage({profileId:this.dsp.profile?.id,rpm:this.dsp.rpm,phase:this.dsp.phase%(4*Math.PI),pulseCount:this.dsp.pulseCount,lastCylinder:this.dsp.lastCylinder,peak,firingFrequency:this.dsp.rpm*(this.dsp.profile?.cylinders??4)/120});}
    return true;
  }
}
registerProcessor('enginelab-pulses',EnginePulseProcessor);
