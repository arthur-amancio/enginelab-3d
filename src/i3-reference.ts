// Perfil inicial preservado para desenvolvimento futuro; não integra o seletor nem o pacote de demo validado.
import { engineConfig } from "./config";
import type { EngineProfile } from "./profiles";
export const i3Reference: EngineProfile = { ...engineConfig, id: 'inline-3', name: 'I3 1.2 · esquema didático', layout: 'inline', detail: 'schematic',
    cylinders: 3, displacement: 1.199, bore: 75, stroke: 90.5, idleRPM: 900, redline: 6200, flywheelInertia: .18,
    firingOrder: [1,3,2], fireAt: [0,480,240], clutchCapacity: 170,
    torqueCurve: [{rpm:0,nm:65},{rpm:900,nm:75},{rpm:2200,nm:105},{rpm:4000,nm:118},{rpm:5200,nm:108},{rpm:6200,nm:85}],
    acoustic: { tone: 120, decay: .038, cutoff: 1400, bankDelay: 0, roughness: .18 } };
