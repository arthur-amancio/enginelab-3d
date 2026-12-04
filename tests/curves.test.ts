import test from 'node:test';
import assert from 'node:assert/strict';
import { engineConfig } from '../src/config';
import { nominalTorque, powerKW } from '../src/fair/curves';

test('curva nominal: interpolação, extremos e conversão dimensional de torque em potência', () => {
  const c = engineConfig.torqueCurve;
  assert.equal(nominalTorque(c, 4000), 195);
  assert.equal(nominalTorque(c, 3000), 177.5);
  assert.equal(nominalTorque(c, -10), c[0].nm);
  assert.equal(nominalTorque(c, 9000), c.at(-1)!.nm);
  assert.equal(powerKW(195, 0), 0);
  assert.ok(Math.abs(powerKW(100, 6000) - 62.831853) < .00001);
  assert.ok(nominalTorque(c, 5500) < nominalTorque(c, 4000));
  assert.ok(powerKW(nominalTorque(c, 5500), 5500) > powerKW(nominalTorque(c, 4000), 4000));
});
