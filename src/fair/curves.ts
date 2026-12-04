import type { TorquePoint } from '../core/types';

/** Curva nominal configurada; não é uma medição nem inclui perdas da transmissão. */
export function nominalTorque(curve: TorquePoint[], rpm: number): number {
  if (rpm <= curve[0].rpm) return curve[0].nm;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1], b = curve[i];
    if (rpm <= b.rpm) return a.nm + (b.nm - a.nm) * (rpm - a.rpm) / (b.rpm - a.rpm);
  }
  return curve[curve.length - 1].nm;
}
export function powerKW(torqueNm: number, rpm: number): number {
  return torqueNm * rpm * 2 * Math.PI / 60 / 1000;
}
