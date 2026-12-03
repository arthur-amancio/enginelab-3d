import test from 'node:test';
import assert from 'node:assert/strict';
import { profiles, cylinderGeometry, cyclePosition, strokeOf } from '../src/profiles';
import { LabSession } from '../src/core/LabSession';
import { Vehicle } from '../src/core/Vehicle';
import { PulseDSP } from '../src/audio/PulseDSP.js';
const run=(v:Vehicle,t:number,throttle=0,brake=0)=>{for(let i=0;i<t*240;i++)v.step(1/240,throttle,brake);};
for(const p of profiles){
  test(`${p.id}: 720°, cilindros e geometria correspondem ao perfil`,()=>{
    assert.equal(p.fireAt.length,p.cylinders);assert.equal(new Set(p.fireAt).size,p.cylinders);
    const sorted=[...p.fireAt].sort((a,b)=>a-b);sorted.forEach((a,i)=>assert.equal(((sorted[(i+1)%p.cylinders]-a)+720)%720,720/p.cylinders));
    p.firingOrder.forEach((c,i)=>assert.equal(p.fireAt[c-1],i*720/p.cylinders));
    for(let cyl=0;cyl<p.cylinders;cyl++)for(let angle=0;angle<720;angle+=15){const g=cylinderGeometry(p,cyl,angle);assert.ok(Math.abs(Math.hypot(...g.pistonPin.map((x,i)=>x-g.crankPin[i]))-g.rod)<1e-9);assert.ok(Number.isFinite(g.pin));}
    for(let cyl=0;cyl<p.cylinders;cyl++){assert.equal(cyclePosition(p,cyl,p.fireAt[cyl]),0);assert.equal(strokeOf(p,cyl,p.fireAt[cyl]),'power');const top=cylinderGeometry(p,cyl,p.fireAt[cyl]).pin,bottom=cylinderGeometry(p,cyl,p.fireAt[cyl]+180).pin;assert.ok(Math.abs(top-bottom-p.stroke/1000)<1e-9);}
  });
  test(`${p.id}: partida, lenta, limite, marcha, freio e desligamento`,()=>{
    const v=new Vehicle(p),s=v.getState();v.toggleIgnition();v.setStarter(true);run(v,1);v.setStarter(false);assert.ok(s.isRunning);run(v,4);assert.ok(s.rpm>p.idleRPM*.98&&s.rpm<p.idleRPM*1.02,`${s.rpm}`);
    run(v,7,1);assert.ok(s.rpm<=p.redline+200&&s.rpm>p.redline*.7);run(v,7);
    v.drivetrain.setClutch(1);assert.ok(v.drivetrain.shift(1));run(v,.5,.6);for(let i=0;i<480;i++){v.drivetrain.setClutch(1-i/479);v.step(1/240,.6,0);}run(v,3,.7);assert.ok(s.vehicleSpeed>5);v.drivetrain.setClutch(1);assert.ok(v.drivetrain.shift(1));run(v,.5,.2);assert.equal(s.gear,2);run(v,20,0,1);assert.equal(s.vehicleSpeed,0);v.toggleIgnition();run(v,10);assert.equal(s.rpm,0);
  });
}
test('V12 60° tem duas bancadas de seis e seis moentes em três planos',()=>{
  for(const p of profiles.filter(p=>p.layout!=='inline')){
    const journals=[];for(let i=0;i<p.cylinders;i++){if(i>=p.cylinders/2)break;const a=cylinderGeometry(p,i,0),b=cylinderGeometry(p,i+p.cylinders/2,0);assert.equal(a.bank,1);assert.equal(b.bank,-1);assert.ok(Math.abs(Math.sin(a.journal-b.journal))<1e-9);journals.push(Math.round(((a.journal*180/Math.PI)%360+360)%360));}
    assert.equal(new Set(journals).size,p.cylinders===12?3:4);
  }
});
test('troca segura preserva referência única e recusa ignição, giro, marcha e velocidade',()=>{
  const lab=new LabSession(),shared=lab.state;assert.equal(lab.profile.id,'atlas-i4');lab.vehicle.toggleIgnition();assert.equal(lab.select('v12-60'),false);lab.vehicle.toggleIgnition();shared.rpm=5;assert.equal(lab.select('v12-60'),false);shared.rpm=0;shared.gear=1;assert.equal(lab.select('v12-60'),false);shared.gear=0;shared.vehicleSpeed=1;assert.equal(lab.select('v12-60'),false);shared.vehicleSpeed=0;
  for(const p of profiles){assert.ok(lab.select(p.id));assert.strictEqual(lab.state,shared);assert.strictEqual(lab.vehicle.engine.getState(),shared);assert.equal(lab.state.rpm,0);assert.equal(lab.state.crankAngle,0);}
});
function signal(p:typeof profiles[number]){
  const dsp=new PulseDSP(24000);dsp.setProfile(p);const waveform:number[]=[];let phase=0;const s={rpm:1500,throttle:.65,crankAngle:0,isRunning:true,isStarterEngaged:false,volume:1};
  for(let i=0;i<24000;i++){if(i%400===0){s.crankAngle=phase%(4*Math.PI);dsp.setState(s,dsp.time);}waveform.push(dsp.tick()[0]);phase+=1500*Math.PI/30/24000;}
  const pulses=dsp.pulseCount;s.isRunning=false;s.rpm=0;dsp.setState(s,dsp.time);let tail=0;for(let i=0;i<24000;i++){if(i%400===0)dsp.setState(s,dsp.time);tail=dsp.tick()[0];}
  assert.ok(Math.abs(tail)<1e-7);assert.ok(waveform.every(Number.isFinite));assert.ok(Math.max(...waveform.map(Math.abs))<.91);assert.ok(Math.abs(pulses-1500/120*p.cylinders)<3);return waveform;
}
test('comparador legado: pulsos corretos e saída limitada sem resíduo',()=>{
  const signals=profiles.map(signal);for(let i=0;i<signals.length;i++)for(let j=i+1;j<signals.length;j++){const rmsDiff=Math.sqrt(signals[i].reduce((s,x,k)=>s+(x-signals[j][k])**2,0)/signals[i].length);assert.ok(rmsDiff>.035,`${profiles[i].id}/${profiles[j].id}: ${rmsDiff}`);}
});
test('comparador legado: trocar perfil deixa o áudio silencioso',()=>{const dsp=new PulseDSP(24000);dsp.setProfile(profiles[0]);dsp.setState({rpm:3000,throttle:1,crankAngle:0,isRunning:true,volume:1});for(let i=0;i<5000;i++)dsp.tick();dsp.setProfile(profiles[1]);dsp.setState({rpm:0,throttle:0,crankAngle:0,isRunning:false,isStarterEngaged:false,volume:1},dsp.time);for(let i=0;i<1000;i++){const out=dsp.tick();if(i>300)assert.deepEqual(out,[0,0]);}});

