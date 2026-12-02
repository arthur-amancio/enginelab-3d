// Adaptado de Engine Atlas machine.js — MIT © 2026 SampleSize_1.
import * as THREE from "three";
import DATA from "./data.json";
export function createKinematics() {
  const KIN = DATA.kin;
  let theta = 0;
  const rad = (d) => d * Math.PI / 180;
  function pinY(cyl, th) {   // height of a piston's pin above the crankshaft
    const a = rad(th + KIN.phase[cyl]);
    return KIN.cr * Math.cos(a) + Math.sqrt(KIN.rod * KIN.rod - (KIN.cr * Math.sin(a)) ** 2);
  }
  function cyclePos(cyl, th) { return (((th - KIN.fireAt[cyl]) % 720) + 720) % 720; }   // degrees since this cylinder fired
  function valveLift(kind, cyl, th) {
    const [a, b] = kind === 'in' ? KIN.inOpen : KIN.exOpen;
    const p = cyclePos(cyl, th);
    for (const q of [p, p + 720, p - 720]) if (q >= a && q <= b) return KIN.lift * Math.sin(Math.PI * (q - a) / (b - a)) ** 2;
    return 0;
  }
  const STROKES = ['power', 'exhaust', 'intake', 'compression'];
  function strokeOf(cyl, th) { return STROKES[Math.floor(cyclePos(cyl, th) / 180) % 4]; }
  const mRot = new THREE.Matrix4(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4();
  function rotAbout(out, y, z, ang) {   // turn about a line parallel to the crankshaft through (y, z)
    return out.makeTranslation(0, y, z).multiply(mRot.makeRotationX(ang)).multiply(mA.makeTranslation(0, -y, -z));
  }
  function kinMatrix(rec, out) {
    const k = rec.data.kin;
    if (!k || theta === 0) return out.identity();
    switch (k.t) {
      case 'crank': return out.makeRotationX(rad(theta));
      case 'cam': return rotAbout(out, KIN.camY, k.kind === 'in' ? KIN.camZ : -KIN.camZ, rad(theta / 2));
      case 'spin': return rotAbout(out, k.axis[0], k.axis[1], rad(theta * k.ratio));
      case 'piston': return out.makeTranslation(0, pinY(k.cyl, theta) - pinY(k.cyl, 0), 0);
      case 'rod': {   // the small end follows the piston, the big end the crank pin
        const a = rad(theta + KIN.phase[k.cyl]), yp = pinY(k.cyl, theta);
        const phi = Math.atan2(KIN.cr * Math.sin(a), KIN.cr * Math.cos(a) - yp) - Math.PI;
        return out.makeTranslation(0, yp, 0).multiply(mRot.makeRotationX(phi)).multiply(mA.makeTranslation(0, -pinY(k.cyl, 0), 0));
      }
      case 'valve': {
        const dl = valveLift(k.kind, k.cyl, theta) - valveLift(k.kind, k.cyl, 0), d = KIN.axis[k.kind];
        return out.makeTranslation(0, -d[1] * dl, -d[2] * dl);
      }
      case 'spring': {   // squeezed along the valve's axis, its bottom staying on the seat
        const d = KIN.axis[k.kind], s = (k.free - valveLift(k.kind, k.cyl, theta)) / (k.free - valveLift(k.kind, k.cyl, 0)) - 1;
        const dot = d[0] * k.seat[0] + d[1] * k.seat[1] + d[2] * k.seat[2];
        return out.set(
          1 + s * d[0] * d[0], s * d[0] * d[1], s * d[0] * d[2], -s * d[0] * dot,
          s * d[1] * d[0], 1 + s * d[1] * d[1], s * d[1] * d[2], -s * d[1] * dot,
          s * d[2] * d[0], s * d[2] * d[1], 1 + s * d[2] * d[2], -s * d[2] * dot,
          0, 0, 0, 1);
      }
    }
    return out.identity();
  }

return { pinY, cyclePos, valveLift, strokeOf, matrix(data, angle, out) { theta = angle; return kinMatrix({ data }, out); } };
}
