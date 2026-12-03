import { profiles, type EngineProfile } from '../profiles';
import type { SimulationState } from '../core/types';
import { bankWeights, type BankPoint } from './bank-mix';
type Manifest={states:BankPoint[];startClip:string;shutdownClip:string};
type Voice={point:BankPoint;source:AudioBufferSourceNode;gain:GainNode};
/** Banco offline gerado com Engine Sim + Vangardo. Mixer derivado do padrão do
 * EngineSound.ts (VinZu17, MIT): loops simultâneos, matriz RPM/carga e crossfade.
 * Sem oscilador de substituição, gravações externas ou simulador no notebook. */
export class LabAudio {
  ctx:AudioContext|null=null;
  private output:GainNode|null=null;
  private analyser:AnalyserNode|null=null;
  private data=new Float32Array(256);
  private ready:Promise<void>|null=null;
  private profile=profiles[0];
  private voices:Voice[]=[];
  private clips=new Map<string,AudioBuffer>();
  private cache=new Map<string,Promise<{manifest:Manifest;buffers:Map<string,AudioBuffer>}>>();
  private oneShots:{source:AudioBufferSourceNode;gain:GainNode;key:string}[]=[];
  private token=0;private lastStarter=false;private lastRunning=false;private lastIgnition=false;private startTime=-100;
  volume=.35;
  async enable(){
    if(!this.ready)this.ready=this.init().catch(e=>{this.ready=null;throw e;});
    await this.ready;await this.ctx!.resume();
  }
  private async init(){
    const ctx=this.ctx??new AudioContext();this.ctx=ctx;
    if(!this.output){this.output=ctx.createGain();this.output.gain.value=0;this.analyser=ctx.createAnalyser();this.analyser.fftSize=256;this.output.connect(this.analyser);this.analyser.connect(ctx.destination);}
    await this.load(this.profile);
  }
  selectProfile(profile:EngineProfile){
    this.profile=profile;this.lastStarter=this.lastRunning=this.lastIgnition=false;this.startTime=-100;
    if(this.ctx){this.stopVoices();this.ready=this.load(profile).catch(e=>{this.ready=null;throw e;});void this.ready.catch(()=>{});}
  }
  private async load(profile:EngineProfile){
    const token=++this.token,ctx=this.ctx!;
    if(!this.cache.has(profile.id)){
      const pending=(async()=>{
        const root=`${import.meta.env.BASE_URL}audio/${profile.id}/`,res=await fetch(root+'EngineAudioBank.json');if(!res.ok)throw new Error('Banco de áudio indisponível');
        const manifest=await res.json() as Manifest,buffers=new Map<string,AudioBuffer>();
        await Promise.all([...new Set([...manifest.states.map(s=>s.clip),manifest.startClip,manifest.shutdownClip])].map(async name=>{const r=await fetch(root+name);if(!r.ok)throw new Error(name);buffers.set(name,await ctx.decodeAudioData(await r.arrayBuffer()));}));
        return {manifest,buffers};
      })().catch(e=>{this.cache.delete(profile.id);throw e;});this.cache.set(profile.id,pending);
    }
    const {manifest,buffers}=await this.cache.get(profile.id)!;if(token!==this.token)return;
    this.clips=new Map([['start',buffers.get(manifest.startClip)!],['shutdown',buffers.get(manifest.shutdownClip)!]]);
    const now=ctx.currentTime;
    this.voices=manifest.states.map(point=>{const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffers.get(point.clip)!;source.loop=true;gain.gain.value=0;source.connect(gain);gain.connect(this.output!);source.start(now,0);return {point,source,gain};});
  }
  private stopVoices(){
    const now=this.ctx!.currentTime;
    for(const v of [...this.voices,...this.oneShots]){v.gain.gain.cancelScheduledValues(now);v.gain.gain.setTargetAtTime(0,now,.012);v.source.stop(now+.12);setTimeout(()=>{v.source.disconnect();v.gain.disconnect();},200);}
    this.voices=[];this.oneShots=[];
  }
  private shot(key:string){
    const buffer=this.clips.get(key);if(!buffer||!this.ctx)return;
    const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=buffer;if(key==='start'){source.loop=true;source.loopStart=.12;source.loopEnd=Math.min(.5,buffer.duration);}
    gain.gain.value=0;source.connect(gain);gain.connect(this.output!);const now=this.ctx.currentTime;
    gain.gain.setTargetAtTime(.65,now,.015);source.start(now);if(key!=='start')gain.gain.setTargetAtTime(0,now+Math.max(.03,buffer.duration-.1),.025);source.onended=()=>{source.disconnect();gain.disconnect();this.oneShots=this.oneShots.filter(v=>v.source!==source);};this.oneShots.push({source,gain,key});
  }
  update(state:SimulationState,_gearRatio:number){
    const ctx=this.ctx;if(!ctx||!this.output)return;const now=ctx.currentTime;
    this.output.gain.setTargetAtTime(Math.min(1,Math.max(0,this.volume))*.7,now,.035);
    if(state.isStarterEngaged&&!this.lastStarter&&!state.isRunning){this.startTime=now;this.shot('start');}
    if(!state.ignitionOn&&this.lastIgnition&&this.lastRunning)this.shot('shutdown');
    // O clip de partida some quando o estado físico pega; não continua em segundo plano.
    for(const shot of this.oneShots)if((shot.key==='start'&&(!state.isStarterEngaged||state.isRunning))||state.rpm<1){shot.gain.gain.cancelScheduledValues(now);shot.gain.gain.setTargetAtTime(0,now,.025);shot.source.stop(now+.15);this.oneShots=this.oneShots.filter(v=>v!==shot);}
    const weights=bankWeights(this.voices.map(v=>v.point),state.rpm,state.throttle);
    this.voices.forEach((v,i)=>{
      const gain=state.isRunning&&state.ignitionOn?weights[i]*.8:0;
      v.gain.gain.setTargetAtTime(gain,now,.055);
      v.source.playbackRate.setTargetAtTime(Math.max(.12,Math.min(9,state.rpm/Math.max(1,v.point.measuredRpm))),now,.025);
    });
    this.lastStarter=state.isStarterEngaged;this.lastRunning=state.isRunning;this.lastIgnition=state.ignitionOn;
  }
  waveform(){this.analyser?.getFloatTimeDomainData(this.data);return this.data;}
  async suspend(){await this.ctx?.suspend();}
}
