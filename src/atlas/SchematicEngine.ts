import * as T from 'three';
import { cylinderGeometry, strokeOf, cyclePosition, type EngineProfile } from '../profiles';
const up=new T.Vector3(0,1,0);
const colors: Record<string,number>={power:0xffa357,exhaust:0xa9b8c7,intake:0x66c9ed,compression:0xb194ff};
export const diagramParts = {
  pistons: { name:'Pistões', does:'Recebem a pressão da combustão e se deslocam ao longo de cada cilindro. No esquema, a cor acima do pistão mostra o tempo atual.' },
  connecting_rods: { name:'Bielas', does:'Ligam os pinos dos pistões aos moentes do virabrequim. O comprimento permanece constante durante a rotação.' },
  crankshaft: { name:'Virabrequim', does:'Converte o movimento alternado em rotação. No V12 de 60°, os seis moentes formam três planos; no V8 cross-plane, quatro planos a 90°.' },
  valves: { name:'Válvulas didáticas', does:'A admissão abre para a entrada da mistura; o escape permite a saída dos gases. Duas válvulas por cilindro estão representadas neste esquema simplificado.' },
  cylinders: { name:'Cilindros e bancadas', does:'Cada cilindro guia um pistão. O V12 tem duas bancadas de seis a 60°; o V8, duas de quatro a 90°. Os números ímpares estão na bancada A e os pares na B.' }
};
export class SchematicEngine {
  readonly root=new T.Group();
  private pieces: {mesh:T.Mesh; part:string}[]=[];
  readonly cylinders: {piston:T.Mesh; rod:T.Mesh; shell:T.Mesh; gas:T.Mesh; valves:T.Mesh[]; label:T.Sprite}[]=[];
  private journals:T.Mesh[]=[];
  private webs:T.Mesh[]=[];
  private rims:T.Mesh[][]=[];
  private selected=''; private region='all';
  constructor(readonly profile:EngineProfile) {
    this.root.name=`esquema-${profile.id}`;
    const standard=(color:number)=>new T.MeshStandardMaterial({color,metalness:.55,roughness:.35});
    const mesh=(geo:T.BufferGeometry,mat:T.Material,part:string)=>{ const m=new T.Mesh(geo,mat);this.root.add(m);this.pieces.push({mesh:m,part});return m; };
    const shaft=mesh(new T.CylinderGeometry(.018,.018,profile.cylinders/2*.115+.1,16),standard(0xaab7c0),'crankshaft');shaft.rotation.z=Math.PI/2;
    const length=profile.cylinders/2*.115+.08;
    const base=mesh(new T.BoxGeometry(length+.08,.018,.22),standard(0x273c40),'crankshaft');base.position.y=-.09;
    const wheel=mesh(new T.CylinderGeometry(.085,.085,.024,36),standard(0x758894),'crankshaft');wheel.rotation.z=Math.PI/2;wheel.position.x=-length/2;
    for(const x of [-length*.35,0,length*.35]){const support=mesh(new T.BoxGeometry(.026,.065,.085),standard(0x52666e),'crankshaft');support.position.set(x,-.05,0);}
    for(let i=0;i<profile.cylinders;i++) {
      const g=cylinderGeometry(profile,i,0), axis=new T.Vector3(...g.axis);
      const bankColor=g.bank>0?0x61d3e6:0xf1b771;
      const piston=mesh(new T.CylinderGeometry(profile.bore/2100,profile.bore/2100,.035,24),standard(0xe1e6df),'pistons');piston.quaternion.setFromUnitVectors(up,axis);
      const rod=mesh(new T.CylinderGeometry(.008,.008,1,10),standard(0xb5c4c7),'connecting_rods');
      const shell=mesh(new T.CylinderGeometry(profile.bore/1900,profile.bore/1900,.16,24,1,true),new T.MeshStandardMaterial({color:bankColor,transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false}),'cylinders');shell.quaternion.copy(piston.quaternion);
      const gas=mesh(new T.CylinderGeometry(profile.bore/2200,profile.bore/2200,1,20),new T.MeshBasicMaterial({color:colors.power,transparent:true,opacity:.3,depthWrite:false}),'cylinders');gas.quaternion.copy(piston.quaternion);gas.raycast=()=>{};
      const rims=[0,1].map(()=>mesh(new T.TorusGeometry(profile.bore/1900,.0035,8,28),standard(bankColor),'cylinders'));
      rims.forEach(r=>r.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis));this.rims.push(rims);
      const web=mesh(new T.BoxGeometry(.016,1,.028),standard(0x7a9198),'crankshaft');this.webs.push(web);
      const valves=[0,1].map(()=>mesh(new T.CylinderGeometry(.014,.014,.008,14),standard(0xc1ddcb),'valves'));
      valves.forEach(v=>v.quaternion.copy(piston.quaternion));
      const canvas=document.createElement('canvas');canvas.width=128;canvas.height=64;const ctx=canvas.getContext('2d')!;
      ctx.fillStyle=g.bank>0?'#143f49':'#44321d';ctx.fillRect(0,0,128,64);ctx.fillStyle='#ffffff';ctx.font='bold 34px Arial';ctx.textAlign='center';ctx.fillText(`${g.bank>0?'A':'B'}${Math.floor(i/2)+1} · ${i+1}`,64,44);
      const label=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthTest:false}));label.scale.set(.105,.0525,1);this.root.add(label);
      this.cylinders.push({piston,rod,shell,gas,valves,label});
      const journal=mesh(new T.SphereGeometry(.018,12,8),standard(bankColor),'crankshaft');this.journals.push(journal);
    }
    this.update(0,0,false,true);
  }
  select(part:string){this.selected=part;}
  filter(region:string){this.region=region;}
  pick(ray:T.Raycaster){const hits=ray.intersectObjects(this.pieces.filter(p=>p.mesh.visible).map(p=>p.mesh),false);return this.pieces.find(p=>p.mesh===hits[0]?.object)?.part;}
  bounds(explode:number){return new T.Box3(new T.Vector3(-this.profile.cylinders/4*.115-.1,-.11-explode*.03,-.21-explode*.05),new T.Vector3(this.profile.cylinders/4*.115+.06,.36+explode*.12,.21+explode*.05));}
  update(angle:number,explode:number,xray:boolean,showCycle:boolean){
    const p=this.profile, a=new T.Vector3(),b=new T.Vector3(),axis=new T.Vector3();
    this.cylinders.forEach((c,i)=>{
      const g=cylinderGeometry(p,i,angle);axis.set(...g.axis);a.set(...g.crankPin);b.set(...g.pistonPin);
      b.addScaledVector(axis,explode*.055);c.piston.position.copy(b);c.piston.position.x+=explode*g.bank*.04;
      c.rod.position.copy(a).add(b).multiplyScalar(.5);c.rod.scale.y=a.distanceTo(b);c.rod.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
      c.shell.position.set(g.x,0,0).addScaledVector(axis,.22+explode*.07);
      (c.shell.material as T.MeshStandardMaterial).opacity=xray?.045:.16;
      const top=.27+explode*.1, crown=g.pin+.02+explode*.055, height=Math.max(.005,top-crown);
      c.gas.position.set(g.x,0,0).addScaledVector(axis,crown+height/2);c.gas.scale.y=height;c.gas.visible=showCycle;
      (c.gas.material as T.MeshBasicMaterial).color.setHex(colors[strokeOf(p,i,angle)]);
      const phase=cyclePosition(p,i,angle);
      c.valves.forEach((v,j)=>{const from=j===0?350:130,to=j===0?590:370;let lift=0;for(const q of [phase,phase+720,phase-720])if(q>=from&&q<=to)lift=.012*Math.sin(Math.PI*(q-from)/(to-from))**2;
        v.position.set(g.x+(j===0?-.022:.022),0,0).addScaledVector(axis,.285-lift+explode*.1);});
      c.label.position.set(g.x,0,0).addScaledVector(axis,.34+explode*.1);
      this.journals[i].position.copy(a);
      const center=new T.Vector3(g.x,0,0);const web=this.webs[i];web.position.copy(center).add(a).multiplyScalar(.5);web.scale.y=g.r;web.quaternion.setFromUnitVectors(up,a.clone().sub(center).normalize());
      this.rims[i].forEach((rim,j)=>rim.position.set(g.x,0,0).addScaledVector(axis,.14+j*.16+explode*.07));
    });
    this.pieces.forEach(({mesh,part})=>{
      const m=mesh.material;if(m instanceof T.MeshStandardMaterial){m.emissive.setHex(part===this.selected?0x6b9230:0);m.emissiveIntensity=.45;}
      mesh.visible=this.region==='all'||(this.region==='top'?['valves','cylinders'].includes(part):!['valves','cylinders'].includes(part));
    });
  }
  dispose(){this.root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}if(o instanceof T.Sprite){o.material.map?.dispose();o.material.dispose();}});this.root.removeFromParent();}
}
