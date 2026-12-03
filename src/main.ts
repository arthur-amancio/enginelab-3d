import './style.css';
import { Vehicle } from './core/Vehicle';
import { profiles, strokeOf } from './profiles';
import { LabSession } from './core/LabSession';
import { v12Parts as diagramParts } from './atlas/DetailedV12.js';
import { LabAudio } from './audio/LabAudio';
import { AtlasRenderer, atlas, names, notes, regions } from './atlas/AtlasRenderer';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const icon = (name: string) => ({ cube: '◇', sound: '≋', rotate: '⟲', expand: '⛶', power: '⏻', play: '▷', arrow: '↗' }[name] || name);
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
<header class="topbar"><a class="brand" href="./" aria-label="EngineLab 3D início"><span class="brand-mark">E<span>↗</span></span><span>EngineLab <em>3D</em><small>LABORATÓRIO INTERATIVO</small></span></a><div class="header-meta"><span class="status-dot"></span> FEIRA DE CIÊNCIAS <span class="date">04 DEZ 2026</span></div><button id="helpBtn" class="quiet" aria-label="Abrir guia e controles">? <span>Guia rápido</span></button></header>
<main>
<section class="intro"><div><div class="eyebrow">ENGENHARIA EM MOVIMENTO <span> / 01</span></div><h1>Por dentro de um motor.</h1><p>Explore cada peça. Entenda cada ciclo. Assuma o controle.</p></div><div class="profile-picker"><label for="engineSelect">MOTOR · TROCA COM IGNIÇÃO DESLIGADA<select id="engineSelect" aria-describedby="profileDescription" disabled><option value="atlas-i4">I4 Atlas 2.0 · modelo detalhado</option><option value="v12-60">★ V12 6,75 · montagem detalhada</option></select></label><span id="profileDescription">Atlas original · 4 cilindros · modelo detalhado</span></div></section>
<nav class="tabs" aria-label="Modos do laboratório"><button data-mode="simulate" aria-pressed="true"><span>01</span> Simular</button><button data-mode="education" aria-pressed="false"><span>02</span> Ciclo em câmera lenta</button><button data-mode="explore" aria-pressed="false"><span>03</span> Explorar peças</button><div class="local-badge">◉ EXECUÇÃO LOCAL</div></nav>
<div class="workspace">
<section class="viewer-card" aria-label="Visualização do motor">
<div class="viewer-heading"><span><i class="status-dot"></i> <b id="viewTitle">BANCADA DE SIMULAÇÃO</b></span><span class="mono" id="profileMeta">I4 · DOHC · 1–3–4–2</span></div>
<div id="viewer"><div id="loading" class="loading"><span class="loader"></span> Carregando modelo original…</div></div>
<div class="viewer-tools"><button id="xray" aria-pressed="false" title="Raio X (X)">◇ Raio X</button><button id="home" title="Centralizar câmera">${icon('rotate')} Centralizar</button><button id="fullscreen" title="Tela cheia">${icon('expand')}</button></div>
<div id="angleBadge" class="angle-badge">MODELO ORIGINAL · ENGINE ATLAS</div>
<div class="viewer-foot"><span>↔ Arraste para girar <span>·</span> Role para aproximar</span><span id="partCount">211 peças</span></div>
</section>
<aside class="side-panel">
<section id="simulationPanel" class="panel"><div class="panel-label">TELEMETRIA <span id="engineStatus" class="engine-status">DESLIGADO</span></div>
<div class="rpm-wrap"><div class="rpm-scale"><span>0</span><span>2</span><span>4</span><span id="rpmMax">6.5</span></div><div class="rpm-track" id="rpmTrack"><div id="rpmFill"></div></div><div class="rpm-readout"><strong id="rpm">0</strong><span>RPM <small>ROTAÇÕES / MIN</small></span></div></div>
<div class="metrics"><div><span>VELOCIDADE</span><strong id="speed">0</strong><small>km/h</small></div><div class="gear-metric"><span>MARCHA</span><strong id="gear">N</strong><small id="gearHint">ponto morto</small></div></div>
<div class="wave-heading"><span>ASSINATURA SONORA</span><span id="audioStatus">SOM INATIVO</span></div><canvas id="wave" width="600" height="100" aria-label="Forma de onda do som sintetizado"></canvas>
<div class="audio-control"><button id="audioBtn" class="quiet">≋ Ativar som</button><input id="volume" type="range" min="0" max="100" value="35" aria-label="Volume do motor"></div>
<div class="info-box"><span>i</span><p id="instruction">Ligue a ignição e segure o motor de partida para começar.</p></div></section>
<section id="educationPanel" class="panel" hidden><div class="panel-label">OS QUATRO TEMPOS <span class="tag">DIDÁTICO</span></div><h2>Da faísca ao movimento.</h2><p class="muted">O virabrequim dá duas voltas; os comandos de válvulas, uma. Ordem de ignição: <b id="firingOrder">1–3–4–2</b>.</p><div id="bankLegend" hidden></div><div id="cylinders" class="cylinders"></div><div class="education-actions"><button id="eduPlay" class="accent" aria-pressed="true">Ⅱ Pausar ciclo</button><label>Velocidade <select id="eduSpeed"><option value="35">0,5×</option><option value="70" selected>1× · 70°/s</option><option value="140">2×</option></select></label></div><label class="range-label">Ângulo do virabrequim <output id="eduAngle">0° / 720°</output><input id="phase" type="range" min="0" max="719" value="0" aria-label="Ângulo didático do virabrequim"></label><p class="independent">◷ Relógio didático independente. A física, a telemetria e o som continuam em tempo real.</p><div class="stroke-legend"><span>● Admissão</span><span>● Compressão</span><span>● Combustão</span><span>● Escape</span></div></section>
<section id="explorePanel" class="panel" hidden><div class="panel-label">ANATOMIA DO MOTOR <span id="groupsTag" class="tag">58 GRUPOS</span></div><h2>Uma peça, uma função.</h2><label class="search"><span>⌕</span><input id="search" type="search" placeholder="Buscar uma peça…" aria-label="Buscar peça"></label><select id="system" aria-label="Filtrar sistema"><option value="all">Todos os sistemas</option></select><div id="parts" class="parts" aria-label="Lista de peças"></div><article id="partDetail" class="part-detail"><span class="eyebrow">SELECIONE UMA PEÇA</span><p>Clique no modelo ou escolha na lista para conhecer a função, localização e possíveis falhas.</p></article></section>
</aside>
</div>
<section class="disassembly"><div><span class="control-icon">${icon('cube')}</span><div><b>Desmontagem</b><small>Explore o motor camada por camada</small></div></div><div class="explode-options" role="group" aria-label="Estágios de desmontagem"><button data-explode="0" aria-pressed="true">Montado</button><button data-explode="1" aria-pressed="false">Sem tampas</button><button data-explode="2" aria-pressed="false">Sem cabeçote</button><button data-explode="3" aria-pressed="false">Todas as peças</button></div><input id="explode" type="range" min="0" max="3" step="0.01" value="0" aria-label="Nível de desmontagem"></section>
<section class="control-deck" aria-label="Controles da simulação"><div class="startup"><button id="ignition" aria-pressed="false"><span class="power-icon">⏻</span><b>Ignição</b><kbd>R</kbd></button><button id="starter" data-hold="starter"><span>↻</span><b>Partida</b><kbd>E</kbd></button></div><div class="pedals"><div class="pedal"><button data-hold="clutch"><span class="pedal-bars">▥</span><b>Embreagem</b><kbd>C</kbd></button><input id="clutch" type="range" min="0" max="100" value="0" aria-label="Pedal da embreagem"><small>PRESSIONAR = DESACOPLAR</small></div><div class="pedal"><button data-hold="brake"><span class="pedal-bars">▥</span><b>Freio</b><kbd>B</kbd></button><input id="brake" type="range" min="0" max="100" value="0" aria-label="Pedal do freio"><small>0 — 100%</small></div><div class="pedal throttle"><button data-hold="throttle"><span class="pedal-bars">▥</span><b>Acelerador</b><kbd>ESPAÇO</kbd></button><input id="throttle" type="range" min="0" max="100" value="0" aria-label="Pedal do acelerador"><small>0 — 100%</small></div></div><div class="gearbox"><span class="panel-label">CÂMBIO MANUAL</span><div><button id="gearDown" aria-label="Reduzir marcha">− <kbd>↓</kbd></button><b id="gearControl">N</b><button id="gearUp" aria-label="Subir marcha">+ <kbd>↑</kbd></button></div><small>Pressione a embreagem para trocar</small></div></section>
<div class="under-controls"><p><span class="status-dot"></span> <span id="feedback" role="status">Pronto para explorar. Comece pela ignição.</span></p><button id="reset" class="quiet">${icon('rotate')} Reiniciar bancada</button></div>
<footer><span>ENGINELAB 3D <span class="muted">/</span> CIÊNCIA QUE VOCÊ PODE EXPLORAR</span><button id="creditsBtn" class="quiet">Código aberto & créditos ↗</button></footer>
</main>
<dialog id="help"><button class="close" data-close aria-label="Fechar">×</button><div class="eyebrow">SEU PRIMEIRO EXPERIMENTO</div><h2>Vamos ligar o motor?</h2><ol><li>Pressione <kbd>R</kbd> para ligar a ignição.</li><li>Segure <kbd>E</kbd> até o motor pegar. O áudio é ativado após sua interação.</li><li>Segure <kbd>C</kbd> e pressione <kbd>↑</kbd> para engatar a primeira.</li><li>Acelere com <kbd>Espaço</kbd> e solte a embreagem gradualmente pelo controle deslizante. Soltar tudo de uma vez pode apagar o motor.</li><li>Use <kbd>B</kbd> para frear. Pressione a embreagem ao parar.</li></ol><p>Os botões dos pedais e da partida funcionam enquanto pressionados. Os controles deslizantes mantêm o valor escolhido. Use <kbd>X</kbd> para raio X; <kbd>1</kbd>, <kbd>2</kbd>, <kbd>3</kbd> para os modos.</p><p>Em câmera lenta, o ciclo funciona até com o motor desligado. O áudio e os números sempre representam a simulação normal.</p><button class="accent" data-close>Entendi, vamos experimentar ↗</button></dialog>
<dialog id="credits"><button class="close" data-close aria-label="Fechar">×</button><div class="eyebrow">CONSTRUÍDO COM CÓDIGO ABERTO</div><h2>Créditos & licenças</h2><p><a href="https://github.com/SampleSize1/Engine-Atlas" target="_blank" rel="noreferrer">Engine Atlas · SampleSize_1</a><br>Modelo 3D original preservado, dados de peças, tradução e cinemática. Código MIT; <b>engine.glb © SampleSize_1 · CC BY 4.0</b>. Transformações e destaques são aplicados apenas na visualização.</p><p><a href="https://github.com/VinZu17/Engine-Sound-Simulator" target="_blank" rel="noreferrer">Engine Sound Simulator · VinZu17</a><br>Física automotiva, transmissão e síntese sonora adaptadas. Licença MIT.</p><p>V12 detalhado: hrlpavan/hrl-v12-engine, MIT © Pavan Kumar Sadashiv. Geometria procedural adaptada, sem logotipos; animação e desmontagem por conjuntos. Áudio gerado com ange-yaghi/engine-sim e Vangardo/engine-sim-unity-audio, MIT; não são gravações nem réplicas acústicas de marcas. Veja fontes e alterações no documento de créditos incluído no ZIP.</p><p>Three.js · MIT. Este é um modelo educacional genérico; torque e som são aproximações. O MVP não reproduz a termodinâmica real nem serve para diagnóstico automotivo.</p><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">Licença do modelo CC BY 4.0 ↗</a></dialog>`;

