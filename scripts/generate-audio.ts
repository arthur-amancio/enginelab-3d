import { mkdirSync,writeFileSync } from 'node:fs';
import { profiles } from '../src/profiles';
import { Vehicle } from '../src/core/Vehicle';
import { PulseDSP } from '../src/audio/PulseDSP.js';
const dir='audio-demonstracao';mkdirSync(dir,{recursive:true});
const rate=48000, metrics=[];
for(const profile of profiles)for(const segment of ['partida','lenta','aceleracao']){
  const vehicle=new Vehicle(profile);vehicle.toggleIgnition();
  if(segment!=='partida'){vehicle.setStarter(true);for(let i=0;i<240;i++)vehicle.step(1/240,0,0);vehicle.setStarter(false);}
  const dsp=new PulseDSP(rate);dsp.setProfile(profile);
  const seconds=segment==='aceleracao'?5:3, frames=rate*seconds, data=Buffer.alloc(frames*4);let peak=0,square=0;
  for(let i=0;i<frames;i++){
    const t=i/rate;
    if(i%800===0){
      if(segment==='partida')vehicle.setStarter(t>.2&&t<1.2);
      const throttle=segment==='aceleracao'&&t>.5&&t<3.8?(t>2.2&&t<2.55?.04:.65):0;
      if(t>seconds-.4&&vehicle.getState().ignitionOn)vehicle.toggleIgnition();
      vehicle.step(1/60,throttle,0);dsp.setState({...vehicle.getState(),volume:.7},dsp.time);
    }
    const value=dsp.tick();const fade=Math.min(1,i/(rate*.02),(frames-1-i)/(rate*.025));
    for(let ch=0;ch<2;ch++){const v=value[ch]*fade;peak=Math.max(peak,Math.abs(v));square+=v*v;data.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),i*4+ch*2);}
  }
  const header=Buffer.alloc(44);header.write('RIFF');header.writeUInt32LE(data.length+36,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28);header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(data.length,40);
  const name=`${profile.id}-${segment}.wav`;writeFileSync(`${dir}/${name}`,Buffer.concat([header,data]));metrics.push({file:name,seconds,peak,rms:Math.sqrt(square/(frames*2)),pulses:dsp.pulseCount});
}
writeFileSync(`${dir}/metricas.json`,JSON.stringify(metrics,null,2));
writeFileSync(`${dir}/LEIA-ME.txt`,'AMOSTRAS DE SINTESE LOCAL — nao sao gravacoes reais.\nGeradas pelo MESMO PulseDSP do AudioWorklet, a 48 kHz, stereo, PCM 16 bits, volume 70%.\nCada perfil: partida 3 s; lenta 3 s; aceleracao/soltar/retomar 5 s. Final com desligamento e fade.\nA pausa de carga na aceleracao representa alivio/retomada, nao gravacao de uma caixa real.\nPerfis de torque, frequencia, escape e inercia diferem; nao houve escuta humana pelo agente.\nCodigo/modelos procedurais/amostras: EngineLab 3D, MIT. Fisica derivada de Engine Sound Simulator, MIT (VinZu17).\nUse o volume moderado para comparar I4, V12 e V8 no notebook da feira.\n');
console.log(metrics);
