import test from 'node:test';
import assert from 'node:assert/strict';
import { DetailedV12 } from '../src/atlas/DetailedV12.js';
import { profiles } from '../src/profiles';
import { bankWeights } from '../src/audio/bank-mix';
import { readFileSync } from 'node:fs';

test('HRL detalhado: 12 pistões, 48 válvulas, moentes e bielas consistentes durante 720°',()=>{
  const model=new DetailedV12(profiles[1]),a=model.assembly;
  assert.equal(model.cylinders.length,12);assert.equal(model.cylinders.flatMap(c=>[...c.inValves,...c.exValves]).length,48);assert.equal(a.camshaftMeshes.length,4);
  assert.ok(model.meshes.length>300);let triangles=0;model.meshes.forEach(m=>triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3);assert.ok(triangles>100000);
  for(let angle=0;angle<=720;angle+=30){model.update(angle,0,false,true);
    for(const c of model.cylinders){assert.ok(Math.abs(c.pistonGroup.position.distanceTo(c.rodGroup.position)-1.62)<1e-9);assert.ok(Math.abs(Math.hypot(c.rodGroup.position.x,c.rodGroup.position.y)-.452)<1e-9);}
    for(let i=0;i<6;i++){const x=model.cylinders[i].rodGroup.position,y=model.cylinders[i+6].rodGroup.position;assert.ok(Math.abs(x.x-y.x)+Math.abs(x.y-y.y)<1e-9);}
    for(const cam of a.camshaftMeshes)assert.equal(cam.group.rotation.z,angle*Math.PI/360);
    for(const pulley of a.feadPulleys)assert.ok(Math.abs(pulley.group.rotation.z-angle*Math.PI/180*pulley.ratio*pulley.dir)<1e-9);
  }
  for(const [i,c] of model.cylinders.entries())for(const [phase,valves,max] of [[460,c.inValves,.105],[260,c.exValves,.1]] as const){model.update(profiles[1].fireAt[i]+phase,0,true,true);for(const valve of valves){assert.ok(Math.abs(valve.position.y-(valve.userData.baseY-max*Math.cos(c.bankAngleRad)))<1e-9);valve.traverse(m=>{if((m as any).isMesh)assert.ok((m as any).material.opacity>.9,'Válvula móvel deve permanecer visível no raio X');});}}
  for(const explode of [0,1,2,3]){model.update(0,explode,true,true);const box=model.bounds(explode);assert.ok(Number.isFinite(box.max.length()));}
  model.dispose();
});
function wav(path:string){const b=readFileSync(path);assert.equal(b.toString('ascii',0,4),'RIFF');let pos=12,rate=0,samples:Float64Array=new Float64Array();while(pos+8<=b.length){const size=b.readUInt32LE(pos+4),id=b.toString('ascii',pos,pos+4);if(id==='fmt '){assert.equal(b.readUInt16LE(pos+8),1);assert.equal(b.readUInt16LE(pos+10),1);rate=b.readUInt32LE(pos+12);assert.equal(b.readUInt16LE(pos+22),16);}if(id==='data'){samples=Float64Array.from({length:size/2},(_,i)=>b.readInt16LE(pos+8+i*2)/32768);}pos+=8+size+(size%2);}return {rate,samples};}
const energy=(x:Float64Array)=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length);
for(const p of profiles)test(`${p.id}: banco nativo íntegro, carga distinta, espectro e crossfade limitados`,()=>{
 const root=`public/audio/${p.id}/`,bank=JSON.parse(readFileSync(root+'EngineAudioBank.json','utf8'));assert.equal(bank.states.length,15);assert.equal(bank.moduleId,p.id);
 for(const point of bank.states){assert.ok(Math.abs(point.measuredRpm-point.rpm)<1);const {rate,samples}=wav(root+point.clip);assert.equal(rate,48000);assert.ok(samples.length>24000);assert.ok(energy(samples)>.001);assert.ok(samples.every(x=>Number.isFinite(x)&&Math.abs(x)<=.925));assert.ok(Math.abs(samples[0]-samples.at(-1)!)<.02);}
 for(const rpm of [0,p.idleRPM,2000,4000,p.redline,9000])for(const load of [0,.15,.5,.8,1]){const weights=bankWeights(bank.states,rpm,load);assert.ok(Math.abs(weights.reduce((s,v)=>s+v,0)-1)<1e-9);assert.ok(weights.filter(x=>x>0).length<=4);assert.ok(weights.every(x=>x>=0));}
 const off=wav(root+bank.states.find((x:any)=>x.rpm===1500&&x.load===0).clip).samples,on=wav(root+bank.states.find((x:any)=>x.rpm===1500&&x.load===1).clip).samples;
 assert.ok(Math.abs(energy(on)-energy(off))>.005);
 // DFT no fundamental de ignição e nos primeiros harmônicos, medidos no WAV.
 const {rate,samples}=wav(root+bank.states.find((x:any)=>x.rpm===1500&&x.load===1).clip);let harmonic=0;
 for(let h=1;h<=4;h++){let re=0,im=0;const f=1500/120*p.cylinders*h;for(let i=0;i<samples.length;i++){const a=2*Math.PI*f*i/rate;re+=samples[i]*Math.cos(a);im+=samples[i]*Math.sin(a);}harmonic=Math.max(harmonic,Math.hypot(re,im)/samples.length);}assert.ok(harmonic>.01,`Sem componentes coerentes: ${harmonic}`);
 for(const file of ['start.wav','shutdown.wav'])assert.ok(energy(wav(root+file).samples)>.0001);
});
