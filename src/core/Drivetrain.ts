// Adaptado de VinZu17/Engine-Sound-Simulator — MIT. Marcha e embreagem no estado compartilhado.
import type { DrivetrainConfig, SimulationState } from './types';
export class Drivetrain {
  constructor(private config: DrivetrainConfig, private state: SimulationState) {}
  getGear() { return this.state.gear; }
  getTotalRatio() { return this.state.gear ? this.config.gears[this.state.gear - 1] * this.config.finalDrive : 0; }
  getGearRatio() { return this.state.gear ? this.config.gears[this.state.gear - 1] : 0; }
  getClutchPosition() { return 1 - this.state.clutch; }
  setClutch(pedal: number) { this.state.clutch = Math.max(0, Math.min(1, pedal)); }
  shift(direction: number): boolean {
    if (this.state.clutch < 0.85) return false;
    const next = this.state.gear + Math.sign(direction);
    if (next < 0 || next > this.config.gears.length) return false;
    this.state.gear = next;
    return true;
  }
}
