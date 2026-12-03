import { engineConfig } from './config';
import type { EngineConfig } from './core/types';
export interface EngineProfile extends EngineConfig {
  layout: 'inline' | 'v90' | 'v60'; detail: 'atlas' | 'hrl' | 'schematic';
  fireAt: number[]; clutchCapacity: number;
  acoustic: { tone: number; decay: number; cutoff: number; bankDelay: number; roughness: number };
}
/** Perfis genéricos aspirados, curvas aproximadas; não representam uma marca real. */
export const profiles: EngineProfile[] = [
  { ...engineConfig, layout: 'inline', detail: 'atlas', fireAt: [0,540,180,360], clutchCapacity: 210,
    acoustic: { tone: 165, decay: .026, cutoff: 1700, bankDelay: 0, roughness: .08 } },
  { ...engineConfig, id: 'v12-60', name: 'V12 6,75 · montagem detalhada HRL', layout: 'v60', detail: 'hrl',
    cylinders: 12, displacement: 6.749, bore: 89, stroke: 90.4, idleRPM: 750, redline: 6000, flywheelInertia: .46,
    firingOrder: [1,12,5,8,3,10,6,7,2,11,4,9], fireAt: [0,480,240,600,120,360,420,180,660,300,540,60], clutchCapacity: 920,
    torqueCurve: [{rpm:0,nm:260},{rpm:750,nm:300},{rpm:1600,nm:700},{rpm:3500,nm:760},{rpm:5000,nm:700},{rpm:6000,nm:580}],
    acoustic: { tone: 220, decay: .018, cutoff: 2400, bankDelay: .0015, roughness: .025 } }

];
export const byId = (id: string) => profiles.find(p => p.id === id);
export const cyclePosition = (p: EngineProfile, cyl: number, angle: number) => ((angle - p.fireAt[cyl]) % 720 + 720) % 720;
export const strokeOf = (p: EngineProfile, cyl: number, angle: number) => ['power','exhaust','intake','compression'][Math.floor(cyclePosition(p,cyl,angle)/180)];
export function cylinderGeometry(p: EngineProfile, cyl: number, angle: number) {
  const bank = p.layout !== 'inline' ? (cyl < p.cylinders/2 ? 1 : -1) : 0;
  const axisAngle = -bank * (p.layout === 'v60' ? Math.PI / 6 : Math.PI / 4);
  const fire = p.fireAt[cyl] * Math.PI / 180;
  const theta = angle * Math.PI / 180;
  // Pistão atinge PMS na ignição. Nos motores em V, pares compartilham o mesmo moente (V8: 90°; V12: três planos a 120°).
  const journal = axisAngle - fire;
  const r = p.stroke / 2000, rod = p.detail==='hrl' ? .162 : r * 3.5, relative = theta - fire;
  const pin = r * Math.cos(relative) + Math.sqrt(rod*rod - (r*Math.sin(relative))**2);
  const row = p.layout !== 'inline' ? cyl % (p.cylinders/2) : cyl;
  const count = p.layout !== 'inline' ? p.cylinders / 2 : p.cylinders;
  const x = (row-(count-1)/2) * .115 + bank * .007;
  return { bank, axisAngle, journal, pin, r, rod, x, axis: [0,Math.cos(axisAngle),Math.sin(axisAngle)] as [number,number,number],
    crankPin: [x,r*Math.cos(theta+journal),r*Math.sin(theta+journal)] as [number,number,number],
    pistonPin: [x,pin*Math.cos(axisAngle),pin*Math.sin(axisAngle)] as [number,number,number] };
}
