import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.BASE_URL||'http://localhost:4173';
const dir=process.env.PROFILE_RESULTS||'test-results/profiles';await mkdir(dir,{recursive:true});
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:process.platform==='linux'?{executablePath:'/usr/bin/chromium'}:{}),headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await b.newContext({viewport:{width:1366,height:768}}),page=await context.newPage();page.setDefaultTimeout(45000);
const report={platform:process.platform,node:process.version,commit:process.env.TESTED_COMMIT||'local',checks:[],audio:[],errors:[],external:[],listeningTest:false};
page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});page.on('response',r=>{if(r.status()>=400)report.errors.push(`${r.status()} ${r.url()}`)});
await context.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){report.external.push(r.request().url());return r.abort();}return r.continue();});
await page.addInitScript(()=>{
  window.__profileSound={metrics:null,analysers:[],context:null};
  const C=window.AudioContext,N=window.AudioWorkletNode;
  window.AudioContext=class extends C{constructor(...a){super(...a);window.__profileSound.context=this;}createAnalyser(){const n=super.createAnalyser();window.__profileSound.analysers.push(n);return n;}};
  window.AudioWorkletNode=class extends N{constructor(...a){super(...a);this.port.addEventListener('message',e=>window.__profileSound.metrics=e.data);this.port.start();this.port.postMessage({observe:true});}};
});
const specs=[{id:'atlas-i4',n:4,idle:850,limit:6500,model:'Modelo detalhado original'},{id:'v12-60',n:12,idle:750,limit:7500,model:'V12 de 60 graus'},{id:'crossplane-v8',n:8,idle:700,limit:6000,model:'V8 cross-plane'}];
const slider=(id,v)=>page.locator(`#${id}`).evaluate((e,v)=>{e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));},v);
const waitRPM=(min,max=8000)=>page.waitForFunction(([min,max])=>{const r=Number(document.querySelector('#rpm').textContent.replace(/\D/g,''));return r>=min&&r<=max;},[min,max]);
async function check(name,fn){await fn();report.checks.push(name);console.log('PASS',name);}
async function captureSound(spec,label){
  await page.waitForFunction(({id,n})=>{const a=window.__profileSound,m=a.metrics,r=Number(document.querySelector('#rpm').textContent.replace(/\D/g,''));return a.context?.state==='running'&&m?.profileId===id&&r>500&&Math.abs(m.firingFrequency-r*n/120)/(r*n/120)<.16;},spec);
  const sample=await page.evaluate(({n,label})=>{const a=window.__profileSound,m=a.metrics,buffer=new Float32Array(256);a.analysers[0].getFloatTimeDomainData(buffer);return {...m,label,rpmUI:Number(document.querySelector('#rpm').textContent.replace(/\D/g,'')),wavePeak:Math.max(...buffer.map(Math.abs))};},{...spec,label});
  assert.ok(sample.wavePeak>1e-5);assert.ok(sample.wavePeak<.91);assert.ok(sample.peak<.91);report.audio.push(sample);console.log('AUDIO',JSON.stringify(sample));return sample;
}
try{
  await page.goto(base);await page.waitForFunction(()=>document.querySelector('#loading').hidden);assert.equal(await page.locator('#engineSelect').inputValue(),'atlas-i4');
  for(const spec of specs){
    await check(`${spec.id}: seleção e modelo correspondente`,async()=>{
      await page.locator('#reset').click();await page.waitForFunction(()=>!document.querySelector('#engineSelect').disabled);
      await page.selectOption('#engineSelect',spec.id);if(spec.id==='atlas-i4')await page.selectOption('#engineSelect','v12-60').then(()=>page.selectOption('#engineSelect','atlas-i4'));
      assert.match(await page.locator('#viewer canvas').getAttribute('aria-label'),new RegExp(spec.model));
      assert.match(await page.locator('#profileDescription').innerText(),spec.n===4?/Atlas original/:new RegExp(`2 bancadas de ${spec.n/2}`));
      assert.equal(await page.locator('#gearControl').innerText(),'N');
    });
    await check(`${spec.id}: modos, bancadas e projetor 1366/1920`,async()=>{
      for(const [width,height] of [[1366,768],[1920,1080]]){
        await page.setViewportSize({width,height});
        for(const mode of ['simulate','education','explore']){
          await page.locator(`[data-mode="${mode}"]`).click();await page.evaluate(()=>scrollTo(0,0));
          if(mode==='education'){await page.waitForFunction(n=>document.querySelectorAll('#cylinders>div').length===n,spec.n);if(spec.n>4){assert.equal(await page.locator('#cylinders [data-bank="A"]').count(),spec.n/2);assert.equal(await page.locator('#cylinders [data-bank="B"]').count(),spec.n/2);}}
          const clipped=await page.evaluate(()=>{
            const ids=['engineSelect','ignition','starter','throttle','clutch','brake','gearUp','gearDown','rpm','gear','speed','eduPlay','eduSpeed','phase','bankLegend','cylinders'];
            return ids.filter(id=>{const el=document.getElementById(id);if(!el.getClientRects().length)return false;const r=el.getBoundingClientRect(),p=el.closest('.panel')?.getBoundingClientRect();return r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth+1||(p&&(r.top<p.top||r.bottom>p.bottom+1));});
          });assert.deepEqual(clipped,[],`${spec.id} ${mode} ${width}`);
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
          await page.screenshot({path:`${dir}/${spec.id}-${mode}-${width}.png`});
        }
      }
      await page.setViewportSize({width:1366,height:768});
      await page.locator('[data-mode="education"]').click();await page.locator('#eduPlay').click();const seen=new Set();for(const a of [0,180,360,540]){await slider('phase',a);await page.waitForFunction(a=>document.querySelector('#eduAngle').textContent===`${a}° / 720°`,a);seen.add(await page.locator('#cylinders [data-cylinder="1"]').getAttribute('data-stroke'));}assert.equal(seen.size,4);
      await page.locator('[data-mode="explore"]').click();await page.locator('#search').fill('virabrequim');await page.locator('[data-part="crankshaft"]').click();assert.match(await page.locator('#partDetail').innerText(),spec.n===4?/Transforma o sobe e desce/:/esquema/i);
      await page.locator('[data-explode="3"]').click();await page.locator('[data-explode="0"]').click();await page.locator('[data-mode="simulate"]').click();
    });
    await check(`${spec.id}: partida, bloqueio seguro e som na lenta`,async()=>{
      await page.locator('#volume').focus();await page.keyboard.press('r');await page.keyboard.down('e');await page.waitForFunction(()=>document.querySelector('#engineStatus').textContent==='EM FUNCIONAMENTO');await page.keyboard.up('e');await waitRPM(spec.idle*.7,spec.idle*1.2);
      await page.waitForFunction(()=>document.querySelector('#engineSelect').disabled);const target=spec.id==='v12-60'?'atlas-i4':'v12-60';
      await page.locator('#engineSelect').evaluate((e,id)=>{e.value=id;e.dispatchEvent(new Event('change',{bubbles:true}));},target);assert.equal(await page.locator('#engineSelect').inputValue(),spec.id);
      await captureSound(spec,'lenta');
    });
    await check(`${spec.id}: aceleração, limite e troca de marchas com retomada`,async()=>{
      await slider('throttle',100);await waitRPM(spec.limit*.85,spec.limit+200);await captureSound(spec,'aceleração');
      await slider('throttle',0);await waitRPM(spec.idle*.7,spec.idle*1.2);
      await page.locator('#clutch').focus();await page.keyboard.down('c');await page.keyboard.press('ArrowUp');await page.waitForFunction(()=>document.querySelector('#gearControl').textContent==='1');await slider('clutch',100);await page.keyboard.up('c');await slider('throttle',65);
      for(const v of [85,65,45,25,0]){await slider('clutch',v);await page.waitForTimeout(250);}
      await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>5);
      await page.locator('#clutch').focus();await page.keyboard.down('c');await slider('throttle',0);await page.keyboard.press('ArrowUp');await page.waitForFunction(()=>document.querySelector('#gearControl').textContent==='2');await slider('clutch',100);await page.keyboard.up('c');await slider('throttle',60);await waitRPM(spec.idle+600);await captureSound(spec,'retomada em segunda com embreagem desacoplada');
      await slider('throttle',0);await slider('brake',100);await page.waitForFunction(()=>document.querySelector('#speed').textContent==='0');await slider('brake',0);
      await page.locator('#clutch').focus();await page.keyboard.down('c');await page.keyboard.press('ArrowDown');await page.waitForFunction(()=>document.querySelector('#gearControl').textContent==='1');await page.keyboard.press('ArrowDown');await page.waitForFunction(()=>document.querySelector('#gearControl').textContent==='N');await page.keyboard.up('c');await slider('clutch',0);
    });
    await check(`${spec.id}: desligamento, silêncio e troca sem resíduo`,async()=>{
      await page.locator('#volume').focus();await page.keyboard.press('r');await waitRPM(0,0);await page.waitForFunction(()=>!document.querySelector('#engineSelect').disabled);
      await page.waitForFunction(()=>{const a=window.__profileSound,buffer=new Float32Array(256);a.analysers[0].getFloatTimeDomainData(buffer);return Math.max(...buffer.map(Math.abs))<1e-6;});
    });
  }
  const idle=report.audio.filter(s=>s.label==='lenta');assert.equal(new Set(idle.map(s=>Math.round(s.firingFrequency))).size,3);
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.external,[]);report.result='passed';console.log(`${report.checks.length} verificações dos perfis passaram; sem escuta humana.`);
}catch(e){report.result='failed';report.failure=e.stack;await page.screenshot({path:`${dir}/failure.png`});console.error(report.errors);throw e;}
finally{await writeFile(`${dir}/report.json`,JSON.stringify(report,null,2));await b.close();}
