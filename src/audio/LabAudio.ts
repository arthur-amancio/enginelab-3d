import { SynthEngine } from './SynthEngine';
import type { SimulationState } from '../core/types';
/** Síntese local do Engine Sound Simulator; não faz downloads de amostras. */
export class LabAudio {
  ctx: AudioContext | null = null;
  private synth: SynthEngine | null = null;
  private gain: GainNode | null = null;
  private starter: OscillatorNode | null = null;
  private starterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private data = new Float32Array(256);
  volume = 0.35;
  async enable() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.gain = this.ctx.createGain(); this.gain.gain.value = 0;
      const limiter = this.ctx.createDynamicsCompressor(); limiter.threshold.value = -12; limiter.ratio.value = 8;
      this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 256;
      this.gain.connect(limiter); limiter.connect(this.analyser); this.analyser.connect(this.ctx.destination);
      this.synth = new SynthEngine(this.ctx, this.gain); this.synth.setEngineConfig(4, 6500); this.synth.start();
      this.starter = this.ctx.createOscillator(); this.starter.type = 'sawtooth';
      this.starterGain = this.ctx.createGain(); this.starterGain.gain.value = 0;
      this.starter.connect(this.starterGain); this.starterGain.connect(limiter); this.starter.start();
    }
    await this.ctx.resume();
  }
  update(s: SimulationState, gearRatio: number) {
    if (!this.ctx || !this.gain || !this.synth) return;
    this.synth.setGearRatio(gearRatio);
    this.synth.update(Math.max(50, s.rpm), s.throttle, s.rpm >= 6450);
    this.gain.gain.setTargetAtTime(s.isRunning ? this.volume : 0, this.ctx.currentTime, 0.04);
    this.starter!.frequency.setTargetAtTime(45 + s.rpm * 0.12, this.ctx.currentTime, 0.02);
    this.starterGain!.gain.setTargetAtTime(s.isStarterEngaged && !s.isRunning ? this.volume * 0.08 : 0, this.ctx.currentTime, 0.03);
  }
  waveform() { this.analyser?.getFloatTimeDomainData(this.data); return this.data; }
  async suspend() { await this.ctx?.suspend(); }
}
