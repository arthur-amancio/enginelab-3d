import {mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {Vehicle} from '../src/core/Vehicle';
import {profiles} from '../src/profiles';
import before from '../audio-source/before-profiles.json';
import {PulseDSP} from '../audio-source/before-PulseDSP.js';
const dir='audio-demonstracao',rate=48000;rmSync(dir,{recursive:true,force:true});mkdirSync(dir,{recursive:true});
const server=await createServer({server:{port:4185,host:'127.0.0.1',hmr:false}});
server.middlewares.use((req,res,next)=>{if(req.url==='/__audio_compare'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><body>Amostras de áudio</body></html>');}else next();});await server.listen();
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:process.platform==='linux'&&process.env.CI!=='true'?{executablePath:'/usr/bin/chromium'}:{}),args:['--no-sandbox']});const page=await browser.newPage();await page.goto('http://127.0.0.1:4185/__audio_compare');await page.evaluate(()=>{(window as any).__name=(target:any)=>target;});
const metrics:any[]=[];
function writeWav(file:string,channels:number[][],gain:number){const frames=channels[0].length,data=Buffer.alloc(frames*4);let square=0,peak=0;for(let i=0;i<frames;i++)for(let ch=0;ch<2;ch++){const fade=Math.min(1,i/960,(frames-1-i)/1200),x=channels[ch][i]*gain*fade;peak=Math.max(peak,Math.abs(x));square+=x*x;if(Math.abs(x)>1)throw Error('Clipping em '+file);data.writeInt16LE(Math.round(x*32767),i*4+ch*2);}const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(data.length+36,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(rate,24);h.writeUInt32LE(rate*4,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(data.length,40);writeFileSync(dir+'/'+file,Buffer.concat([h,data]));metrics.push({file,peak,rms:Math.sqrt(square/(frames*2)),seconds:frames/rate,listeningTest:false});}
try{
 for(const p of profiles)for(const segment of ['partida','lenta','aceleracao']){
  const seconds=segment==='aceleracao'?6:3,frames=seconds*rate,v=new Vehicle(p),snapshots:any[]=[];
  v.toggleIgnition();if(segment!=='partida'){v.setStarter(true);for(let i=0;i<240;i++)v.step(1/240,0,0);v.setStarter(false);for(let i=0;i<960;i++)v.step(1/240,0,0);}
  for(let i=0;i<seconds*60;i++){const t=i/60;if(segment==='partida')v.setStarter(t>.2&&t<1.4);const throttle=segment==='aceleracao'&&t>.5&&t<4.8?(t>2.5&&t<2.95?.02:.6):0;if(t>seconds-.6&&v.getState().ignitionOn)v.toggleIgnition();v.step(1/60,throttle,0);snapshots.push({...v.getState()});}
  const after=await page.evaluate(async({id,seconds,snapshots})=>{
   const {LabAudio}=await import('/src/audio/LabAudio.ts' as string),{profiles}=await import('/src/profiles.ts' as string);let clock=0;
   const Native=window.OfflineAudioContext;window.AudioContext=class extends Native{constructor(){super(2,48000*seconds,48000);Object.defineProperty(this,'currentTime',{get:()=>clock});}async resume(){}} as any;
   const lab=new LabAudio();lab.selectProfile(profiles.find((p:any)=>p.id===id));lab.volume=.7;await lab.enable();
   for(let i=0;i<snapshots.length;i++){clock=i/60;lab.update(snapshots[i],0);}const output=await lab.ctx.startRendering();return [Array.from(output.getChannelData(0)),Array.from(output.getChannelData(1))];
  },{id:p.id,seconds,snapshots});
  const dsp=new PulseDSP(rate);dsp.setProfile(before.find(p0=>p0.id===p.id));const legacy=[new Array(frames),new Array(frames)];for(let i=0;i<frames;i++){if(i%800===0)dsp.setState({...snapshots[Math.floor(i/800)],volume:.7},dsp.time);const pair=dsp.tick();legacy[0][i]=pair[0];legacy[1][i]=pair[1];}
  const vinzu=segment==='aceleracao'?await page.evaluate(async({id,seconds,snapshots})=>{
    const {SynthEngine}=await import('/audio-source/reference/VinZuSynthEngine.ts' as string),{profiles}=await import('/src/profiles.ts' as string),p=profiles.find((p:any)=>p.id===id);let clock=0;
    const ctx=new OfflineAudioContext(2,48000*seconds,48000);Object.defineProperty(ctx,'currentTime',{get:()=>clock});const gain=ctx.createGain();gain.gain.value=.7;gain.connect(ctx.destination);const synth=new SynthEngine(ctx,gain);synth.setEngineConfig(p.cylinders,p.redline);synth.start();
    for(let i=0;i<snapshots.length;i++){clock=i/60;const s=snapshots[i];synth.update(s.rpm,s.throttle,s.rpm>=p.redline-50);}const output=await ctx.startRendering();return [Array.from(output.getChannelData(0)),Array.from(output.getChannelData(1))];
  },{id:p.id,seconds,snapshots}):null;
  const rms=(c:number[][])=>Math.sqrt(c.reduce((s,c0)=>s+c0.reduce((a,x,i)=>{const fade=Math.min(1,i/960,(frames-1-i)/1200);return a+(x*fade)**2;},0),0)/(frames*2));const peak=(c:number[][])=>c.reduce((s,c0)=>Math.max(s,c0.reduce((a,x)=>Math.max(a,Math.abs(x)),0)),0);
  // Mesmo RMS por par, reduzindo o alvo se necessário para preservar pico < .85.
  const target=Math.min(.12,.84*rms(after)/Math.max(1e-9,peak(after)),.84*rms(legacy)/Math.max(1e-9,peak(legacy)));
  if(rms(after)<1e-5)throw Error('Amostra muda: '+p.id+'/'+segment);
  if(vinzu)writeWav(`${p.id}-vinzu-upstream-referencia.wav`,vinzu,Math.min(target/rms(vinzu),.84/peak(vinzu)));
  writeWav(`${p.id}-${segment}.wav`,after,target/rms(after));writeWav(`${p.id}-${segment}-antes-1123f20.wav`,legacy,target/rms(legacy));console.log(p.id,segment,'RMS alvo',target);
 }
 writeFileSync(dir+'/metricas.json',JSON.stringify(metrics,null,2));writeFileSync(dir+'/LEIA-ME.txt','COMPARAÇÃO ANTES / DEPOIS — sem escuta humana pelo agente.\nArquivos com -antes-1123f20 usam o PulseDSP e o perfil do backup 1123f20. Outros usam o mixer Web Audio atual e bancos renderizados no Engine Simulator nativo, com RPM/carga controlados pela física do aplicativo. Referências adicionais *-vinzu-upstream-referencia.wav usam SynthEngine.ts original do VinZu17 na trajetória de aceleração, normalizado ao mesmo nível. Não são gravações reais.\nPares têm a mesma trajetória de RPM e carga e normalização ao mesmo RMS (tolerância do fade final), pico abaixo de 0,85. Não compare apenas volume: escute corpo, harmônicos, partida e transição de carga na retomada.\nPartida 3 s; lenta 3 s; aceleração / alívio / retomada 6 s. Identidade de fase de cada combustão não é preservada pelo mixer de loops.\nFontes, licenças, parâmetros e limitações em docs/FONTES-DETALHADAS.md e audio-source/README.md no repositório. Arquivos gerados: MIT EngineLab, preservados créditos Ange Yaghi e Vangardo.\n');
}finally{await browser.close();await server.close();}
