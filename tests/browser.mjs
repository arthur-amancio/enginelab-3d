import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const production = process.env.PRODUCTION === '1';
const baseURL = process.env.BASE_URL || 'http://localhost:3000';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
const page = await context.newPage();
const errors = [], external = [], badResponses = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('response', r => { if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`); });
// Recarregar com toda a rede externa bloqueada comprova que os recursos de execução são locais.
await context.route('**/*', route => { const url = new URL(route.request().url()); if (url.host !== new URL(baseURL).host) { external.push(url.href); return route.abort(); } return route.continue(); });
const results = [];
async function check(name, action) { await action(); results.push(name); console.log(`PASS ${name}`); }
await mkdir('test-results', { recursive: true });
try {
  await check('carga offline dos 211 componentes e WebGL', async () => {
    await page.goto(baseURL); await page.waitForFunction(() => document.querySelector('#loading').hidden, { timeout: 30000 });
    assert.match(await page.locator('#partCount').innerText(), /211/); assert.equal(await page.locator('#viewer canvas').count(), 1);
    assert.equal(external.length, 0); assert.equal(badResponses.length, 0);
    if (!production) assert.equal(await page.evaluate(() => window.__lab.model.records.length), 211);
  });
  await check('ignição e motor de partida pelo teclado', async () => {
    await page.keyboard.press('r'); await page.waitForFunction(() => document.querySelector('#ignition').getAttribute('aria-pressed') === 'true');
    assert.equal(await page.locator('#rpm').innerText(), '0');
    await page.keyboard.down('e'); await page.waitForFunction(() => document.querySelector('#engineStatus').textContent === 'EM FUNCIONAMENTO'); await page.keyboard.up('e');
    assert.equal(await page.locator('#audioBtn').innerText(), '≋ Som ativado');
    if (!production) { const state = await page.evaluate(() => ({ context: window.__lab.audio.ctx.state, rate: window.__lab.audio.ctx.sampleRate })); assert.equal(state.context, 'running'); assert.ok(state.rate > 0); }
  });
  await check('aceleração por botão e liberação de ponteiro', async () => {
    const pedal = page.locator('[data-hold="throttle"]'); await pedal.scrollIntoViewIfNeeded(); const box = await pedal.boundingBox();
    await page.mouse.move(box.x + box.width/2, box.y + box.height/2); await page.mouse.down();
    await page.waitForFunction(() => Number(document.querySelector('#rpm').textContent.replace(/\D/g, '')) > 1800);
    await page.mouse.move(2, 2); await page.mouse.up();
    if (!production) await page.waitForFunction(() => window.__lab.vehicle.getState().throttle === 0);
  });
  await check('câmbio manual com intertravamento e movimento do veículo', async () => {
    await page.locator('#gearUp').click(); assert.equal(await page.locator('#gearControl').innerText(), 'N');
    await page.keyboard.down('c'); await page.keyboard.press('ArrowUp'); await page.waitForFunction(() => document.querySelector('#gearControl').textContent === '1');
    // Solta a tecla para usar o pedal analógico na arrancada gradual.
    await page.locator('#clutch').evaluate(e => { e.value = '100'; }); await page.keyboard.up('c');
    await page.locator('#throttle').evaluate(e => { e.value = '60'; });
    for (const value of [90, 70, 50, 30, 10, 0]) { await page.locator('#clutch').evaluate((e, v) => { e.value = String(v); }, value); await page.waitForTimeout(200); }
    await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 5, { timeout: 15000 });
    await page.locator('#throttle').evaluate(e => { e.value = '0'; }); await page.locator('#clutch').evaluate(e => { e.value = '100'; }); await page.locator('#brake').evaluate(e => { e.value = '100'; });
    await page.waitForFunction(() => document.querySelector('#speed').textContent === '0', { timeout: 10000 });
    await page.locator('#brake').evaluate(e => { e.value = '0'; });
  });
  await check('som dinâmico com sinal real na Web Audio API', async () => {
    if (production) return;
    const result = await page.evaluate(() => ({ rpm: window.__lab.vehicle.getState().rpm, peak: Math.max(...Array.from(window.__lab.audio.waveform()).map(Math.abs)) }));
    assert.ok(result.rpm > 300); assert.ok(result.peak > 0.00001, `amplitude ${result.peak}`);
  });
  await check('câmera lenta independente, pausa e ângulo de 720 graus', async () => {
    await page.locator('[data-mode="education"]').click(); await page.waitForFunction(() => document.querySelectorAll('#cylinders>div').length === 4);
    await page.locator('#eduPlay').click();
    await page.locator('#phase').evaluate(e => { e.value = '470'; e.dispatchEvent(new Event('input')); });
    await page.waitForFunction(() => document.querySelector('#eduAngle').textContent === '470° / 720°');
    assert.match(await page.locator('#cylinders').innerText(), /Admissão/);
    if (!production) {
      await page.waitForFunction(() => window.__lab.vehicle.getState().isRunning);
      const angle = await page.evaluate(() => window.__lab.vehicle.getState().crankAngle);
      await page.waitForFunction(a => window.__lab.vehicle.getState().crankAngle !== a, angle);
      assert.equal(await page.evaluate(() => window.__lab.presentation.eduAngle), 470);
      assert.notEqual(await page.evaluate(() => window.__lab.vehicle.getState().crankAngle), angle);
      // Pistão e virabrequim são efetivamente transformados pela mesma fase didática.
      const kinematics = await page.evaluate(() => {
        const records = window.__lab.model.records;
        return { piston: records.find(r => r.data.id === 'piston_1').holder.matrix.elements[13], crank: records.find(r => r.data.id === 'crank').holder.matrix.elements[5] };
      });
      assert.ok(Math.abs(kinematics.piston) > .01); assert.ok(Math.abs(kinematics.crank - Math.cos(470 * Math.PI/180)) < 1e-6);
    }
    await page.screenshot({ path: 'test-results/education-desktop.png', fullPage: true });
  });
  await check('desmontagem original, busca e notas educacionais traduzidas', async () => {
    await page.locator('[data-mode="explore"]').click(); await page.locator('#search').fill('virabrequim');
    await page.locator('[data-part="crankshaft"]').click(); assert.match(await page.locator('#partDetail').innerText(), /Transforma o sobe e desce/);
    await page.locator('[data-explode="3"]').click();
    if (!production) { await page.waitForFunction(() => window.__lab.model.records.find(r => r.data.id === 'piston_1').holder.matrix.elements[13] > .15); }
    await page.screenshot({ path: 'test-results/explore-desktop.png', fullPage: true });
    await page.locator('#system').selectOption('cooling'); await page.locator('#search').fill(''); assert.ok(await page.locator('[data-part]').count() > 0);
  });
  await check('reinício e limpeza de entradas ao perder foco', async () => {
    await page.locator('#reset').click(); await page.waitForFunction(() => document.querySelector('#gearControl').textContent === 'N');
    assert.equal(await page.locator('#ignition').getAttribute('aria-pressed'), 'false');
    await page.keyboard.down(' '); await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await page.keyboard.up(' ');
    if (!production) { await page.waitForFunction(() => window.__lab.vehicle.getState().throttle === 0); }
  });
  await check('interface responsiva a 390, 768 e 1440 pixels', async () => {
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const mode of ['simulate', 'education', 'explore']) {
        await page.locator(`[data-mode="${mode}"]`).click();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}px ${mode}`);
        if (mode === 'simulate') await page.screenshot({ path: `test-results/simulate-${width}.png`, fullPage: true });
      }
    }
  });
  await check('guia, créditos, licenças e áudio desligado após reset', async () => {
    await page.locator('#creditsBtn').click(); assert.match(await page.locator('#credits').innerText(), /CC BY 4.0/); await page.keyboard.press('Escape');
    await page.locator('#helpBtn').click(); assert.match(await page.locator('#help').innerText(), /emb­?reagem|embreagem/); await page.keyboard.press('Escape');
    await page.locator('#reset').click(); assert.equal(await page.locator('#rpm').innerText(), '0');
  });
  await check('combustão ampliada: tempos, cilindros, pausa e sincronismo', async () => {
    await page.locator('#combustionBtn').click();
    assert.equal(await page.locator('#combustionLab').evaluate(e => e.open), true);
    await page.locator('#cycleSpeed').selectOption('140');
    assert.equal(await page.locator('#eduSpeed').inputValue(), '140');
    for (const [angle, expected] of [[30, 'Combustão'], [210, 'Escape'], [390, 'Admissão'], [570, 'Compressão']]) {
      await page.locator('#cyclePhase').evaluate((e, angle) => { e.value = String(angle); e.dispatchEvent(new Event('input')); }, angle);
      await page.waitForFunction(value => document.querySelector('#cycleDegrees').textContent === `${value}°`, angle);
      assert.match(await page.locator('#cycleTitle').innerText(), new RegExp(expected));
      assert.equal(await page.locator('#phase').inputValue(), String(angle));
    }
    await page.locator('#focusCylinder').selectOption({ value: '1' });
    await page.waitForFunction(() => document.querySelector('#cycleAngle').textContent.includes('CILINDRO 2'));
    const phase = await page.locator('#cyclePhase').inputValue();
    await page.keyboard.press('r'); // atalhos da simulação não atravessam o modal
    assert.equal(await page.locator('#ignition').getAttribute('aria-pressed'), 'false');
    await page.waitForTimeout(150); assert.equal(await page.locator('#cyclePhase').inputValue(), phase);
    await page.screenshot({ path: 'test-results/combustion-desktop.png' });
    await page.keyboard.press('Escape');
  });
  await check('dinamômetro nominal: comparação de torque e potência e seguimento de RPM', async () => {
    await page.locator('#dynoBtn').click();
    await page.locator('[data-probe="4000"]').click();
    await page.waitForFunction(() => document.querySelector('#dynoTorque').textContent.includes('195'));
    assert.equal(await page.locator('#dynoFollow').isChecked(), false);
    assert.match(await page.locator('#dynoPower').innerText(), /81,7/);
    await page.locator('[data-probe="5500"]').click();
    await page.waitForFunction(() => document.querySelector('#dynoTorque').textContent.includes('180'));
    assert.match(await page.locator('#dynoPower').innerText(), /103,7/);
    await page.screenshot({ path: 'test-results/dyno-desktop.png' });
    await page.locator('#dynoFollow').check();
    await page.waitForFunction(() => document.querySelector('#dynoRPM').textContent === '0 RPM');
    await page.keyboard.press('Escape');
  });
  await check('novos painéis cabem no celular e explicação das peças continua disponível', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [button, dialog] of [['combustionBtn', 'combustionLab'], ['dynoBtn', 'dynoLab']]) {
      await page.locator(`#${button}`).click();
      assert.equal(await page.locator(`#${dialog}`).evaluate(e => e.scrollWidth > e.clientWidth + 1), false);
      await page.screenshot({ path: `test-results/${dialog}-mobile.png` });
      await page.keyboard.press('Escape');
    }
    await page.locator('[data-mode="explore"]').click();
    await page.locator('#system').selectOption('all'); await page.locator('#search').fill('virabrequim');
    await page.locator('[data-part="crankshaft"]').click();
    assert.match(await page.locator('#partDetail').innerText(), /O que faz[\s\S]*Onde fica[\s\S]*Quando falha/);
  });
  await check('vistas da câmera, raio X, aproximação e qualidade gráfica', async () => {
    const camera = page.locator('#cameraView');
    await camera.selectOption('top');
    if (!production) {
      await page.waitForFunction(() => window.__lab.model.controls.getPolarAngle() < .1);
    }
    await camera.selectOption('inside');
    assert.equal(await page.locator('#xray').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#explode').inputValue(), '0');
    await page.locator('#xray').click();
    assert.equal(await camera.inputValue(), 'side');
    let overviewDistance = 0;
    if (!production) {
      await page.waitForFunction(() => Math.abs(window.__lab.model.controls.getPolarAngle() - 1.49) < .03);
      overviewDistance = await page.evaluate(() => window.__lab.model.controls.getDistance());
    }
    await page.locator('#focusPart').click();
    if (!production) {
      await page.waitForFunction(before => {
        const { model } = window.__lab;
        return model.controls.getDistance() < before && model.records.some(record =>
          record.data.group === 'crankshaft' && record.material.opacity === 1) &&
          model.records.some(record => record.data.group !== 'crankshaft' && record.material.opacity === .035);
      }, overviewDistance);
    }
    await page.locator('#visualQuality').selectOption('light');
    if (!production) assert.equal(await page.evaluate(() => window.__lab.model.scene.environment), null);
    await page.locator('#visualQuality').selectOption('studio');
    await page.locator('#home').click();
    assert.equal(await camera.inputValue(), 'overview');
  });
  assert.deepEqual(errors, []); assert.deepEqual(external, []); assert.deepEqual(badResponses, []);
  console.log(`\n${results.length} testes de navegador passaram (${production ? 'produção' : 'desenvolvimento'}). Rede externa bloqueada; sem erros JavaScript/HTTP.`);
} catch (error) {
  await page.screenshot({ path: 'test-results/failure.png', fullPage: true });
  console.error('Console:', errors, 'HTTP:', badResponses, 'External:', external); throw error;
} finally { await browser.close(); }
