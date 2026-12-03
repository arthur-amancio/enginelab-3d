// Geometria HRL, MIT © 2026 Pavan Kumar Sadashiv. Referencial corrigido EngineLab.
export const ENGINE_SPECS = {boreMm:89,strokeMm:90.4,crankRadiusMm:45.2,rodLengthMm:162,compressionRatio:10,intakeMaxLiftMm:10.5,exhaustMaxLiftMm:10,bankAngleDeg:30};
export const degToRad = a => a*Math.PI/180;
const fireAt=[0,480,240,600,120,360,420,180,660,300,540,60];
export const CYLINDERS=fireAt.map((f,i)=>({id:i+1,bank:i<6?'R':'L',pin:i%6+1,zIndex:i%6,bankAngle:i<6?30:-30,throwAngle:(-f-(i<6?30:-30)+1080)%360,firingTdc:f}));
