import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Dimensões e sequências dos presets Engine-Sound-Simulator, b10780a (MIT, VinZu17).
const engines = [
  { name: 'Subaru EJ25', layout: 'Boxer', banks: 180, litres: '2,5', bore: 99.5, stroke: 79, order: [1,3,2,4], color: 0x65c9d4 },
  { name: 'Toyota 2JZ-GTE', layout: 'Em linha', banks: 0, litres: '3,0', bore: 86, stroke: 86, order: [1,5,3,6,2,4], color: 0xf2aa65 },
  { name: 'Lexus LFA V10', layout: 'Em V', banks: 72, litres: '4,8', bore: 87.5, stroke: 79, order: [1,6,2,7,3,8,4,9,5,10], color: 0xab9bf1 },
];

export function installGallery(release: () => void) {
  document.querySelector('.local-badge')!.insertAdjacentHTML('beforebegin',
    '<button id="galleryBtn" aria-haspopup="dialog">Galeria de motores</button>');
  document.body.insertAdjacentHTML('beforeend', `<dialog class="fair-dialog engine-gallery" aria-labelledby="galleryTitle">
    <button class="close" aria-label="Fechar galeria">×</button><h2 id="galleryTitle">Arquiteturas de motores</h2>
    <div class="gallery-options" role="group" aria-label="Escolher motor"></div>
    <div class="gallery-stage"></div><div class="gallery-bar"><strong class="gallery-spec"></strong><button class="gallery-play">Pausar</button></div>
    <p>Arraste para girar e use a roda para aproximar. Os anéis marcam os cilindros e o pistão dourado inicia o tempo de expansão.</p>
    <small>Modelos esquemáticos em câmera lenta. Dimensões e ordem de ignição dos presets de <a href="https://github.com/VinZu17/Engine-Sound-Simulator" target="_blank" rel="noreferrer">VinZu17 · Engine Sound Simulator</a>.</small></dialog>`);
  const dialog = document.querySelector<HTMLDialogElement>('.engine-gallery')!;
  const stage = dialog.querySelector<HTMLElement>('.gallery-stage')!;
  const options = dialog.querySelector<HTMLElement>('.gallery-options')!;
  const play = dialog.querySelector<HTMLButtonElement>('.gallery-play')!;
  let renderer: THREE.WebGLRenderer;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .01, 20);
  let controls: OrbitControls;
  let assembly = new THREE.Group();
  const light = new THREE.DirectionalLight(0xffe4bf, 3);
  light.position.set(2, 4, 3);
  scene.add(light, new THREE.HemisphereLight(0xe0f1ff, 0x526079, 2));
  let index = 0, angle = 0, previous = 0, frame = 0, playing = true;
  let animateParts: ((angle: number) => void)[] = [];
  function build(selected: number) {
    assembly.traverse(obj => {
      if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); obj.material.dispose(); }
    });
    scene.remove(assembly);
    assembly = new THREE.Group();
    scene.add(assembly);
    animateParts = [];
    index = selected;
    angle = 0;
    const e = engines[index], count = e.order.length;
    const rows = e.banks ? count / 2 : count;
    const spacing = e.bore / 1000 + .021;
    function cylinder(parent: THREE.Object3D, radius: number, height: number, color: number) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 40),
        new THREE.MeshStandardMaterial({ color, metalness: .35, roughness: .36 }));
      parent.add(mesh);
      return mesh;
    }
    const shaft = cylinder(assembly, .015, (rows + .4) * spacing, 0x839397);
    shaft.rotation.z = Math.PI / 2;
    const crank = e.stroke / 2000, rodLength = crank * 3.3;
    for (let i = 0; i < count; i++) {
      const bank = new THREE.Group();
      assembly.add(bank);
      const side = !e.banks ? 0 : (e.banks === 180 ? i % 2 : Number(i >= rows)) ? 1 : -1;
      const row = !e.banks ? i : e.banks === 180 ? Math.floor(i / 2) : i % rows;
      bank.position.x = (row - (rows - 1) / 2) * spacing + side * .012;
      bank.rotation.x = side * THREE.MathUtils.degToRad(e.banks / 2);
      const radius = e.bore / 2000;
      for (const y of [rodLength - crank, rodLength + crank + .021]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(radius + .002, .0025, 8, 40), new THREE.MeshStandardMaterial({color: e.color}));
        rim.rotation.x = Math.PI / 2; rim.position.y = y; bank.add(rim);
      }
      const piston = cylinder(bank, radius * .94, .027, 0xd0d7db);
      const rod = cylinder(bank, .0065, rodLength, 0x9ba9b7);
      const web = cylinder(bank, .013, crank, 0x556a79);
      const offset = e.order.indexOf(i + 1) * Math.PI * 4 / count;
      animateParts.push(turn => {
        const phase = turn - offset, z = crank * Math.sin(phase), y = crank * Math.cos(phase);
        const dy = Math.sqrt(rodLength ** 2 - z ** 2);
        piston.position.y = y + dy;
        rod.position.set(0, y + dy / 2, z / 2);
        rod.rotation.x = Math.atan2(-z, dy);
        web.position.set(0, y / 2, z / 2); web.rotation.x = phase;
        const cycle = THREE.MathUtils.euclideanModulo(phase, 4 * Math.PI);
        piston.material.color.setHex(cycle < .65 ? 0xffac57 : 0xc5d3da);
      });
    }
    dialog.querySelector('.gallery-spec')!.textContent = e.layout + ' · ' + count + ' cilindros · ' + e.litres + ' L';
    Array.from(options.children).forEach((b, n) => b.setAttribute('aria-pressed', String(n === index)));
    controls.target.set(0, .055, 0);
    const distance = Math.max(.78, rows * spacing * 1.65 / Math.min(1, stage.clientWidth / stage.clientHeight));
    camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(.56,.58,.85).normalize(), distance);
    controls.update();
  }
  engines.forEach((e, i) => {
    const button = document.createElement('button');
    button.textContent = e.name;
    button.onclick = () => build(i);
    options.append(button);
  });
  function draw(now: number) {
    if (!dialog.open) return;
    if (previous && playing) angle += Math.min(.1, (now - previous) / 1000) * 2.4;
    previous = now;
    animateParts.forEach(move => move(angle));
    controls.update(); renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  }
  function resize() {
    if (!dialog.open || !renderer) return;
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight);
  }
  new ResizeObserver(resize).observe(stage);
  play.onclick = () => { playing = !playing; play.textContent = playing ? 'Pausar' : 'Continuar'; };
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick = () => dialog.close();
  dialog.onclose = () => cancelAnimationFrame(frame);
  document.getElementById('galleryBtn')!.onclick = () => {
    release(); dialog.showModal();
    if (!renderer) {
      try { renderer = new THREE.WebGLRenderer({alpha:true, antialias:true}); }
      catch { stage.textContent = 'WebGL indisponível para a galeria neste navegador.'; return; }
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      stage.replaceChildren(renderer.domElement);
      controls = new OrbitControls(camera, renderer.domElement);
      controls.minDistance = .18; controls.maxDistance = 2; controls.enablePan = false;
    }
    resize(); build(index); previous = 0; frame = requestAnimationFrame(draw);
  };
}
