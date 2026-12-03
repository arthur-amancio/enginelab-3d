/** Síntese original EngineLab: pulsos por cilindro em 720°, escape por bancada.
 * Inspiração do pipeline SynthEngine do Engine Sound Simulator (MIT, Muhammad Munji/VinZu17):
 * ruído de admissão/mecânica, resposta à carga, filtragem e limitador. Sem gravações.
 * A mesma classe roda no AudioWorklet e na geração offline das amostras de escuta.
 */
export class PulseDSP {
  constructor(sampleRate=48000){this.sr=sampleRate;this.phase=0;this.rpm=0;this.load=0;this.gain=0;this.seed=937;this.low=[0,0];this.dc=[0,0];this.last=[0,0];this.voices=[];this.pulseCount=0;this.lastCylinder=0;this.peak=0;this.profile=null;this.ref=null;this.time=0;this.lastOutput=[0,0];this.outgoing=[0,0];this.fadeRemaining=0;this.fadeTotal=Math.round(this.sr*.012);}
  setProfile(profile){this.outgoing=[...this.lastOutput];this.fadeRemaining=this.fadeTotal;this.ref=null;this.lastCylinder=0;this.profile=profile;this.voices=[];this.phase=0;this.rpm=0;this.low=[0,0];this.last=[0,0];this.dc=[0,0];this.gain=0;this.pulseCount=0;this.seed=937;}
  setState(state,time=this.time){this.ref={...state,time};}
  noise(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/2147483648-1;}
  finish(out){
    if(this.fadeRemaining>0){const k=this.fadeRemaining--/this.fadeTotal;out=out.map((x,ch)=>x*(1-k)+this.outgoing[ch]*k);}
    this.lastOutput=out;this.peak=Math.max(Math.abs(out[0]),Math.abs(out[1]));return out;
  }
  tick(){
    const p=this.profile,s=this.ref;if(!p||!s)return this.finish([0,0]);
    const dt=1/this.sr;this.time+=dt;
    const active=s.isRunning||s.isStarterEngaged;
    // Se o host parar de atualizar, fecha o som (aba suspensa/desconexão).
    const stale=this.time-s.time>.25;
    const targetRPM=active&&!stale?s.rpm:0;
    this.rpm+=(targetRPM-this.rpm)*Math.min(1,dt/.012);
    this.load+=(s.throttle-this.load)*Math.min(1,dt/.025);
    const targetGain=active&&!stale?(s.volume??.35):0;
    this.gain+=(targetGain-this.gain)*Math.min(1,dt/.018);
    const old=this.phase;
    // PLL de fase: extrapola a fotografia física e corrige suavemente, sem voltar no tempo.
    const expected=s.crankAngle+s.rpm*Math.PI/30*Math.max(0,this.time-s.time);
    const error=Math.atan2(Math.sin((expected-this.phase)/2),Math.cos((expected-this.phase)/2))*2;
    const advance=Math.max(0,targetRPM*Math.PI/30*dt+Math.max(-Math.PI,Math.min(Math.PI,error))*dt*18);
    this.phase+=advance;
    if(active&&!stale){
      const oldDeg=old*180/Math.PI,newDeg=this.phase*180/Math.PI;
      p.fireAt.forEach((fire,i)=>{
        if(Math.floor((newDeg-fire)/720)>Math.floor((oldDeg-fire)/720)){
          this.pulseCount++;this.lastCylinder=i+1;
          const bank=p.layout==='inline'?0:i%2;
          const variation=1+p.acoustic.roughness*this.noise();
          const amplitude=(s.isRunning?.27+.58*this.load:.065)*variation/(Math.sqrt(p.cylinders/4));
          // Corte de combustível reduz a excitação, sem desalinhar a fase.
          if(!s.isRunning||s.rpm<p.redline||this.pulseCount%3!==0)this.voices.push({age:-bank*p.acoustic.bankDelay,bank,amp:amplitude});
        }
      });
    }
    let banks=[0,0];
    for(const v of this.voices){v.age+=dt;if(v.age<0)continue;
      const attack=1-Math.exp(-v.age*3500), decay=Math.exp(-v.age/p.acoustic.decay);
      const tone=p.acoustic.tone*(v.bank?1.07:1);
      const pulse=attack*decay*(Math.sin(2*Math.PI*tone*v.age)+.35*Math.sin(2*Math.PI*tone*2.31*v.age));
      banks[v.bank]+=v.amp*pulse;
    }
    this.voices=this.voices.filter(v=>v.age<p.acoustic.decay*9);
    const starter=s.isStarterEngaged&&!s.isRunning?Math.sin(this.phase*9)*.075+this.noise()*.025:0;
    const intake=active?this.noise()*(.006+.035*this.load)*Math.min(1,this.rpm/2000):0;
    const cutoff=p.acoustic.cutoff+this.load*2200+this.rpm*.11;
    const alpha=1-Math.exp(-2*Math.PI*cutoff/this.sr);
    const out=[0,0];
    for(let ch=0;ch<2;ch++){
      const input=banks[ch]+banks[1-ch]*.42+intake+starter;
      this.low[ch]+=alpha*(input-this.low[ch]);
      const high=this.low[ch]-this.last[ch]+.995*this.dc[ch];this.last[ch]=this.low[ch];this.dc[ch]=high;
      out[ch]=Math.tanh(high*2.3)*this.gain*.9;
    }
    return this.finish(out);
  }
}
