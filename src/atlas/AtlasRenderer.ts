import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import raw from './data.json';
import pt from './pt.json';
import { createKinematics } from './kinematics.js';

export const atlas = raw;
export const names = pt.groups as Record<string, string[]>;
export const notes = pt.notes as Record<string, { does: string; where: string; fails: string }>;
export const regions = pt.regions as Record<string, string>;
type Part = typeof raw.bones[number];
type Record3D = { data: Part; mesh: THREE.Mesh; holder: THREE.Group; material: THREE.MeshStandardMaterial; moves: { s: number; v: THREE.Vector3; d: number }[] };
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const cameraViews = {
  overview: new THREE.Vector3(-.92, .62, 1.13),
  front: new THREE.Vector3(-1, .08, 0),
  side: new THREE.Vector3(0, .08, 1),
  top: new THREE.Vector3(0, 1, .015),
} as const;
export type CameraView = keyof typeof cameraViews;

export class AtlasRenderer {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(36, 1, 0.01, 30);
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly records: Record3D[] = [];
  readonly kin = createKinematics();
  private gas: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>[] = [];
  private root: THREE.Group | null = null;
  private selected = '';
  private region = 'all';
  private explodeNow = 0;
  private lastExplode = -1;
  private matrix = new THREE.Matrix4();
  private offset = new THREE.Vector3();
  private observer: ResizeObserver;
  private studio?: THREE.WebGLRenderTarget;
  private transition?: { target: THREE.Vector3; orbit: THREE.Spherical };
  private view: CameraView = 'overview';
  private isolatedPart = false;
  loaded = false;
  constructor(private host: HTMLElement, onPick: (group: string) => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.setAttribute('aria-label', 'Modelo 3D do motor. Arraste para girar e use a roda do mouse para aproximar. Selecione peças também na lista Explorar.');
    this.host.append(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.25; this.controls.maxDistance = 7;
    this.controls.addEventListener('start', () => { this.transition = undefined; });
    this.scene.add(new THREE.HemisphereLight(0xdce8ff, 0x697788, 1.25));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.2); key.position.set(1, 2, 3); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xa7c7ff, 1.6); rim.position.set(-2, 0.6, -2); this.scene.add(rim);
    this.setQuality(true);
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = shadowCanvas.height = 128;
    const ctx = shadowCanvas.getContext('2d')!;
    const shade = ctx.createRadialGradient(64, 64, 5, 64, 64, 63);
    shade.addColorStop(0, 'rgba(0,0,0,.65)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.05),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -.24;
    this.scene.add(shadow);
    this.home(0);
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(host);
    let down = { x: 0, y: 0 };
    this.renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
    this.renderer.domElement.addEventListener('pointerup', e => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1);
      const ray = new THREE.Raycaster(); ray.setFromCamera(mouse, this.camera);
      const meshes = this.records.filter(r => r.mesh.visible && r.material.opacity > 0.15).map(r => r.mesh);
      const hit = ray.intersectObjects(meshes, false)[0];
      if (hit) { const r = this.records.find(r => r.mesh === hit.object); if (r) onPick(r.data.group); }
    });
  }
  async load() {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}models/engine.glb`);
    this.root = gltf.scene;
    const lookup = new Map(raw.bones.map(b => [b.id, b]));
    const meshes: THREE.Mesh[] = [];
    this.root.traverse(obj => { if (obj instanceof THREE.Mesh) meshes.push(obj); });
    for (const mesh of meshes) {
      const data = lookup.get(mesh.name);
      if (!data) { mesh.visible = false; continue; }
      const pal = raw.palette[data.mat as keyof typeof raw.palette];
      const material = new THREE.MeshStandardMaterial({ color: pal.c, roughness: pal.r, metalness: pal.m });
      mesh.material = material;
      const holder = new THREE.Group(); holder.matrixAutoUpdate = false;
      mesh.parent!.add(holder); holder.add(mesh);
      this.records.push({ data, mesh, holder, material, moves: data.ex.map(([s, x, y, z]) => ({ s, v: new THREE.Vector3(x, y, z), d: 0 })) });
    }
    const far = [0, 0, 0, 0];
    for (const r of this.records) for (const m of r.moves) far[m.s] = Math.max(far[m.s], m.v.length());
    for (const r of this.records) for (const m of r.moves) m.d = 0.32 * (1 - m.v.length() / (far[m.s] || 1));
    this.scene.add(this.root);
    const geo = new THREE.CylinderGeometry(raw.kin.bore / 2 - 0.001, raw.kin.bore / 2 - 0.001, 1, 24); geo.translate(0, 0.5, 0);
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false }));
      mesh.position.set(raw.kin.cylX[i], 0, 0); mesh.raycast = () => {}; this.scene.add(mesh); this.gas.push(mesh);
    }
    this.loaded = true; this.resize(); this.home(0);
  }
  select(group: string) {
    this.selected = group;
    this.isolatedPart = false;
  }
  filter(region: string) { this.region = region; }
  setQuality(studio: boolean) {
    if (studio && !this.studio) {
      const room = new RoomEnvironment();
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.studio = pmrem.fromScene(room, .055);
      room.dispose();
      pmrem.dispose();
    }
    this.scene.environment = studio ? this.studio!.texture : null;
    this.scene.environmentIntensity = .8;
    this.renderer.setPixelRatio(studio ? Math.min(window.devicePixelRatio, 1.75) : 1);
  }
  setView(view: CameraView, explode: number) {
    this.view = view;
    this.isolatedPart = false;
    this.home(explode, true);
  }
  focusPart() {
    const box = new THREE.Box3();
    for (const record of this.records) {
      if (record.data.group === this.selected) box.expandByObject(record.mesh);
    }
    if (box.isEmpty()) return;
    this.isolatedPart = true;
    const target = box.getCenter(new THREE.Vector3());
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    const radius = box.getBoundingSphere(new THREE.Sphere()).radius;
    const fov = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const limitingFov = Math.atan(Math.tan(fov) * Math.min(1, this.camera.aspect));
    const distance = Math.max(.28, radius / Math.sin(limitingFov) * 1.18);
    this.transition = { target, orbit: new THREE.Spherical().setFromVector3(direction.multiplyScalar(distance)) };
  }
  home(explode: number, animate = false) {
    const box = new THREE.Box3();
    for (const r of this.records) {
      r.mesh.geometry.computeBoundingBox(); r.mesh.updateMatrix();
      const partBox = r.mesh.geometry.boundingBox!.clone().applyMatrix4(r.mesh.matrix);
      const offset = new THREE.Vector3();
      for (const m of r.moves) { const a = clamp((clamp(explode - (m.s - 1)) - m.d) / 0.68); offset.addScaledVector(m.v, a * a * (3 - 2 * a)); }
      box.union(partBox.translate(offset));
    }
    if (box.isEmpty()) box.setFromCenterAndSize(new THREE.Vector3(0, .16, 0), new THREE.Vector3(.7, .7, .7));
    const center = box.getCenter(new THREE.Vector3());
    const dir = cameraViews[this.view].clone().normalize();
    const right = new THREE.Vector3().crossVectors(dir, this.camera.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, dir).normalize();
    let hx = 0, hy = 0, hz = 0;
    for (let i = 0; i < 8; i++) {
      const corner = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(center);
      hx = Math.max(hx, Math.abs(corner.dot(right))); hy = Math.max(hy, Math.abs(corner.dot(up))); hz = Math.max(hz, Math.abs(corner.dot(dir)));
    }
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = (Math.max(hx / (t * this.camera.aspect), hy / t) + hz * .5) * 1.17;
    this.controls.maxDistance = Math.max(7, distance * 2); this.camera.far = Math.max(30, distance * 4); this.camera.updateProjectionMatrix();
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.transition = { target: center, orbit: new THREE.Spherical().setFromVector3(dir.multiplyScalar(distance)) };
      return;
    }
    this.transition = undefined;
    this.controls.target.copy(center);
    this.camera.position.copy(center).addScaledVector(dir, distance);
    this.controls.update();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.renderer.setSize(w, h); if (this.loaded) this.home(Math.max(0, this.lastExplode));
  }
  update(dt: number, angle: number, explode: number, xray: boolean, showCycle: boolean) {
    if (this.lastExplode !== explode) { this.home(explode, true); this.lastExplode = explode; }
    this.explodeNow += (explode - this.explodeNow) * Math.min(1, dt * 7);
    for (const r of this.records) {
      this.offset.set(0, 0, 0);
      for (const m of r.moves) { const a = clamp((clamp(this.explodeNow - (m.s - 1)) - m.d) / 0.68); this.offset.addScaledVector(m.v, a * a * (3 - 2 * a)); }
      r.holder.matrix.makeTranslation(this.offset.x, this.offset.y, this.offset.z).multiply(this.kin.matrix(r.data, angle, this.matrix));
      r.holder.matrixWorldNeedsUpdate = true;
      const selected = this.selected === r.data.group;
      let opacity = xray && !r.data.run ? (r.data.shell ? 0.12 : 0.035) : 1;
      if (this.isolatedPart || (this.region !== 'all' && r.data.region !== this.region)) opacity = 0.035;
      if (selected) opacity = 1;
      if (r.material.transparent !== (opacity < 1)) { r.material.transparent = opacity < 1; r.material.needsUpdate = true; }
      r.material.opacity = opacity; r.material.depthWrite = opacity === 1;
      r.material.emissive.setHex(selected ? 0x6f9d35 : 0x000000); r.material.emissiveIntensity = selected ? 0.55 : 0;
    }
    const cols: Record<string, number> = { power: 0xffa357, exhaust: 0x9eacba, intake: 0x66c9ed, compression: 0xb194ff };
    this.gas.forEach((g, i) => {
      g.visible = showCycle && explode < 0.1;
      const crown = this.kin.pinY(i, angle) + raw.kin.ch;
      g.position.y = crown; g.scale.y = Math.max(0.0005, raw.kin.deck + raw.kin.roof - crown);
      g.material.color.setHex(cols[this.kin.strokeOf(i, angle)]);
    });
    this.moveCamera(dt);
    this.controls.update(); this.renderer.render(this.scene, this.camera);
  }
  private moveCamera(dt: number) {
    const next = this.transition;
    if (!next) return;
    const current = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    const theta = Math.atan2(Math.sin(next.orbit.theta - current.theta), Math.cos(next.orbit.theta - current.theta));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fraction = reduced ? 1 : 1 - Math.exp(-11 * dt);
    this.controls.target.lerp(next.target, fraction);
    current.radius = THREE.MathUtils.lerp(current.radius, next.orbit.radius, fraction);
    current.phi = THREE.MathUtils.lerp(current.phi, next.orbit.phi, fraction);
    current.theta += theta * fraction;
    this.camera.position.setFromSpherical(current).add(this.controls.target);
    if (fraction === 1 || Math.abs(theta) + Math.abs(current.phi - next.orbit.phi) +
      Math.abs(current.radius - next.orbit.radius) + this.controls.target.distanceTo(next.target) < .001) {
      this.transition = undefined;
    }
  }
  dispose() { this.observer.disconnect(); this.controls.dispose(); this.studio?.dispose(); this.renderer.dispose(); }
}
