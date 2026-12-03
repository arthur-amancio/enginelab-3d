import { engineConfig } from './config';
import type { EngineConfig } from './core/types';
export interface EngineProfile extends EngineConfig {
  layout: 'inline' | 'v90' | 'v60'; detail: 'atlas' | 'schematic';
  fireAt: number[]; clutchCapacity: number;
  acoustic: { tone: number; decay: number; cutoff: number; bankDelay: number; roughness: number };
}
/** Perfis genéricos aspirados, curvas aproximadas; não representam uma marca real. */
export const profiles: EngineProfile[] = [
  { ...engineConfig, layout: 'inline', detail: 'atlas', fireAt: [0,540,180,360], clutchCapacity: 210,
    acoustic: { tone: 165, decay: .026, cutoff: 1700, bankDelay: 0, roughness: .08 } },
  { ...engineConfig, id: 'v12-60', name: 'V12 6.0 · destaque didático', layout: 'v60', detail: 'schematic',
    cylinders: 12, displacement: 5.994, bore: 86, stroke: 86, idleRPM: 750, redline: 7500, flywheelInertia: .46,
    firingOrder: [1,4,3,6,5,12,11,10,9,8,7,2], fireAt: [0,660,120,60,240,180,600,540,480,420,360,300], clutchCapacity: 720,
    torqueCurve: [{rpm:0,nm:240},{rpm:750,nm:280},{rpm:2500,nm:440},{rpm:5000,nm:570},{rpm:6500,nm:550},{rpm:7500,nm:460}],
    acoustic: { tone: 220, decay: .018, cutoff: 2400, bankDelay: .0015, roughness: .025 } },
  { ...engineConfig, id: 'crossplane-v8', name: 'V8 5.0 cross-plane · esquema didático', layout: 'v90', detail: 'schematic',
    cylinders: 8, displacement: 4.951, bore: 92.2, stroke: 92.7, idleRPM: 700, redline: 6000, flywheelInertia: .58,
    firingOrder: [1,8,4,3,6,5,7,2], fireAt: [0,630,270,180,450,360,540,90], clutchCapacity: 620,
    torqueCurve: [{rpm:0,nm:250},{rpm:700,nm:290},{rpm:2000,nm:400},{rpm:3500,nm:465},{rpm:4500,nm:455},{rpm:6000,nm:350}],
    acoustic: { tone: 82, decay: .058, cutoff: 950, bankDelay: .006, roughness: .28 } }
];
export const byId = (id: string) => profiles.find(p => p.id === id);
export const cyclePosition = (p: EngineProfile, cyl: number, angle: number) => ((angle - p.fireAt[cyl]) % 720 + 720) % 720;
export const strokeOf = (p: EngineProfile, cyl: number, angle: number) => ['power','exhaust','intake','compression'][Math.floor(cyclePosition(p,cyl,angle)/180)];
export function cylinderGeometry(p: EngineProfile, cyl: number, angle: number) {
  const bank = p.layout !== 'inline' ? (cyl % 2 === 0 ? 1 : -1) : 0;
  const axisAngle = bank * (p.layout === 'v60' ? Math.PI / 6 : Math.PI / 4);
  const fire = p.fireAt[cyl] * Math.PI / 180;
  const theta = angle * Math.PI / 180;
  // Pistão atinge PMS na ignição. Nos motores em V, pares compartilham o mesmo moente (V8: 90°; V12: três planos a 120°).
  const journal = axisAngle - fire;
  const r = p.stroke / 2000, rod = r * 3.5, relative = theta - fire;
  const pin = r * Math.cos(relative) + Math.sqrt(rod*rod - (r*Math.sin(relative))**2);
  const row = p.layout !== 'inline' ? Math.floor(cyl/2) : cyl;
  const count = p.layout !== 'inline' ? p.cylinders / 2 : p.cylinders;
  const x = (row-(count-1)/2) * .115 + bank * .007;
  return { bank, axisAngle, journal, pin, r, rod, x, axis: [0,Math.cos(axisAngle),Math.sin(axisAngle)] as [number,number,number],
    crankPin: [x,r*Math.cos(theta+journal),r*Math.sin(theta+journal)] as [number,number,number],
    pistonPin: [x,pin*Math.cos(axisAngle),pin*Math.sin(axisAngle)] as [number,number,number] };
}
