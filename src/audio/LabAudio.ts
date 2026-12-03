import workletURL from './engine-worklet.js?worker&url';
import { profiles, type EngineProfile } from '../profiles';
import type { SimulationState } from '../core/types';
/** Síntese de combustão local por pulsos, guiada pelo estado físico compartilhado. */
export class LabAudio {
  ctx: AudioContext | null=null;
  private node: AudioWorkletNode | null=null;
  private analyser: AnalyserNode | null=null;
  private data=new Float32Array(256);
  private ready:Promise<void>|null=null;
  private profile=profiles[0];
  volume=.35;
  async enable(){
    if(!this.ready)this.ready=this.init().catch(error=>{this.ready=null;throw error;});
    await this.ready;await this.ctx!.resume();
  }
  private async init(){
    const ctx=this.ctx??new AudioContext();this.ctx=ctx;
    await ctx.audioWorklet.addModule(workletURL);
    this.node=new AudioWorkletNode(ctx,'enginelab-pulses',{outputChannelCount:[2]});
    this.analyser=ctx.createAnalyser();this.analyser.fftSize=256;
    this.node.connect(this.analyser);this.analyser.connect(ctx.destination);
    this.node.port.postMessage({profile:this.profile});
  }
  selectProfile(profile:EngineProfile){this.profile=profile;this.node?.port.postMessage({profile});}
  update(state:SimulationState,_gearRatio:number){this.node?.port.postMessage({state:{...state,volume:this.volume},time:this.ctx?.currentTime});}
  waveform(){this.analyser?.getFloatTimeDomainData(this.data);return this.data;}
  async suspend(){await this.ctx?.suspend();}
}
