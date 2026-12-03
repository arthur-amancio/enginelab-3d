export interface BankPoint { rpm:number; load:number; clip:string; measuredRpm:number }
/** Interpolação bidimensional inspirada no mixer MIT do VinZu17.
 * Soma dos ganhos = 1: reserva de pico mesmo com quatro loops correlacionados.
 * Pitch é uma razão de RPM; o material acústico vem do simulador nativo. */
export function bankWeights(points:BankPoint[],rpm:number,load:number){
  const axis=(values:number[],v:number)=>{const a=[...new Set(values)].sort((a,b)=>a-b);const lo=a.filter(x=>x<=v).at(-1)??a[0],hi=a.find(x=>x>=v)??a.at(-1)!;return {lo,hi,t:hi===lo?0:Math.min(1,Math.max(0,(v-lo)/(hi-lo)))};};
  const r=axis(points.map(s=>s.rpm),rpm),l=axis(points.map(s=>s.load),load);
  const weight=(v:number,a:ReturnType<typeof axis>)=>a.lo===a.hi?(v===a.lo?1:0):v===a.lo?1-a.t:v===a.hi?a.t:0;
  return points.map(p=>weight(p.rpm,r)*weight(p.load,l));
}
