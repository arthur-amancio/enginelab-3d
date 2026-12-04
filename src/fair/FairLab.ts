import { engineConfig } from '../config';
import { atlas } from '../atlas/AtlasRenderer';
import type { AtlasRenderer } from '../atlas/AtlasRenderer';
import type { SimulationState } from '../core/types';
import { nominalTorque, powerKW } from './curves';

type Presentation = { eduAngle: number; eduPlaying: boolean; eduSpeed: number };
const titles: Record<string, string> = { intake: 'Admissão', compression: 'Compressão', power: 'Combustão e expansão', exhaust: 'Escape' };
const colors: Record<string, string> = { intake: '#66c9ed', compression: '#b194ff', power: '#ffa357', exhaust: '#9eacba' };
const descriptions: Record<string, string> = {
  intake: 'O pistão desce e a válvula de admissão permite a entrada de ar e combustível.',
  compression: 'O pistão sobe, comprimindo a mistura. As válvulas ficam fechadas durante a maior parte deste tempo.',
  power: 'A faísca inicia a combustão perto do ponto mais alto. A expansão dos gases empurra o pistão e movimenta o virabrequim.',
  exhaust: 'O pistão sobe e empurra os gases queimados para fora pela válvula de escape.',
};

/** Recursos locais para a feira, inspirados nas funções documentadas do Atlas e Engine Simulator. */
export class FairLab {
  private cylinder = 0;
  private follow = true;
  private inspectedRPM = 4000;
  private cycle: HTMLDialogElement;
  private dyno: HTMLDialogElement;
  constructor(private presentation: Presentation, private getModel: () => AtlasRenderer, openEducation: () => void, release: () => void) {
    document.querySelector('.local-badge')!.insertAdjacentHTML('beforebegin', '<button id="combustionBtn">Combustão ampliada</button><button id="dynoBtn">Dinamômetro</button>');
    document.body.insertAdjacentHTML('beforeend', `
      <dialog id="combustionLab" class="fair-dialog" aria-labelledby="combustionTitle">
        <button class="close" data-fair-close aria-label="Fechar combustão ampliada">×</button>
        <div class="eyebrow">DA MISTURA AO MOVIMENTO</div><h2 id="combustionTitle">Por dentro do cilindro.</h2>
        <p class="muted">Corte esquemático sincronizado com o modelo 3D. Duas voltas do virabrequim completam os quatro tempos.</p>
        <div class="fair-toolbar"><label>Cilindro <select id="focusCylinder">${[1, 2, 3, 4].map(n => `<option value="${n - 1}">${n}</option>`).join('')}</select></label><button id="cyclePause">Pausar ciclo</button><label>Velocidade <select id="cycleSpeed"><option value="35">0,5×</option><option value="70">1×</option><option value="140">2×</option></select></label></div>
        <div class="cycle-layout"><svg id="cycleCut" viewBox="0 0 440 370" role="img" aria-label="Corte animado com pistão, válvulas e virabrequim"></svg><article><div class="eyebrow" id="cycleAngle"></div><h3 id="cycleTitle"></h3><p id="cycleDescription"></p><p id="valveStatus" class="muted"></p><p class="muted">Ordem de ignição: <b>1 → 3 → 4 → 2</b>. As cores identificam os tempos; não representam temperatura medida.</p><div id="cycleSequence" class="fair-sequence"></div></article></div>
        <label class="range-label">Explorar o ciclo <output id="cycleDegrees"></output><input id="cyclePhase" type="range" min="0" max="719" value="0" aria-label="Ângulo do corte do cilindro"></label>
        <p class="muted fair-note">O desenho amplia folgas e movimentos para facilitar a leitura. Abertura das válvulas e posição do pistão usam a cinemática do modelo. A câmera lenta não altera o som nem a física em tempo real.</p>
      </dialog>
      <dialog id="dynoLab" class="fair-dialog" aria-labelledby="dynoTitle">
        <button class="close" data-fair-close aria-label="Fechar dinamômetro">×</button>
        <div class="eyebrow">BANCADA VIRTUAL · ATLAS 2.0</div><h2 id="dynoTitle">Torque × potência.</h2>
        <p class="muted">Explore a curva nominal configurada do motor. Potência depende tanto do torque quanto da rotação.</p>
        <div class="fair-toolbar"><label><input id="dynoFollow" type="checkbox" checked> Acompanhar RPM da simulação</label><span id="dynoStatus" role="status"></span></div>
        <svg id="dynoGraph" viewBox="0 0 720 300" role="img" aria-label="Curvas nominais de torque em newton-metro e potência em quilowatts por RPM"></svg>
        <div class="fair-readouts"><div><span>ROTAÇÃO DA CURVA</span><strong id="dynoRPM"></strong></div><div><span>TORQUE NOMINAL</span><strong id="dynoTorque"></strong></div><div><span>POTÊNCIA NOMINAL</span><strong id="dynoPower"></strong></div></div>
        <label class="range-label">Investigar uma rotação <input id="dynoProbe" type="range" min="0" max="6500" step="10" value="4000" aria-label="Rotação para investigar na curva"></label>
        <p>Experimente comparar <button data-probe="4000">4.000 RPM</button> e <button data-probe="5500">5.500 RPM</button>: o torque pode cair enquanto a potência aumenta.</p>
        <p class="muted fair-note">Curva de referência educacional, não uma medição sob carga. O marcador consulta a curva nominal mesmo com o motor desligado; o torque entregue na simulação também depende do acelerador, perdas e limitador. Fórmula: P (kW) = T (N·m) × RPM × 2π ÷ 60.000.</p>
      </dialog>`);
    this.cycle = document.querySelector('#combustionLab')!;
    this.dyno = document.querySelector('#dynoLab')!;
    const on = (id: string, fn: () => void) => document.getElementById(id)!.addEventListener('click', fn);
    on('combustionBtn', () => {
      release(); openEducation(); this.cycle.showModal();
      this.input('cycleSpeed').value = String(presentation.eduSpeed);
    });
    on('dynoBtn', () => { release(); this.dyno.showModal(); });
    document.querySelectorAll('[data-fair-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog')!.close()));
    document.getElementById('focusCylinder')!.addEventListener('change', () => { this.cylinder = Number(this.input('focusCylinder').value); });
    on('cyclePause', () => {
      presentation.eduPlaying = !presentation.eduPlaying;
      this.syncEducation();
    });
    document.getElementById('cycleSpeed')!.addEventListener('change', () => {
      presentation.eduSpeed = Number(this.input('cycleSpeed').value);
      this.input('eduSpeed').value = String(presentation.eduSpeed);
    });
    this.input('cyclePhase').addEventListener('input', () => {
      presentation.eduAngle = Number(this.input('cyclePhase').value); presentation.eduPlaying = false; this.syncEducation();
    });
    this.input('dynoFollow').addEventListener('change', () => { this.follow = this.input('dynoFollow').checked; });
    this.input('dynoProbe').addEventListener('input', () => this.probe(Number(this.input('dynoProbe').value)));
    document.querySelectorAll<HTMLButtonElement>('[data-probe]').forEach(b => b.onclick = () => this.probe(Number(b.dataset.probe)));
  }
  private input(id: string) { return document.getElementById(id) as HTMLInputElement; }
  private text(id: string, value: string) { document.getElementById(id)!.textContent = value; }
  private probe(rpm: number) {
    this.inspectedRPM = rpm; this.follow = false; this.input('dynoFollow').checked = false;
  }
  private syncEducation() {
    const playing = this.presentation.eduPlaying;
    this.text('cyclePause', playing ? 'Pausar ciclo' : 'Reproduzir ciclo');
    this.text('eduPlay', playing ? 'Ⅱ Pausar ciclo' : '▷ Reproduzir ciclo');
    document.getElementById('eduPlay')!.setAttribute('aria-pressed', String(playing));
    document.getElementById('cyclePause')!.setAttribute('aria-pressed', String(!playing));
  }
  update(s: SimulationState) {
    if (this.cycle.open) this.drawCycle();
    if (this.dyno.open) this.drawDyno(s);
  }
  private drawCycle() {
    if (!this.getModel()?.loaded) return;
    const { eduAngle: angle } = this.presentation, kin = this.getModel().kin, i = this.cylinder;
    const stroke = kin.strokeOf(i, angle), phase = kin.cyclePos(i, angle), color = colors[stroke];
    const top = atlas.kin.cr + atlas.kin.rod;
    const travel = (top - kin.pinY(i, angle)) / (2 * atlas.kin.cr);
    const y = 140 + travel * 110;
    const intake = kin.valveLift('in', i, angle) / atlas.kin.lift;
    const exhaust = kin.valveLift('ex', i, angle) / atlas.kin.lift;
    const a = (angle + atlas.kin.phase[i]) * Math.PI / 180;
    const cx = 220 + Math.sin(a) * 28, cy = 313 - Math.cos(a) * 28;
    const spark = phase < 18 || phase > 710;
    const flow = (angle % 40) / 40 * 35;
    document.getElementById('cycleCut')!.innerHTML = `
      <title>Cilindro ${i + 1}: ${titles[stroke]}</title>
      <path d="M145 96H110V54H55 M295 96H330V54H385" fill="none" stroke="#657674" stroke-width="18"/>
      <text x="40" y="30" fill="#66c9ed">Admissão</text><text x="320" y="30" fill="#9eacba">Escape</text>
      <path d="M145 108V275H295V108Z" fill="#18252b" stroke="#92a5a0" stroke-width="5"/>
      <rect x="149" y="110" width="142" height="${Math.max(1, y - 110)}" fill="${color}" opacity=".38"/>
      <path d="M145 109H295" stroke="#92a5a0" stroke-width="6"/>
      <g transform="translate(0 ${intake * 12})"><path d="M169 65V110M152 110H186" stroke="#66c9ed" stroke-width="7"/></g>
      <g transform="translate(0 ${exhaust * 12})"><path d="M269 65V110M252 110H286" stroke="#9eacba" stroke-width="7"/></g>
      <path d="M220 75V108" stroke="#e7ebea" stroke-width="8"/>
      ${spark ? '<path d="M220 111L209 126H226L215 143" fill="none" stroke="#fff19b" stroke-width="4"/>' : ''}
      ${intake > .05 ? `<path d="M${85 + flow} 54h25l-9 -6m9 6l-9 6" stroke="#66c9ed" fill="none" stroke-width="3"/>` : ''}
      ${exhaust > .05 ? `<path d="M${335 + flow} 54h25l-9 -6m9 6l-9 6" stroke="#9eacba" fill="none" stroke-width="3"/>` : ''}
      <circle cx="220" cy="313" r="31" stroke="#60716d" stroke-width="5" fill="none"/>
      <path d="M220 ${y + 18}L${cx} ${cy}L220 313" stroke="#c3d0cd" stroke-width="10" fill="none"/>
      <rect x="151" y="${y}" width="138" height="28" rx="4" fill="#738b83" stroke="#d2ddd6" stroke-width="3"/>
      <path d="M155 ${y + 8}H285" stroke="#263731" stroke-width="3"/>
      <circle cx="${cx}" cy="${cy}" r="6" fill="#b5ef6b"/>
      <text x="220" y="365" text-anchor="middle" fill="${color}">CILINDRO ${i + 1} · ${titles[stroke]}</text>`;
    this.text('cycleAngle', `${Math.floor(angle)}° / 720° · CILINDRO ${i + 1}`);
    this.text('cycleTitle', titles[stroke]); this.text('cycleDescription', descriptions[stroke]);
    this.text('valveStatus', `Admissão ${intake > .01 ? 'aberta' : 'fechada'} · Escape ${exhaust > .01 ? 'aberto' : 'fechado'}. O sincronismo inclui sobreposição de válvulas.`);
    this.text('cycleDegrees', `${Math.floor(angle)}°`); this.input('cyclePhase').value = String(Math.floor(angle));
    this.syncEducation();
    document.getElementById('cycleSequence')!.innerHTML = [0, 1, 2, 3].map(c => `<span style="border-color:${colors[kin.strokeOf(c, angle)]}">${c + 1} · ${titles[kin.strokeOf(c, angle)]}</span>`).join('');
  }
  private drawDyno(s: SimulationState) {
    const rpm = this.follow ? Math.min(engineConfig.redline, s.rpm) : this.inspectedRPM;
    const torque = nominalTorque(engineConfig.torqueCurve, rpm), power = powerKW(torque, rpm);
    const x = (r: number) => 55 + r / 6500 * 610;
    const yt = (t: number) => 252 - t / 250 * 205;
    const yp = (p: number) => 252 - p / 150 * 205;
    const samples = Array.from({ length: 131 }, (_, i) => i * 50);
    const curve = (powerCurve: boolean) => samples.map((r, i) => `${i ? 'L' : 'M'}${x(r).toFixed(1)} ${(powerCurve ? yp(powerKW(nominalTorque(engineConfig.torqueCurve, r), r)) : yt(nominalTorque(engineConfig.torqueCurve, r))).toFixed(1)}`).join(' ');
    document.getElementById('dynoGraph')!.innerHTML = `<title>Curvas de referência: ${Math.round(rpm)} RPM, ${torque.toFixed(1)} N·m, ${power.toFixed(1)} kW</title>
      <text x="55" y="20" fill="#b5ef6b">Torque (N·m)</text><text x="550" y="20" fill="#66c9ed">Potência (kW)</text>
      ${[0, 1, 2, 3, 4, 5].map(i => `<path d="M55 ${252 - i * 41}H665" stroke="#35433f"/><text x="43" y="${256 - i * 41}" text-anchor="end" fill="#b5ef6b">${i * 50}</text><text x="674" y="${256 - i * 41}" fill="#66c9ed">${i * 30}</text>`).join('')}
      ${[0, 2000, 4000, 6500].map(r => `<text x="${x(r)}" y="275" text-anchor="middle" fill="#b7c3bf">${r}</text>`).join('')}
      <text x="360" y="297" text-anchor="middle" fill="#b7c3bf">Rotação (RPM)</text>
      <path d="${curve(false)}" fill="none" stroke="#b5ef6b" stroke-width="3"/><path d="${curve(true)}" fill="none" stroke="#66c9ed" stroke-width="3"/>
      <path d="M${x(rpm)} 40V252" stroke="#d5ddd6" stroke-dasharray="5 5"/><circle cx="${x(rpm)}" cy="${yt(torque)}" r="5" fill="#b5ef6b"/><circle cx="${x(rpm)}" cy="${yp(power)}" r="5" fill="#66c9ed"/>`;
    const number = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    this.text('dynoRPM', `${number(Math.round(rpm))} RPM`); this.text('dynoTorque', `${number(torque)} N·m`); this.text('dynoPower', `${number(power)} kW`);
    this.text('dynoStatus', this.follow ? s.isRunning ? 'RPM ao vivo · valores nominais da curva' : 'Motor desligado · curva de referência' : 'Investigação manual · curva de referência');
    this.input('dynoProbe').value = String(Math.round(rpm));
  }
}