test('fase de ignição acompanha a referência física sem deriva a 60 Hz',()=>{
  for(const p of profiles){const dsp=new PulseDSP(24000);dsp.setProfile(p);let phase=0;const rpm=2400;
    for(let i=0;i<48000;i++){if(i%400===0)dsp.setState({rpm,crankAngle:phase%(4*Math.PI),throttle:.5,isRunning:true,volume:.5},dsp.time);dsp.tick();phase+=rpm*Math.PI/30/24000;}
    const error=Math.atan2(Math.sin((phase-dsp.phase)/2),Math.cos((phase-dsp.phase)/2))*2;assert.ok(Math.abs(error)<.05,`${p.id}: ${error}`);assert.ok(Math.abs(dsp.pulseCount-2*rpm/120*p.cylinders)<2);
  }
});

test('reset + troca imediata não reutiliza estado anterior nem cria pulsos residuais',()=>{
  const dsp=new PulseDSP(24000);dsp.setProfile(profiles[0]);
  for(let i=0;i<24000;i++){if(i%400===0)dsp.setState({rpm:3000,throttle:1,crankAngle:3000*Math.PI/30*dsp.time,isRunning:true,volume:1},dsp.time);dsp.tick();}
  const last=[...dsp.lastOutput];dsp.setProfile(profiles[1]);assert.equal(dsp.ref,null);assert.deepEqual(dsp.tick(),last);
  for(let i=0;i<2400;i++){const out=dsp.tick();if(i>300)assert.deepEqual(out,[0,0]);}assert.equal(dsp.pulseCount,0);
});
