import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Vehicle } from '../src/core/Vehicle';
import { engineConfig } from '../src/config';
import { createKinematics } from '../src/atlas/kinematics';
import data from '../src/atlas/data.json';
import pt from '../src/atlas/pt.json';
import { Matrix4 } from 'three';
const run = (v: Vehicle, seconds: number, throttle = 0, brake = 0, hz = 60) => { for (let i = 0; i < seconds * hz; i++) v.step(1 / hz, throttle, brake); };
function started() { const v = new Vehicle(engineConfig); v.toggleIgnition(); v.setStarter(true); run(v, 1); v.setStarter(false); assert.ok(v.getState().isRunning); return v; }

test('ignição e partida separadas; partida exige neutro ou embreagem', () => {
  const v = new Vehicle(engineConfig), s = v.getState();
  assert.equal(s.gear, 0); v.setStarter(true); run(v, 2); assert.equal(s.rpm, 0);
  v.toggleIgnition(); run(v, 2); assert.equal(s.rpm, 0);
  v.drivetrain.setClutch(1); v.drivetrain.shift(1); v.drivetrain.setClutch(0);
  v.setStarter(true); run(v, 1); assert.equal(s.isRunning, false); assert.equal(s.isStarterEngaged, false);
  v.drivetrain.setClutch(1); v.setStarter(true); run(v, 1); assert.equal(s.isRunning, true);
});
test('marcha lenta estável, aceleração, limitador e desaceleração em neutro', () => {
  const v = started(), s = v.getState(); run(v, 10); assert.ok(s.rpm > 650 && s.rpm < 1100, `idle ${s.rpm}`);
  run(v, 12, 1); assert.ok(s.rpm > 5500 && s.rpm <= 6700, `rpm ${s.rpm}`); assert.equal(s.vehicleSpeed, 0);
  run(v, 12); assert.ok(s.rpm < 1100, `idle após acelerar ${s.rpm}`);
});
test('câmbio manual exige embreagem e respeita N–6', () => {
  const v = started(); assert.equal(v.drivetrain.shift(1), false);
  v.drivetrain.setClutch(1); for (let i = 0; i < 10; i++) v.drivetrain.shift(1);
  assert.equal(v.getState().gear, 6); for (let i = 0; i < 10; i++) v.drivetrain.shift(-1);
  assert.equal(v.getState().gear, 0); assert.equal(v.drivetrain.getTotalRatio(), 0);
});
test('arrancada progressiva, rodas desacopladas e freio até repouso', () => {
  const v = started(), s = v.getState(); v.drivetrain.setClutch(1); v.drivetrain.shift(1); run(v, 0.6, 0.5);
  for (let i = 0; i < 180; i++) { v.drivetrain.setClutch(1 - i / 179); v.step(1/60, 0.55, 0); }
  run(v, 8, 0.8); assert.ok(s.isRunning); assert.ok(s.vehicleSpeed > 20, `speed ${s.vehicleSpeed}`);
  v.drivetrain.setClutch(1); const oldSpeed = s.vehicleSpeed; run(v, 1, 1); assert.ok(s.vehicleSpeed <= oldSpeed);
  run(v, 20, 0, 1); assert.equal(s.vehicleSpeed, 0); assert.ok(s.isRunning);
  run(v, 3, 0, 1); assert.equal(s.vehicleSpeed, 0);
});
test('soltar embreagem sem acelerar pode apagar; reinício usa a mesma referência de estado', () => {
  const v = started(), s = v.getState(); v.drivetrain.setClutch(1); v.drivetrain.shift(1); v.drivetrain.setClutch(0); run(v, 3, 0, 1);
  assert.equal(s.isRunning, false); v.reset(); assert.strictEqual(v.getState(), s); assert.equal(s.gear, 0); assert.equal(s.rpm, 0);
  v.drivetrain.setClutch(1); v.drivetrain.shift(1); assert.equal(s.gear, 1);
});
test('desligar corta combustão; veículo segue por inércia e motor para', () => {
  const v = started(), s = v.getState(); run(v, 2, 1); v.toggleIgnition(); run(v, 5, 1);
  assert.equal(s.isRunning, false); assert.equal(s.rpm, 0);
});
test('estabilidade com diferentes taxas de quadro e entradas longas', () => {
  for (const hz of [20, 60, 144]) {
    const v = started(); run(v, 25, 0.6, 0, hz); const s = v.getState();
    assert.ok(Number.isFinite(s.crankAngle)); assert.ok(s.rpm <= 6700); assert.ok(s.crankAngle >= 0 && s.crankAngle < Math.PI * 4);
    v.step(NaN, 1, 1); assert.ok(Number.isFinite(s.rpm));
  }
});
test('modelo original preservado byte a byte e todas as peças têm metadados/tradução', () => {
  const model = readFileSync(new URL('../public/models/engine.glb', import.meta.url));
  assert.equal(createHash('sha256').update(model).digest('hex'), '7a0a91513680116834f9c53f1ea88e26e44ae5ee8c082e91c47605889b23cc15');
  const gltf = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)).toString());
  const meshNames = new Set(gltf.nodes.map((n: {name: string}) => n.name));
  assert.equal(data.bones.length, 211); assert.equal(Object.keys(data.groups).length, 58); assert.equal(Object.keys(data.units).length, 61);
  for (const b of data.bones) { assert.ok(meshNames.has(b.id), b.id); assert.ok((pt.groups as Record<string, unknown>)[b.group], b.group); assert.ok((pt.notes as Record<string, unknown>)[b.group], b.group); }
});
test('cinemática: curso de 86 mm, válvulas 720°, comando com meia rotação e fase comum', () => {
  const kin = createKinematics(); assert.ok(Math.abs(kin.pinY(0, 0) - kin.pinY(0, 180) - 0.086) < 1e-9);
  assert.equal(kin.strokeOf(0, 0), 'power'); assert.equal(kin.strokeOf(2, 180), 'power'); assert.equal(kin.strokeOf(3, 360), 'power'); assert.equal(kin.strokeOf(1, 540), 'power');
  assert.ok(kin.valveLift('in', 0, 470) > 0.008); assert.equal(kin.valveLift('in', 0, 0), 0);
  for (const b of data.bones) { const m = kin.matrix(b, 245, new Matrix4()); assert.ok(m.elements.every(Number.isFinite), b.id); }
  const crank = data.bones.find(b => b.kin?.t === 'crank')!;
  const piston = data.bones.find(b => b.kin?.t === 'piston' && b.kin.cyl === 0)!;
  assert.notDeepEqual(kin.matrix(crank, 90, new Matrix4()).elements, kin.matrix(crank, 0, new Matrix4()).elements);
  assert.ok(Math.abs(kin.matrix(piston, 180, new Matrix4()).elements[13] + .086) < 1e-9);
  const cam = data.bones.find(b => b.kin?.t === 'cam')!;
  assert.ok(Math.abs(kin.matrix(cam, 360, new Matrix4()).elements[5] + 1) < 1e-9);
});
