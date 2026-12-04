import type { EngineConfig } from './core/types';
/** Dimensões do GLB original; curva genérica, sem associação a veículo comercial. */
export const engineConfig: EngineConfig = {
  id: 'atlas-i4', name: 'Atlas 2.0 · DOHC 16V', cylinders: 4, displacement: 1.998,
  bore: 86, stroke: 86, redline: 6500, idleRPM: 850, compressionRatio: 10,
  firingOrder: [1, 3, 4, 2], intakeRunnerLength: 0.3, exhaustHeaderLength: 0.6,
  flywheelInertia: 0.28,
  torqueCurve: [{ rpm: 0, nm: 100 }, { rpm: 850, nm: 115 }, { rpm: 2000, nm: 160 },
    { rpm: 4000, nm: 195 }, { rpm: 5500, nm: 180 }, { rpm: 6500, nm: 145 }],
  drivetrain: { gears: [3.6, 2.19, 1.41, 1.0, 0.83, 0.69], finalDrive: 4.1, shiftTime: 0.18, clutchEngagement: 1 },
  sounds: { samples: { onThrottleLow: '', onThrottleHigh: '', offThrottleLow: '', offThrottleHigh: '' }, crossfadeRPM: 3000, volume: 0.35 }
};