const session = new LabSession();
let vehicle = session.vehicle;
const audio = new LabAudio();
const presentation = { mode: 'simulate', explode: 0, xray: false, eduAngle: 0, eduPlaying: true, eduSpeed: 70 };
const held = { throttle: new Set<string>(), brake: new Set<string>(), clutch: new Set<string>(), starter: new Set<string>() };
type Pedal = keyof typeof held;
let model: AtlasRenderer;
let lastNow = 0, uiTime = 0;
let audioEnabled = false;
const feedback = (text: string) => { $('feedback').textContent = text; };
async function enableAudio() {
  try { await audio.enable(); audioEnabled = true; $('audioBtn').textContent = '≋ Som ativado'; }
  catch { feedback('Não foi possível ativar o áudio. A simulação continua; tente o botão Ativar som.'); }
}
function setMode(mode: string) {
  presentation.mode = mode;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-mode]')) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  $('simulationPanel').hidden = mode === 'explore'; $('educationPanel').hidden = mode !== 'education'; $('explorePanel').hidden = mode !== 'explore';
  // Em educação, a telemetria continua visível em um painel compacto.
  $('simulationPanel').classList.toggle('compact', mode === 'education');
  $('viewTitle').textContent = mode === 'education' ? 'O CICLO DE QUATRO TEMPOS' : mode === 'explore' ? 'EXPLORAÇÃO DAS PEÇAS' : 'BANCADA DE SIMULAÇÃO';
  if (mode === 'education') { presentation.xray = true; $('xray').setAttribute('aria-pressed', 'true'); }
  feedback(mode === 'education' ? 'Ciclo em câmera lenta. Física e som continuam em tempo real.' : mode === 'explore' ? 'Selecione uma peça ou use a desmontagem para enxergar por dentro.' : 'Use os pedais para controlar a simulação.');
}
function explode(level: number) {
  presentation.explode = level; $<HTMLInputElement>('explode').value = String(level);
  document.querySelectorAll<HTMLButtonElement>('[data-explode]').forEach(b => b.setAttribute('aria-pressed', String(Math.abs(Number(b.dataset.explode) - level) < 0.05)));
}
function selectPart(group: string) {
  if(session.profile.detail==='hrl'){
    const part=diagramParts[group as keyof typeof diagramParts];if(!part)return;
    model.select(group);$('partDetail').innerHTML=`<span class="eyebrow">MONTAGEM DETALHADA · HRL / MIT</span><h3>${part.name}</h3><p>${part.does}</p><p>Geometria procedural detalhada reutilizada do HRL. Separação por conjuntos; animação cinemática educativa, sem certificação de fabricante.</p>`;
    if(presentation.mode!=='explore')setMode('explore');return;
  }
  model.select(group); const groupData = atlas.groups[group as keyof typeof atlas.groups];
  const data = notes[group];
  $('partDetail').innerHTML = `<span class="eyebrow">${regions[groupData.region] || 'COMPONENTE'}</span><h3>${names[group]?.[1] || groupData.tech}</h3>${data ? `<dl><dt>O que faz</dt><dd>${data.does}</dd><dt>Onde fica</dt><dd>${data.where}</dd><dt>Quando falha</dt><dd>${data.fails}</dd></dl>` : ''}`;
  document.querySelectorAll<HTMLButtonElement>('[data-part]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.part === group)));
  if (presentation.mode !== 'explore') setMode('explore');
  const layer = Math.max(...atlas.bones.filter(b => b.group === group).map(b => b.layer));
  if (presentation.explode < layer) explode(layer);
}
function renderParts() {
  const query = $<HTMLInputElement>('search').value.toLocaleLowerCase('pt-BR');
  const region = $<HTMLSelectElement>('system').value;
  if(session.profile.detail==='hrl'){
    $('parts').innerHTML=Object.entries(diagramParts).filter(([id,p])=>p.name.toLocaleLowerCase('pt-BR').includes(query)&&(region==='all'||(p.region===region))).map(([id,p])=>`<button data-part="${id}"><span>${p.name}</span><span>↗</span></button>`).join('')||'<p>Nenhuma peça encontrada.</p>';return;
  }
  const entries = Object.entries(atlas.groups).filter(([id, g]) => (region === 'all' || g.region === region) && `${names[id]?.join(' ')} ${id}`.toLocaleLowerCase('pt-BR').includes(query));
  $('parts').innerHTML = entries.map(([id]) => `<button data-part="${id}" aria-pressed="false"><span>${names[id]?.[1] || id}</span><span>↗</span></button>`).join('') || '<p class="muted">Nenhuma peça encontrada.</p>';
}
$('system').innerHTML += Object.entries(regions).map(([id, label]) => `<option value="${id}">${label}</option>`).join('');
renderParts();
$('engineSelect').addEventListener('change',()=>{
  const select=$<HTMLSelectElement>('engineSelect');
  if(!session.select(select.value)){select.value=session.profile.id;feedback('Pare o veículo, espere RPM zero, selecione neutro e desligue a ignição para trocar de motor.');return;}
  releaseAll();vehicle=session.vehicle;audio.selectProfile(session.profile);model.setProfile(session.profile);
  explode(0);presentation.xray=false;presentation.eduAngle=0;$('xray').setAttribute('aria-pressed','false');
  document.querySelector('#app')!.setAttribute('data-cylinders',String(session.profile.cylinders));
  $('profileMeta').textContent=`${session.profile.layout==='v60'?'V12 · 60°':session.profile.layout==='v90'?'V8 · CROSS-PLANE':'I4 · ATLAS'} · ${session.profile.firingOrder.join('–')}`;
  $('firingOrder').textContent=session.profile.firingOrder.join('–');
  $('profileDescription').textContent=session.profile.detail==='atlas'?'Atlas original · 4 cilindros · modelo detalhado':'HRL detalhado · V12 60° · 48 válvulas';
  document.querySelector('.disassembly b')!.textContent=session.profile.detail==='atlas'?'Desmontagem':'Desmontagem por conjuntos';
  document.querySelectorAll('[data-explode]').forEach((b,i)=>{b.textContent=(session.profile.detail==='atlas'?['Montado','Sem tampas','Sem cabeçote','Todas as peças']:['Montado','Conjuntos externos','Cabeçotes','Conjuntos separados'])[i];});
  $('rpmMax').textContent=(session.profile.redline/1000).toLocaleString('pt-BR');
  $('groupsTag').textContent=session.profile.detail==='atlas'?'58 GRUPOS':'13 CONJUNTOS';
  $('partCount').textContent=session.profile.detail==='atlas'?'211 peças originais':'12 cilindros · 48 válvulas';
  $('system').innerHTML=session.profile.detail==='atlas'?'<option value="all">Todos os sistemas</option>'+Object.entries(regions).map(([id,label])=>`<option value="${id}">${label}</option>`).join(''):'<option value="all">Todos os componentes</option><option value="bottom">Bloco, mecânica e lubrificação</option><option value="top">Cabeçotes, válvulas e admissão</option><option value="side">Escape, turbos e recirculação</option><option value="front">Correias e acessórios</option>';
  $<HTMLInputElement>('search').value='';$('partDetail').innerHTML='<p>Selecione uma peça deste motor para conhecer sua função.</p>';renderParts();
  setMode(presentation.mode);feedback(`Selecionado: ${session.profile.name}. Áudio gerado com Engine Simulator; perfil anterior parado e silenciado.`);
});
$('parts').addEventListener('click', e => { const id = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-part]')?.dataset.part; if (id) selectPart(id); });
$('search').addEventListener('input', renderParts);
$('system').addEventListener('change', () => { model.filter($<HTMLSelectElement>('system').value); renderParts(); });
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode!));
document.querySelectorAll<HTMLButtonElement>('[data-explode]').forEach(b => b.onclick = () => explode(Number(b.dataset.explode)));
$('explode').addEventListener('input', e => explode(Number((e.target as HTMLInputElement).value)));
$('xray').onclick = () => { presentation.xray = !presentation.xray; $('xray').setAttribute('aria-pressed', String(presentation.xray)); };
$('home').onclick = () => model.home(presentation.explode);
$('fullscreen').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { feedback('Tela cheia indisponível neste navegador.'); } };
$('ignition').onclick = () => { vehicle.toggleIgnition(); void enableAudio(); };
$('audioBtn').onclick = () => void enableAudio();
$('volume').addEventListener('input', () => { audio.volume = Number($<HTMLInputElement>('volume').value) / 100; });
function shift(dir: number) {
  vehicle.drivetrain.setClutch(pedal('clutch'));
  if (!vehicle.drivetrain.shift(dir)) feedback('Para trocar de marcha, pressione a embreagem. Limites: N a 6ª.');
  else feedback(`Marcha ${vehicle.getState().gear || 'neutra'} engatada. Solte a embreagem gradualmente e acelere.`);
}
$('gearUp').onclick = () => shift(1); $('gearDown').onclick = () => shift(-1);
$('reset').onclick = () => { releaseAll(); vehicle.reset(); explode(0); presentation.xray = false; $('xray').setAttribute('aria-pressed', 'false'); model.select(''); model.filter('all'); $<HTMLSelectElement>('system').value = 'all'; renderParts(); presentation.eduAngle = 0; setMode('simulate'); feedback('Bancada reiniciada. Ligue a ignição para começar.'); };
$('eduPlay').onclick = () => { presentation.eduPlaying = !presentation.eduPlaying; $('eduPlay').textContent = presentation.eduPlaying ? 'Ⅱ Pausar ciclo' : '▷ Reproduzir ciclo'; $('eduPlay').setAttribute('aria-pressed', String(presentation.eduPlaying)); };
$('eduSpeed').addEventListener('change', () => { presentation.eduSpeed = Number($<HTMLSelectElement>('eduSpeed').value); });
$('phase').addEventListener('input', () => { presentation.eduAngle = Number($<HTMLInputElement>('phase').value); if (presentation.eduPlaying) $('eduPlay').click(); });
for (const [button, dialog] of [['helpBtn', 'help'], ['creditsBtn', 'credits']]) $(button).onclick = () => $<HTMLDialogElement>(dialog).showModal();
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b => b.onclick = () => (b.closest('dialog') as HTMLDialogElement).close());
function pedal(key: 'throttle' | 'brake' | 'clutch') { return held[key].size ? 1 : Number($<HTMLInputElement>(key).value) / 100; }
function releaseAll() {
  Object.values(held).forEach(set => set.clear());
  for (const p of ['throttle', 'brake', 'clutch']) $<HTMLInputElement>(p).value = '0';
  document.querySelectorAll('[data-hold]').forEach(b => b.classList.remove('held'));
  vehicle.setStarter(false);
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-hold]')) {
  const key = button.dataset.hold as Pedal;
  button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture(e.pointerId); held[key].add(`pointer-${e.pointerId}`); button.classList.add('held'); if (key === 'starter') void enableAudio(); });
  const release = (e: PointerEvent) => { held[key].delete(`pointer-${e.pointerId}`); button.classList.toggle('held', held[key].size > 0); };
  button.addEventListener('pointerup', release); button.addEventListener('pointercancel', release); button.addEventListener('lostpointercapture', release);
  // Enter e Espaço mantêm o botão pressionado quando ele tem foco pelo teclado.
  button.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); held[key].add('focus-keyboard'); if (key === 'starter') void enableAudio(); } });
  button.addEventListener('keyup', e => { if (e.code === 'Enter' || e.code === 'Space') held[key].delete('focus-keyboard'); });
  button.addEventListener('blur', () => held[key].delete('focus-keyboard'));
}
const keys: Record<string, Pedal> = { Space: 'throttle', KeyB: 'brake', KeyC: 'clutch', KeyE: 'starter' };
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if ($<HTMLDialogElement>('help').open || $<HTMLDialogElement>('credits').open) return;
  const target = e.target as HTMLElement;
  // Busca mantém a digitação; sliders continuam com ←/→ e Tab. Atalhos funcionam após ajustar pedais/volume.
  if (e.defaultPrevented || target.isContentEditable || target.matches('input:not([type=range]), textarea')) return;
  if (target.matches('select') && ['ArrowUp', 'ArrowDown', 'Space', 'Home', 'End'].includes(e.code)) return;
  // Espaço e Enter preservam o acionamento nativo do botão em foco.
  if (e.code === 'Space' && target.closest('button, a')) return;
  if (['KeyR', 'KeyX', 'Digit1', 'Digit2', 'Digit3'].includes(e.code)) e.preventDefault();
  if (e.code in keys) { e.preventDefault(); held[keys[e.code]].add('keyboard'); if (e.code === 'KeyE' && !e.repeat) void enableAudio(); }
  if (e.repeat) return;
  if (e.code === 'KeyR') $('ignition').click();
  if (e.code === 'KeyX') $('xray').click();
  if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); shift(e.code === 'ArrowUp' ? 1 : -1); }
  if (e.code === 'Digit1') setMode('simulate'); if (e.code === 'Digit2') setMode('education'); if (e.code === 'Digit3') setMode('explore');
});
window.addEventListener('keyup', e => { if (e.code in keys) held[keys[e.code]].delete('keyboard'); });
window.addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => { releaseAll(); lastNow = 0; if (document.hidden) void audio.suspend(); else if (audioEnabled) void enableAudio(); });
const strokeNames: Record<string, string> = { power: 'Combustão', exhaust: 'Escape', intake: 'Admissão', compression: 'Compressão' };
const wave = $<HTMLCanvasElement>('wave'), ctx = wave.getContext('2d')!;
function drawWave() {
  ctx.clearRect(0, 0, wave.width, wave.height); ctx.strokeStyle = '#273630'; ctx.lineWidth = 1;
  for (let x = 0; x < 600; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 100); ctx.stroke(); }
  ctx.beginPath(); ctx.strokeStyle = '#b5ef6b'; ctx.lineWidth = 2;
  const data = audio.waveform();
  data.forEach((v, i) => { const x = i / (data.length - 1) * 600, y = 50 + Math.max(-1, Math.min(1, v * 2)) * 42; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.stroke();
}
function updateUI(angle: number) {
  const s = vehicle.getState();
  $<HTMLSelectElement>('engineSelect').disabled=!session.canSelect()||!model.loaded;
  $('bankLegend').hidden=session.profile.detail==='atlas';
  $('bankLegend').innerHTML=`<b>● A · ${session.profile.cylinders/2} cilindros</b><b>● B · ${session.profile.cylinders/2} cilindros</b>`;
  $('rpm').textContent = Math.round(s.rpm).toLocaleString('pt-BR'); $('speed').textContent = String(Math.round(s.vehicleSpeed));
  $('gear').textContent = $('gearControl').textContent = String(s.gear || 'N'); $('gearHint').textContent = s.gear ? `${s.gear}ª marcha` : 'ponto morto';
  $('rpmFill').style.width = `${Math.min(100, s.rpm / session.profile.redline * 100)}%`; $('rpmTrack').classList.toggle('redline', s.rpm >= session.profile.redline * .94);
  $('engineStatus').textContent = s.isRunning ? 'EM FUNCIONAMENTO' : s.isStarterEngaged ? 'DANDO PARTIDA' : s.ignitionOn ? 'IGNIÇÃO LIGADA' : 'DESLIGADO';
  $('engineStatus').classList.toggle('on', s.isRunning); $('ignition').setAttribute('aria-pressed', String(s.ignitionOn));
  $('instruction').textContent = s.isRunning ? s.gear === 0 ? 'Motor em ponto morto. Pressione a embreagem e engate a primeira marcha.' : 'Acelere e solte a embreagem aos poucos. Ao parar, pressione a embreagem.' : s.ignitionOn ? 'Segure a partida (E). Use ponto morto ou pressione a embreagem.' : 'Ligue a ignição (R) e segure o motor de partida (E) para começar.';
  $('audioStatus').textContent = audioEnabled ? audio.volume ? 'ÁUDIO ENGINE SIM' : 'SEM VOLUME' : 'SOM INATIVO';
  document.querySelectorAll<HTMLButtonElement>('[data-hold]').forEach(b => { const key = b.dataset.hold as Pedal; const pressed = key === 'starter' ? s.isStarterEngaged : s[key] > 0; b.classList.toggle('held', pressed); b.setAttribute('aria-pressed', String(pressed)); });
  $('angleBadge').textContent = presentation.mode === 'education' ? `RELÓGIO DIDÁTICO · ${Math.floor(angle)}° / 720°` : `${session.profile.detail==='atlas'?'ATLAS DETALHADO':'HRL V12 DETALHADO'} · FASE ${Math.floor(angle)}°`;
  if (presentation.mode === 'education') {
    const indices=Array.from({length:session.profile.cylinders},(_,i)=>i);
    const banked=session.profile.detail==='hrl';
    $('cylinders').classList.toggle('banked',banked);$('cylinders').style.setProperty('--bank-count',String(session.profile.cylinders/2));
    const short:Record<string,string>={power:'Comb.',exhaust:'Escape',intake:'Adm.',compression:'Comp.'};
    $('cylinders').innerHTML=indices.map(i=>{const st=strokeOf(session.profile,i,angle);return `<div data-stroke="${st}" data-cylinder="${i+1}" data-bank="${i<6?'A':'B'}" aria-label="Cilindro ${i+1}, ${strokeNames[st]}"><b>${i+1}</b><span>${banked?`${i<6?'A':'B'}${i%6+1}`:`CILINDRO ${i+1}`}</span><strong title="${strokeNames[st]}">${banked?short[st]:strokeNames[st]}</strong></div>`;}).join('');
    $('eduAngle').textContent = `${Math.floor(angle)}° / 720°`; $<HTMLInputElement>('phase').value = String(Math.floor(angle));
  }
  drawWave();
}
function frame(now: number) {
  const dt = lastNow ? Math.min((now - lastNow) / 1000, 0.05) : 0; lastNow = now;
  if (!document.hidden) {
    vehicle.drivetrain.setClutch(pedal('clutch')); vehicle.setStarter(held.starter.size > 0);
    vehicle.step(dt, pedal('throttle'), pedal('brake'));
    const s = vehicle.getState();
    if (presentation.mode === 'education' && presentation.eduPlaying) presentation.eduAngle = (presentation.eduAngle + dt * presentation.eduSpeed) % 720;
    const angle = presentation.mode === 'education' ? presentation.eduAngle : s.crankAngle * 180 / Math.PI;
    model.update(dt, angle, presentation.explode, presentation.xray, presentation.mode === 'education' || (s.isRunning && presentation.xray));
    audio.update(s, vehicle.drivetrain.getGearRatio());
    uiTime += dt; if (uiTime > 0.05) { updateUI(angle); uiTime = 0; }
  }
  requestAnimationFrame(frame);
}
try {
  model = new AtlasRenderer($('viewer'), selectPart);
  model.load().then(() => { $('loading').hidden = true; $('partCount').textContent = `${model.records.length} peças originais`; feedback('Modelo carregado. Ligue a ignição ou explore o ciclo em câmera lenta.'); }).catch((error: unknown) => { console.error('Falha ao carregar o modelo Atlas:', error); $('loading').innerHTML = 'Não foi possível carregar o modelo. Reinicie o servidor local e recarregue a página.'; });
  requestAnimationFrame(frame);
} catch { $('loading').textContent = 'WebGL indisponível. Ative a aceleração gráfica e tente Chrome ou Edge atualizado.'; }
// Instrumentação somente no servidor de desenvolvimento, para testes de integração repetíveis.
if (import.meta.env.DEV) Object.assign(window, { __lab: { get vehicle(){return vehicle;}, audio, presentation, session, get model() { return model; } } });
