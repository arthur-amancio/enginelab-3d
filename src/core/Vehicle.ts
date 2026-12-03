// Derivado de Engine-Sound-Simulator/src/core/Vehicle.ts — MIT © VinZu17.
// Mantém curva de torque, VE, pulsos, arrasto e acoplamento; corrige bloqueio da embreagem e frenagem em repouso.
import { Engine } from './Engine';
import { Drivetrain } from './Drivetrain';
import type { EngineConfig, SimulationState } from './types';
export class Vehicle {
  readonly engine: Engine;
  readonly drivetrain: Drivetrain;
  private cutTimer = 0;
  readonly mass = 1250;
  readonly wheelRadius = 0.33;
  constructor(readonly config: EngineConfig, sharedState?: SimulationState) {
    this.engine = new Engine(config);
    if (sharedState) this.engine.setState(sharedState);
    this.engine.getState().gear = 0;
    this.drivetrain = new Drivetrain(config.drivetrain, this.engine.getState());
  }
  getState() { return this.engine.getState(); }
  toggleIgnition() {
    const s = this.getState();
    s.ignitionOn = !s.ignitionOn;
    if (!s.ignitionOn) { s.isRunning = false; s.isStarterEngaged = false; }
  }
  setStarter(pressed: boolean) {
    const s = this.getState();
    // Intertravamento: partida apenas em neutro ou com pedal da embreagem pressionado.
    s.isStarterEngaged = pressed && s.ignitionOn && !s.isRunning && (s.gear === 0 || s.clutch > 0.85);
  }
  reset() {
    const fresh = new Vehicle(this.config).getState();
    Object.assign(this.getState(), fresh);
    this.cutTimer = 0;
  }
  step(dt: number, throttle: number, brake: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(dt, 0.1);
    const steps = Math.ceil(dt / (1 / 240));
    for (let i = 0; i < steps; i++) this.subStep(dt / steps, throttle, brake);
  }
  private subStep(dt: number, throttle: number, brake: number) {
    const s = this.getState(), c = this.config;
    s.throttle = Math.max(0, Math.min(1, throttle));
    s.brake = Math.max(0, Math.min(1, brake));
    if (!s.ignitionOn) s.isRunning = false;
    const cranking = s.isStarterEngaged && !s.isRunning;
    if (cranking) this.engine.applyStarter(dt);
    this.cutTimer = Math.max(0, this.cutTimer - dt);
    if (s.rpm >= c.redline && this.cutTimer === 0) this.cutTimer = 0.12;
    const cut = this.cutTimer > 0;
    const ratio = this.drivetrain.getTotalRatio();
    const engagement = this.drivetrain.getClutchPosition();
    let coupling = 0;
    if (ratio > 0 && engagement > 0 && !cranking) {
      const diff = s.rpm - s.wheelRPM * ratio;
      const capacity = (c.clutchCapacity ?? 210) * engagement * engagement;
      coupling = Math.max(-capacity, Math.min(capacity, diff * 0.16 * engagement));
    }
    if (!cranking) {
      let torque = this.engine.calculateNetTorque(s.throttle, cut);
      if (s.isRunning) {
        // Governador de marcha lenta limitado: sustenta neutro, mas permite o motor apagar sob carga.
        // Compensa o freio-motor na lenta: os perfis grandes não ficam abaixo do alvo em neutro.
        const idleFeedForward = throttle < .01 ? -this.engine.getEngineBraking(s.rpm) : 0;
        torque += Math.max(0, Math.min(110 * Math.max(1, c.displacement/2) * (ratio > 0 ? 1 - engagement * 0.84 : 1), (c.idleRPM - s.rpm) * 0.6 + idleFeedForward));
        if (cut) torque -= 40;
      } else torque = -Math.min(45, 5 + s.rpm * 0.08);
      s.rpm = Math.max(0, Math.min(c.redline + 200, s.rpm + (torque - coupling) / c.flywheelInertia * dt * 30 / Math.PI));
      if (s.isRunning && s.rpm < 300) { s.isRunning = false; s.isStarterEngaged = false; }
    }
    const speed = s.vehicleSpeed / 3.6;
    const drag = 0.5 * 1.225 * 0.35 * 2.2 * speed * speed;
    const drivingForce = coupling * ratio / this.wheelRadius;
    const resist = drag + (speed > 0 ? 0.015 * this.mass * 9.81 : 0) + s.brake * 9000;
    const effectiveMass = this.mass + 1.5 / this.wheelRadius ** 2;
    const nextSpeed = Math.max(0, speed + (drivingForce - resist) / effectiveMass * dt);
    s.vehicleSpeed = nextSpeed * 3.6;
    s.wheelRPM = nextSpeed / this.wheelRadius * 30 / Math.PI;
    // A única fase física alimenta todas as peças; o modo didático tem relógio próprio.
    s.crankAngle = (s.crankAngle + s.rpm * Math.PI / 30 * dt) % (4 * Math.PI);
  }
}
