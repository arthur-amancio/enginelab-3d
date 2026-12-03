// Regressões da demo, executadas contra o ZIP de produção, inclusive no Windows.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
const baseURL = process.env.BASE_URL || 'http://localhost:4173';
const directory = process.env.DEMO_RESULTS || 'test-results/demo';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : process.platform === 'linux' ? { executablePath: '/usr/bin/chromium' } : {}), headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const page = await context.newPage();
page.setDefaultTimeout(30000);
const report = { platform: process.platform, os: os.release(), node: process.version, commit: process.env.TESTED_COMMIT || process.env.GITHUB_SHA || 'local', zipSHA256: process.env.ZIP_SHA256 || null, runtimeFolder: process.env.OFFLINE_DEMO_DIR || null, checks: [], audio: [], externalRequests: [], errors: [], httpErrors: [], listeningTest: false };
page.on('pageerror', error => report.errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
page.on('response', response => { if (response.status() >= 400) report.httpErrors.push(`${response.status()} ${response.url()}`); });
await context.route('**/*', route => {
  if (new URL(route.request().url()).origin !== new URL(baseURL).origin) { report.externalRequests.push(route.request().url()); return route.abort(); }
  return route.continue();
});
// Instrumenta apenas APIs nativas no teste; nenhum gancho é adicionado ao bundle entregue.
await page.addInitScript(() => {
  const NativeAudioContext = window.AudioContext;
  window.__demoAudio = { context: null, analysers: [], metrics: null };
  const NativeWorkletNode=window.AudioWorkletNode;
  window.AudioWorkletNode=class extends NativeWorkletNode { constructor(...args){super(...args);this.port.addEventListener('message',e=>window.__demoAudio.metrics=e.data);this.port.start();this.port.postMessage({observe:true});} };

  window.AudioContext = class extends NativeAudioContext {
    constructor(...args) { super(...args); window.__demoAudio.context = this; }
    createAnalyser() { const node = super.createAnalyser(); window.__demoAudio.analysers.push(node); return node; }
  };
});
const rpm = () => page.locator('#rpm').evaluate(e => Number(e.textContent.replace(/\D/g, '')));
const waitRPM = value => page.waitForFunction(min => Number(document.querySelector('#rpm').textContent.replace(/\D/g, '')) > min, value);
async function check(name, fn) { await fn(); report.checks.push(name); console.log(`PASS ${name}`); }
async function slider(id, value) { await page.locator(`#${id}`).evaluate((e, v) => { e.value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); }, value); }
async function reset() { await page.locator('#reset').click(); await page.waitForFunction(() => document.querySelector('#rpm').textContent === '0' && document.querySelector('#gearControl').textContent === 'N'); }
async function audioSample(label) {
  await page.waitForFunction(() => {
    const a = window.__demoAudio, r = Number(document.querySelector('#rpm').textContent.replace(/\D/g, ''));
    return a.context?.state === 'running' && r > 600 && Math.abs((a.metrics?.firingFrequency??0) - r / 30) / (r / 30) < .12;
  });
  const sample = await page.evaluate(label => {
    const a = window.__demoAudio, samples = new Float32Array(256); a.analysers[0].getFloatTimeDomainData(samples);
    const r = Number(document.querySelector('#rpm').textContent.replace(/\D/g, ''));
    return { label, rpm: r, frequencyHz: (a.metrics?.firingFrequency??0), expectedHz: r / 30, peak: Math.max(...samples.map(Math.abs)), context: a.context.state };
  }, label);
  assert.ok(sample.peak > 0.00001, `sinal ausente: ${JSON.stringify(sample)}`);
  assert.ok(Math.abs(sample.frequencyHz - sample.expectedHz) / sample.expectedHz < .12);
  report.audio.push(sample); console.log('AUDIO', JSON.stringify(sample)); return sample;
}
try {
  await check('ZIP de produção carrega modelo original sem rede externa', async () => {
    await page.goto(baseURL); await page.waitForFunction(() => document.querySelector('#loading').hidden);
    assert.match(await page.locator('#partCount').innerText(), /211/); assert.equal(await page.evaluate(() => '__lab' in window), false);
    assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR');
  });
  await check('projetor: modelo, pedais e controles cabem em 1366×768 e 1920×1080', async () => {
    for (const [width, height] of [[1366, 768], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      for (const mode of ['simulate', 'education', 'explore']) {
        await page.locator(`[data-mode="${mode}"]`).click(); await page.evaluate(() => scrollTo(0, 0));
        const bounds = await page.evaluate(() => {
          const selectors = ['.viewer-card', '.side-panel', '.disassembly', '.control-deck', '#ignition', '#starter', '#throttle', '#brake', '#clutch', '#gearUp', '#gearDown', '#rpm', '#speed', '#gear', '#eduPlay', '#eduSpeed', '#phase', '#cylinders', '#search', '#system'];
          return { overflowX: document.documentElement.scrollWidth > innerWidth, overflowY: document.documentElement.scrollHeight > innerHeight + 1,
            elements: selectors.map(selector => { const r = document.querySelector(selector).getBoundingClientRect(); const element = document.querySelector(selector); if (!element.getClientRects().length) return { selector, visible: true }; const panel = element.closest('.panel')?.getBoundingClientRect(); return { selector, visible: r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1 && (!panel || (r.top >= panel.top && r.bottom <= panel.bottom + 1)) }; }) };
        });
        assert.equal(bounds.overflowX, false, `${width} ${mode}: rolagem horizontal`); assert.equal(bounds.overflowY, false, `${width} ${mode}: controles fora da tela`);
        for (const element of bounds.elements) assert.ok(element.visible, `${width} ${mode} ${element.selector}`);
        await page.screenshot({ path: `${directory}/${mode}-${width}x${height}.png` });
      }
    }
    await page.setViewportSize({ width: 1366, height: 768 });
  });
  await check('exploração, busca protegida, raio X e desmontagem', async () => {
    await page.locator('#search').fill('r e c b 123'); assert.equal(await page.locator('#ignition').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('[data-mode="explore"]').getAttribute('aria-pressed'), 'true');
    await page.locator('#search').fill('virabrequim'); await page.locator('[data-part="crankshaft"]').click();
    assert.match(await page.locator('#partDetail').innerText(), /Transforma o sobe e desce/);
    for (const level of ['0','1','2','3']) { await page.locator(`[data-explode="${level}"]`).click(); assert.equal(await page.locator('#explode').inputValue(), level); }
    const wasXray = await page.locator('#xray').getAttribute('aria-pressed'); await page.locator('#xray').click(); assert.notEqual(await page.locator('#xray').getAttribute('aria-pressed'), wasXray);
    await reset();
  });
  await check('Tab/Enter e setas dos controles nativos continuam acessíveis', async () => {
    await page.locator('#volume').focus(); const before = Number(await page.locator('#volume').inputValue()); await page.keyboard.press('ArrowRight'); assert.equal(Number(await page.locator('#volume').inputValue()), before + 1);
    const modifier = await page.locator('#volume').evaluate(e => { const event = new KeyboardEvent('keydown', { code: 'KeyR', key: 'r', ctrlKey: true, bubbles: true, cancelable: true }); e.dispatchEvent(event); return { prevented: event.defaultPrevented, ignition: document.querySelector('#ignition').getAttribute('aria-pressed') }; });
    assert.equal(modifier.prevented, false); assert.equal(modifier.ignition, 'false');
    await page.keyboard.press('Tab'); assert.notEqual(await page.evaluate(() => document.activeElement.id), 'volume');
    await page.locator('[data-mode="explore"]').focus(); await page.keyboard.press('Enter');
    await page.locator('#system').focus(); const original = await page.locator('#system').inputValue(); await page.keyboard.press('ArrowDown'); assert.notEqual(await page.locator('#system').inputValue(), original);
    await page.locator('#reset').focus(); await page.keyboard.press('Enter'); await page.waitForFunction(() => !document.querySelector('#simulationPanel').hidden);
  });
  await check('ignição e partida após usar volume sem tirar foco do slider', async () => {
    await page.locator('#volume').focus(); await page.keyboard.press('r'); await page.waitForFunction(() => document.querySelector('#ignition').getAttribute('aria-pressed') === 'true');
    assert.equal(await rpm(), 0); await page.keyboard.down('e'); await page.waitForFunction(() => document.querySelector('#engineStatus').textContent === 'EM FUNCIONAMENTO'); await page.keyboard.up('e');
    await audioSample('marcha lenta');
  });
  await check('som acompanha RPM ao acelerar depois de mexer no pedal', async () => {
    await page.locator('#throttle').focus(); await page.keyboard.down('Space'); await waitRPM(2400);
    const high = await audioSample('aceleração'); await page.keyboard.up('Space');
    assert.ok(high.frequencyHz > report.audio[0].frequencyHz * 1.8);
    await page.waitForFunction(() => Number(document.querySelector('#rpm').textContent.replace(/\D/g,'')) < 1100);
    const idle = await audioSample('retorno à marcha lenta'); assert.ok(idle.frequencyHz < high.frequencyHz * .7);
  });
  await check('embreagem, marcha e freio após interação com controles', async () => {
    await page.locator('#gearUp').click(); assert.equal(await page.locator('#gearControl').innerText(), 'N');
    await page.locator('#clutch').focus(); await page.keyboard.down('c'); await page.keyboard.press('ArrowUp'); await page.waitForFunction(() => document.querySelector('#gearControl').textContent === '1');
    await slider('clutch', 100); await page.keyboard.up('c'); await slider('throttle', 65);
    for (const value of [90,70,50,30,10,0]) { await slider('clutch', value); await page.waitForTimeout(220); }
    await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 5);
    await page.locator('#brake').focus(); await page.keyboard.down('c'); await page.keyboard.down('b'); await slider('throttle', 0);
    await page.waitForFunction(() => document.querySelector('#speed').textContent === '0');
    await slider('clutch',100); await page.keyboard.up('b'); await page.keyboard.up('c');
    await page.locator('#clutch').focus(); await page.keyboard.down('c'); await page.keyboard.press('ArrowDown'); await page.waitForFunction(() => document.querySelector('#gearControl').textContent === 'N'); await page.keyboard.up('c');
  });
  await check('câmera lenta: quatro tempos, pausa e áudio seguem relógios distintos', async () => {
    await page.locator('#clutch').focus(); await page.keyboard.press('2'); await page.waitForFunction(() => !document.querySelector('#educationPanel').hidden);
    await page.locator('#eduPlay').click();
    const strokes = new Set();
    for (const angle of [0,180,360,540]) { await slider('phase', angle); await page.waitForFunction(a => document.querySelector('#eduAngle').textContent === `${a}° / 720°`, angle); strokes.add(await page.locator('#cylinders>div').first().getAttribute('data-stroke')); }
    assert.deepEqual([...strokes].sort(), ['compression','exhaust','intake','power']);
    // Mantém fase didática parada e acelera a física normal, observando frequência real do oscilador.
    await page.locator('#phase').focus(); await page.keyboard.down('Space'); await waitRPM(2400); await audioSample('câmera lenta pausada, física acelerando'); await page.keyboard.up('Space');
    assert.equal(await page.locator('#phase').inputValue(), '540');
    await page.locator('#eduPlay').click(); await page.waitForFunction(() => document.querySelector('#phase').value !== '540');
    await page.locator('#eduSpeed').selectOption('35'); await page.locator('#eduPlay').click();
    const angle = Number(await page.locator('#phase').inputValue()); await page.keyboard.press('1');
    await page.waitForFunction(() => document.querySelector('[data-mode="simulate"]').getAttribute('aria-pressed') === 'true'); assert.ok(Number.isFinite(angle));
  });
  await check('desligamento zera RPM e silencia saída real de áudio', async () => {
    await page.locator('#volume').focus(); await page.keyboard.press('r');
    await page.waitForFunction(() => document.querySelector('#engineStatus').textContent === 'DESLIGADO' && document.querySelector('#rpm').textContent === '0');
    await page.waitForFunction(() => { const buffer = new Float32Array(256); window.__demoAudio.analysers[0].getFloatTimeDomainData(buffer); return Math.max(...buffer.map(Math.abs)) < .00001; });
  });
  await check('partida e pedais também operam com botões e Espaço no botão focado', async () => {
    await page.locator('#ignition').click(); await page.locator('#starter').focus(); await page.keyboard.down('Space'); await page.waitForFunction(() => document.querySelector('#engineStatus').textContent === 'EM FUNCIONAMENTO'); await page.keyboard.up('Space');
    const button = page.locator('[data-hold="throttle"]'); const rect = await button.boundingBox();
    await page.mouse.move(rect.x + rect.width/2, rect.y + rect.height/2); await page.mouse.down(); await waitRPM(1800); await page.mouse.move(0,0); await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('[data-hold="throttle"]').getAttribute('aria-pressed') === 'false');
    await reset();
  });
  assert.deepEqual(report.errors, []); assert.deepEqual(report.httpErrors, []); assert.deepEqual(report.externalRequests, []);
  report.result = 'passed'; console.log(`${report.checks.length} verificações da demo passaram; sem escuta humana.`);
} catch (error) {
  report.result = 'failed'; report.failure = error.stack; await page.screenshot({ path: `${directory}/failure.png`, fullPage: true }); throw error;
} finally {
  await writeFile(`${directory}/report.json`, JSON.stringify(report, null, 2)); await browser.close();
}
