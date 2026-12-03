import { Vehicle } from './Vehicle';
import { profiles, byId, type EngineProfile } from '../profiles';
/** Apenas um estado físico ativo, inclusive ao trocar de perfil. */
export class LabSession {
  vehicle = new Vehicle(profiles[0]);
  get profile() { return this.vehicle.config as EngineProfile; }
  get state() { return this.vehicle.getState(); }
  canSelect() { const s=this.state; return !s.ignitionOn && !s.isRunning && !s.isStarterEngaged && s.rpm < 1 && s.vehicleSpeed < .05 && s.gear === 0; }
  select(id: string) {
    const next=byId(id); if (!next || !this.canSelect()) return false;
    if (next.id === this.profile.id) return true;
    const state=this.state;
    this.vehicle.reset();
    this.vehicle=new Vehicle(next,state);
    return true;
  }
}
