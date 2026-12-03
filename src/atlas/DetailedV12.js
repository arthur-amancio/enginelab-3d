import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V12Scene3D } from '../vendor/hrl-v12/scene3d.js';
import { CYLINDERS, degToRad } from '../vendor/hrl-v12/geometry-definition.js';
import { cyclePosition, strokeOf } from '../profiles';
export const v12Parts={
  crank:{name:'Virabrequim e volante',does:'Seis moentes recebem as bielas das duas bancadas e convertem o movimento em rotação.',region:'bottom'},
  pistons:{name:'12 pistões e bielas',does:'Duas bancadas de seis cilindros a 60°. Cada par de bielas compartilha um moente.',region:'bottom'},
  block:{name:'Bloco e camisas',does:'Sustentam os cilindros, os mancais e os canais do motor.',region:'bottom'},
  heads:{name:'Cabeçotes, 4 comandos e 48 válvulas',does:'Cada cilindro possui duas válvulas de admissão e duas de escape. Os comandos giram à metade da velocidade do virabrequim.',region:'top'},
  timing:{name:'Acionamento dos comandos',does:'Mantém a relação 2:1 entre virabrequim e comandos.',region:'top'},
  accessories:{name:'Correias e acessórios',does:'Representam o acionamento de alternador, bomba e acessórios.',region:'front'},
  turbos:{name:'Dois turbocompressores',does:'Conjuntos de turbina e compressor, um por bancada. Geometria ilustrativa; pressão de turbo não é simulada na física do veículo.',region:'side'},
  exhaust:{name:'Coletores de escape',does:'Reúnem os gases de cada bancada até as turbinas.',region:'side'},
  intake:{name:'Admissão e intercoolers',does:'Distribuem o ar pelas duas bancadas.',region:'top'},
  fuel:{name:'Injeção e alimentação',does:'Representam as flautas e os injetores de combustível.',region:'top'},
  catalysts:{name:'Escape e catalisadores',does:'Conduzem os gases após as turbinas.',region:'side'},
  oil:{name:'Cárter e lubrificação',does:'Representam o armazenamento e a circulação do óleo.',region:'bottom'},
  egr:{name:'Recirculação dos gases',does:'Tubulações de recirculação representadas na montagem de origem.',region:'side'}
};
// Reutiliza a montagem MIT do HRL; câmera, estado, áudio e controles pertencem ao EngineLab.
class Assembly extends V12Scene3D {
  _init(){
    this._initMaterials();this.cutawayMode='solid';
    this.materials.blockSolid.color.setHex(0x829399);this.materials.blockSolid.metalness=.45;this.materials.blockSolid.roughness=.45;
    for(const [group,key] of [['crankshaftGroup','crank'],['camshaftsGroup','heads'],['blockGroup','block'],['valvetrainGroup','heads'],['timingDriveGroup','timing'],['feadGroup','accessories'],['turboGroup','turbos'],['exhaustHeadersGroup','exhaust'],['intercoolerGroup','intake'],['fuelSystemGroup','fuel'],['catalyticGroup','catalysts'],['lubricationGroup','oil'],['egrGroup','egr']]){
      this[group].userData.part=key;this.rootGroup.add(this[group]);
    }
    for(const name of ['Crankshaft','CylindersAndPistons','EngineBlock','QuadCamValvetrain','TimingDrive','AccessoryBeltDrive','TwinTurbochargers','ExhaustHeaders','IntercoolersAndPlenums','GdiFuelSystem','CatalyticConverters','LubricationSystem','CooledEgrSystem'])this['_build'+name]();
    for(const c of this.cylinderMeshes){c.pistonGroup.userData.part=c.rodGroup.userData.part='pistons';c.cylLight.removeFromParent();c.fireMesh.visible=false;if(c.sparkGlow)c.sparkGlow.visible=false;}
  }
}
export class DetailedV12 {
  constructor(profile){
    this.profile=profile;this.assembly=new Assembly({clientWidth:1,clientHeight:1});this.root=this.assembly.rootGroup;this.root.scale.setScalar(.1);this.root.rotation.y=Math.PI/2;
    this.cylinders=this.assembly.cylinderMeshes;
    // Junta somente filhos rígidos com o mesmo material; preserva todas as articulações e conjuntos.
    const moving=new Set(this.cylinders.flatMap(c=>[c.fireMesh,c.sparkGlow,...c.inValves,...c.exValves,...c.inSprings,...c.exSprings]));
    const groups=[];this.root.traverse(o=>{if(o.isGroup)groups.push(o);});
    for(const group of groups.reverse()){
      const batches=new Map();for(const m of group.children){if(!m.isMesh||moving.has(m)||Array.isArray(m.material))continue;const list=batches.get(m.material)??[];list.push(m);batches.set(m.material,list);}
      for(const [material,meshes] of batches){if(meshes.length<2)continue;const signature=m=>JSON.stringify([!!m.geometry.index,Object.entries(m.geometry.attributes).map(([k,v])=>[k,v.itemSize,v.normalized,v.array.constructor.name])]);if(!meshes.every(m=>signature(m)===signature(meshes[0])))continue;const geos=meshes.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix);});const geometry=mergeGeometries(geos);geos.forEach(g=>g.dispose());if(geometry){meshes.forEach(m=>m.removeFromParent());group.add(new THREE.Mesh(geometry,material));}}
    }
    for(const group of [...this.cylinders.flatMap(c=>[...c.inValves,...c.exValves]),...this.assembly.camshaftMeshes.map(c=>c.group)])group.traverse(o=>o.userData.articulated=true);
    this.selected='';this.region='all';this.meshes=[];
    this.root.traverse(o=>{if(!o.isMesh)return;let parent=o;while(parent&&!parent.userData.part)parent=parent.parent;o.userData.part=parent?.userData.part??'block';
      o.material=o.material.clone();if(o.material.metalness>.65){o.material.metalness=.65;o.material.roughness=Math.max(.28,o.material.roughness);}
      o.userData.originalOpacity=o.material.opacity;this.meshes.push(o);
    });this.update(0,0,false,false);
  }
  select(id){this.selected=id;}
  filter(region){this.region=region;}
  pick(ray){const hit=ray.intersectObjects(this.meshes.filter(m=>m.visible&&m.material.opacity>.15),false)[0];return hit?.object.userData.part;}
  bounds(explode){const old=this.assembly.explodedFactor;this.assembly.setExplodedFactor(explode/3);this.root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(this.root);this.assembly.setExplodedFactor(old);return box;}
  update(angle,explode,xray,showCycle){
    const a=this.assembly,theta=degToRad(angle),r=.452,l=1.62;
    a.setExplodedFactor(explode/3);a.crankshaftGroup.rotation.z=theta;
    a.camshaftMeshes.forEach(c=>c.group.rotation.z=theta/2);a.phaserRotors.forEach(c=>c.rotation.z=theta/2);
    for(const [i,c] of this.cylinders.entries()){
      const bank=c.bankAngleRad,phase=cyclePosition(this.profile,i,angle),rel=degToRad(phase),dist=r*Math.cos(rel)+Math.sqrt(l*l-(r*Math.sin(rel))**2);
      c.pistonGroup.position.set(Math.sin(bank)*dist,Math.cos(bank)*dist,c.cylZ);c.pistonGroup.rotation.z=-bank;
      const throwAngle=theta+degToRad(CYLINDERS[i].throwAngle),px=-Math.sin(throwAngle)*r,py=Math.cos(throwAngle)*r;
      c.rodGroup.position.set(px,py,c.cylZ);c.rodGroup.rotation.z=-Math.atan2(c.pistonGroup.position.x-px,c.pistonGroup.position.y-py);
      const lift=(start,end)=>phase>=start&&phase<=end?Math.sin((phase-start)/(end-start)*Math.PI)**2:0;
      for(const [valves,springs,n,max] of [[c.inValves,c.inSprings,lift(340,580),.105],[c.exValves,c.exSprings,lift(140,380),.1]])valves.forEach((v,j)=>{v.position.x=v.userData.baseX-n*max*Math.sin(bank);v.position.y=v.userData.baseY-n*max*Math.cos(bank);if(springs[j])springs[j].scale.y=1-n*.35;});
      c.fireMesh.visible=showCycle&&explode<.2;c.fireMesh.material.color.setHex({power:0xffa357,exhaust:0x9eacba,intake:0x66c9ed,compression:0xb194ff}[strokeOf(this.profile,i,angle)]);c.fireMesh.material.opacity=.3;
    }
    // Acionamentos mecânicos; geometria de gases não interfere na simulação normal.
    for(const pulley of a.feadPulleys)pulley.group.rotation.z=theta*pulley.ratio*pulley.dir;
    for(const mesh of this.meshes){
      if(this.cylinders.some(c=>c.fireMesh===mesh||c.sparkGlow===mesh))continue;
      const key=mesh.userData.part,selected=this.selected===key,filtered=this.region!=='all'&&v12Parts[key]?.region!==this.region;
      const opacity=selected?1:filtered?.035:xray&&!mesh.userData.articulated&&['block','intake','heads'].includes(key)?.10:mesh.userData.originalOpacity;
      if(mesh.material.transparent!==(opacity<1)){mesh.material.transparent=opacity<1;mesh.material.needsUpdate=true;}
      mesh.material.opacity=opacity;mesh.material.depthWrite=opacity===1;if(mesh.material.emissive)mesh.material.emissive.setHex(selected?0x425d22:0);
    }
  }
  dispose(){const geometries=new Set(),materials=new Set();this.root.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);materials.add(o.material);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.root.removeFromParent();}
}
