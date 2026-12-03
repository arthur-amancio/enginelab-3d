// Adaptado de hrlpavan/hrl-v12-engine 512fd7c8 (MIT, Pavan Kumar Sadashiv).
// Adaptações EngineLab: sem logos/imagens externas; integração de estado e cinemática revisadas no adaptador.
// ============================================================================
// HRL V12 Engine Project - 3D Three.js Engine Scene & Procedural Modeling
// High-fidelity 60° V12 Quad-Cam 48V Assembly with Kinematic Articulation
// ============================================================================

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ENGINE_SPECS, CYLINDERS, degToRad } from './geometry-definition.js';

// Visual scaling factor: 1 meter = 10 units (so 89mm stroke = 0.89 units)
const SCALE = 10.0;
const R = (ENGINE_SPECS.crankRadiusMm / 1000.0) * SCALE; // ~0.445
const L = (ENGINE_SPECS.rodLengthMm / 1000.0) * SCALE;   // ~1.60
const BORE = (ENGINE_SPECS.boreMm / 1000.0) * SCALE;     // ~0.88
const CYL_SPACING = 1.15; // spacing between cylinder centers along Z axis
const BANK_ANGLE = degToRad(30.0); // 30° from vertical

export class V12Scene3D {
  constructor(container) {
    this.container = container;
    this.width = container.clientWidth;
    this.height = container.clientHeight;

    // Three.js primitives
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.clock = new THREE.Clock();

    // Visual options
    this.cutawayMode = 'glass'; // 'glass', 'section', 'solid', 'xray'
    this.overlays = {
      callouts: true,
      combustionFx: true,
      gasFlow: true,
      isolateCyl: null // cylinder id or null
    };

    // Meshes and groups
    this.rootGroup = new THREE.Group();
    this.crankshaftGroup = new THREE.Group();
    this.camshaftsGroup = new THREE.Group();
    this.blockGroup = new THREE.Group();
    this.valvetrainGroup = new THREE.Group();
    this.flywheelMesh = null;
    this.timingDriveGroup = new THREE.Group();
    this.feadGroup = new THREE.Group();
    this.feadPulleys = [];
    this.feadCrankPulley = null;
    this.feadWaterPumpPulley = null;
    this.feadAlternatorPulley = null;
    this.feadAcPulley = null;
    this.feadTensionerPulley = null;
    this.feadTensionerArm = null;
    this.feadAcTensionerPulley = null;
    this.feadAcTensionerArm = null;
    this.feadIdlerPulley = null;
    this.serpentineBeltMesh = null;
    this.feadBelt1Mesh = null;
    this.feadBelt2Mesh = null;
    this.phaserRotors = [];
    this.particlesGroup = new THREE.Group();
    this.calloutsGroup = new THREE.Group();
    this.turboGroup = new THREE.Group();
    this.exhaustHeadersGroup = new THREE.Group();
    this.intercoolerGroup = new THREE.Group();
    this.coinGroup = new THREE.Group();
    this.fuelSystemGroup = new THREE.Group();
    this.catalyticGroup = new THREE.Group();
    this.lubricationGroup = new THREE.Group();
    this.egrGroup = new THREE.Group();
    this.turboImpellers = [];
    this.standingCoin = null;
    this.scvFlaps = [];
    this.isEcoMode = false;

    // Sub-assemblies for Exploded View & Thermal mapping
    this.explodedAssemblies = {
      turbos: [],
      intercoolers: [],
      exhausts: [],
      valvetrainR: null,
      valvetrainL: null,
      blockSlabs: [],
      fuelSystem: [],
      catalytic: [],
      lubrication: [],
      egr: [],
      fead: []
    };
    this.exhaustRunners = [];
    this.turbineHousings = [];

    // Flagship Feature States
    this.explodedFactor = 0.0;
    this.isThermalMode = false;
    this.isAutoTour = false;
    this.tourProgress = 0.0;

    // Interactive 3D Raycasting & Part Inspector
    this.isInspectorEnabled = false; // Default off so hover popups don't distract or annoy user
    this.isOrbiting = false;
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(-999, -999);
    this.interactiveMeshes = [];
    this.hoveredMesh = null;
    this.onPartHover = null; // (partInfo) => {}
    this.onPartClick = null; // (partInfo) => {}

    // Cylinders dynamic parts cache: { id, pistonGroup, rodGroup, inValves, exValves, inSprings, exSprings, sparkGlow, fireMesh, pointLight }
    this.cylinderMeshes = [];

    // Shared materials
    this.materials = {};

    // Clipping plane for section cutaway
    this.sectionClipPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.05);

    // Gas flow particles
    this.intakeParticles = [];
    this.exhaustParticles = [];

    // Camera preset targets (including Rolls-Royce Turbo, Coin Test, and Tour)
    this.cameraPresets = {
      hero:    { pos: new THREE.Vector3(4.8, 3.8, 5.2),  target: new THREE.Vector3(0, 0.6, 0) },
      front:   { pos: new THREE.Vector3(0, 1.2, 6.2),    target: new THREE.Vector3(0, 0.5, 0) },
      side:    { pos: new THREE.Vector3(6.5, 1.2, 0.0),  target: new THREE.Vector3(0, 0.4, 0) },
      valley:  { pos: new THREE.Vector3(0, 5.8, 0.2),    target: new THREE.Vector3(0, 0.8, 0) },
      coin:    { pos: new THREE.Vector3(0.5, 2.3, 1.4),  target: new THREE.Vector3(0, 1.82, 0.4) },
      turbo:   { pos: new THREE.Vector3(4.2, 1.8, 0.8),  target: new THREE.Vector3(2.28, 1.35, -0.25) },
      cyl1:    { pos: new THREE.Vector3(1.8, 2.2, 3.2),  target: new THREE.Vector3(0.8, 1.4, 2.8) },
      crank:   { pos: new THREE.Vector3(3.2, -0.6, 2.2), target: new THREE.Vector3(0, -0.2, 0) },
      dohc:    { pos: new THREE.Vector3(2.5, 4.2, 2.0),  target: new THREE.Vector3(0.8, 2.2, 1.0) },
      tour:    { pos: new THREE.Vector3(5.2, 3.2, 5.0),  target: new THREE.Vector3(0, 0.8, 0) }
    };

    this._init();
  }

  _init() {
    // 1. Scene - Apple Studio Day Mode Default (Bright & Crisp)
    this.scene = new THREE.Scene();
    this.currentTheme = 'light';
    this.scene.background = new THREE.Color(0xf5f5f7);
    this.scene.fog = new THREE.FogExp2(0xf5f5f7, 0.015);

    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.1, 100);
    const hero = this.cameraPresets.hero;
    this.camera.position.copy(hero.pos);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;
    this.container.appendChild(this.renderer.domElement);

    // 4. Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.copy(hero.target);
    this.controls.maxDistance = 25;
    this.controls.minDistance = 1.2;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.15;
    this.controls.addEventListener('start', () => { this.isOrbiting = true; });
    this.controls.addEventListener('end', () => { this.isOrbiting = false; });

    // 5. Lighting & Studio Environment
    this._setupLighting();

    // 6. Materials
    this._initMaterials();

    // 7. Assemble 3D Engine Geometry
    this.scene.add(this.rootGroup);
    this.rootGroup.add(this.crankshaftGroup);
    this.rootGroup.add(this.camshaftsGroup);
    this.rootGroup.add(this.blockGroup);
    this.rootGroup.add(this.valvetrainGroup);
    this.rootGroup.add(this.timingDriveGroup);
    this.rootGroup.add(this.feadGroup);
    this.rootGroup.add(this.turboGroup);
    this.rootGroup.add(this.exhaustHeadersGroup);
    this.rootGroup.add(this.intercoolerGroup);
    this.rootGroup.add(this.coinGroup);
    this.rootGroup.add(this.fuelSystemGroup);
    this.rootGroup.add(this.catalyticGroup);
    this.rootGroup.add(this.lubricationGroup);
    this.rootGroup.add(this.egrGroup);
    this.rootGroup.add(this.particlesGroup);
    this.rootGroup.add(this.calloutsGroup);

    this._buildCrankshaft();
    this._buildCylindersAndPistons();
    this._buildEngineBlock();
    this._buildQuadCamValvetrain();
    this._buildTimingDrive();
    this._buildAccessoryBeltDrive();
    this._buildTwinTurbochargers();
    this._buildExhaustHeaders();
    this._buildIntercoolersAndPlenums();
    this._buildGdiFuelSystem();
    this._buildCatalyticConverters();
    this._buildLubricationSystem();
    this._buildCooledEgrSystem();
    this._buildStandingCoin();
    this._buildGasParticles();
    this._buildCallouts();
    this._buildStudioFloor();

    // 8. Pointer Event Listeners for Raycast Part Inspection
    this.renderer.domElement.addEventListener('pointermove', (e) => this._onPointerMove(e));
    this.renderer.domElement.addEventListener('click', (e) => this._onPointerClick(e));

    // Handle Resize
    window.addEventListener('resize', () => this.onWindowResize());
  }

  _setupLighting() {
    // Ambient light - Bright & even in Day Mode
    this.ambientLight = new THREE.AmbientLight(0xffffff, 1.6);
    this.scene.add(this.ambientLight);

    // Key Light (Crisp studio light from top-right)
    this.keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    this.keyLight.position.set(6, 10, 8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 25;
    this.keyLight.shadow.camera.left = -5;
    this.keyLight.shadow.camera.right = 5;
    this.keyLight.shadow.camera.top = 5;
    this.keyLight.shadow.camera.bottom = -5;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    // Fill Light (Soft light for reflection and cavity fill)
    this.fillLight = new THREE.DirectionalLight(0xf0f4f8, 1.2);
    this.fillLight.position.set(-6, 6, -6);
    this.scene.add(this.fillLight);

    this.blueRim = new THREE.DirectionalLight(0x4fc3f7, 1.0);
    this.blueRim.position.set(-8, 3, 5);
    this.scene.add(this.blueRim);

    // Under-Light (Bounces light up from ground into crankcase)
    this.groundLight = new THREE.DirectionalLight(0xffffff, 0.85);
    this.groundLight.position.set(0, -6, 0);
    this.scene.add(this.groundLight);
  }

  _initMaterials() {
    // Polished Billet Steel / Crankshaft
    this.materials.crankshaft = new THREE.MeshStandardMaterial({
      color: 0xd8d8d8,
      metalness: 0.92,
      roughness: 0.18,
      envMapIntensity: 1.5
    });

    // Connecting Rods (Forged Shot-Peened H-Beam)
    this.materials.rod = new THREE.MeshStandardMaterial({
      color: 0x9099a2,
      metalness: 0.85,
      roughness: 0.32
    });

    // Pistons (T6 Aluminum with Bronze Wristpin)
    this.materials.piston = new THREE.MeshStandardMaterial({
      color: 0xdddddd,
      metalness: 0.88,
      roughness: 0.22
    });

    this.materials.wristPin = new THREE.MeshStandardMaterial({
      color: 0xb08d57, // Bronze
      metalness: 0.95,
      roughness: 0.25
    });

    // Cylinder Liners (Cast Iron Honed Bore)
    this.materials.liner = new THREE.MeshStandardMaterial({
      color: 0x60656e,
      metalness: 0.7,
      roughness: 0.35,
      side: THREE.DoubleSide
    });

    // Camshafts & Gears (Hardened Nitrided Steel)
    this.materials.camshaft = new THREE.MeshStandardMaterial({
      color: 0xb5bcc7,
      metalness: 0.92,
      roughness: 0.2
    });

    this.materials.gear = new THREE.MeshStandardMaterial({
      color: 0x4a4f55,
      metalness: 0.88,
      roughness: 0.35
    });

    // FEAD Multi-Ribbed Serpentine Belt (Synthetic EPDM with Aramid Cords)
    this.materials.belt = new THREE.MeshStandardMaterial({
      color: 0x18191c,
      metalness: 0.12,
      roughness: 0.82
    });

    // Torsional Vibration Damper (Vulcanized Shear Elastomer Ring)
    this.materials.tvdDamper = new THREE.MeshStandardMaterial({
      color: 0x141518,
      metalness: 0.05,
      roughness: 0.92
    });

    // Hard-Anodized Aluminum Accessory Pulleys
    this.materials.pulleyAlloy = new THREE.MeshStandardMaterial({
      color: 0x7e8894,
      metalness: 0.88,
      roughness: 0.28
    });

    // Alternator High-Purity Copper Stator Windings
    this.materials.copperWinding = new THREE.MeshStandardMaterial({
      color: 0xb87333,
      metalness: 0.72,
      roughness: 0.38
    });

    // Valves: Intake (Polished Steel) & Exhaust (Heat-Treated Titanium Bronze)
    this.materials.intakeValve = new THREE.MeshStandardMaterial({
      color: 0x64b5f6,
      metalness: 0.9,
      roughness: 0.2
    });

    this.materials.exhaustValve = new THREE.MeshStandardMaterial({
      color: 0xff8a65,
      metalness: 0.85,
      roughness: 0.3
    });

    this.materials.spring = new THREE.MeshStandardMaterial({
      color: 0xe0e0e0,
      metalness: 0.95,
      roughness: 0.25
    });

    // DOHC Cylinder Head Casting (Aerospace Aluminum Alloy)
    this.materials.cylinderHead = new THREE.MeshStandardMaterial({
      color: 0x3d434d,
      metalness: 0.85,
      roughness: 0.32
    });

    // Hydraulic Bucket Tappet (Mirror-Polished Starlight Chrome)
    this.materials.tappet = new THREE.MeshStandardMaterial({
      color: 0xf0f4f8,
      metalness: 0.98,
      roughness: 0.08
    });

    // Engine Block Material Variants:
    // 1. Refraction Glass Block
    this.materials.blockGlass = new THREE.MeshPhysicalMaterial({
      color: 0x243242,
      metalness: 0.05,
      roughness: 0.12,
      transmission: 0.88,
      ior: 1.48,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });

    // 2. Solid Anodized Titanium Block
    this.materials.blockSolid = new THREE.MeshStandardMaterial({
      color: 0x1f242c,
      metalness: 0.85,
      roughness: 0.35
    });

    // 3. Section Cutaway Material (clipping plane enabled)
    this.materials.blockSection = new THREE.MeshStandardMaterial({
      color: 0x2a313d,
      metalness: 0.8,
      roughness: 0.3,
      clippingPlanes: [this.sectionClipPlane],
      clipShadows: true
    });

    // 4. CAD X-Ray Wireframe Hologram
    this.materials.blockXray = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      wireframe: true,
      transparent: true,
      opacity: 0.4
    });

    // Flywheel
    this.materials.flywheel = new THREE.MeshStandardMaterial({
      color: 0x333842,
      metalness: 0.9,
      roughness: 0.35
    });

    // Spark Plug Ceramic & Hex
    this.materials.sparkCeramic = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.1 });
    this.materials.sparkMetal = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.9, roughness: 0.2 });

    // Spark Flash (Glow)
    this.materials.sparkPlasma = new THREE.MeshBasicMaterial({
      color: 0x64d2ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending
    });

    // In-Cylinder Combustion Fire
    this.materials.fire = new THREE.MeshBasicMaterial({
      color: 0xff5722,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    // Rolls-Royce Starlight Mirror-Polished Chrome
    this.materials.starlightChrome = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.98,
      roughness: 0.05,
      envMapIntensity: 2.0
    });

    // Rolls-Royce Goodwood Piano Black
    this.materials.pianoBlack = new THREE.MeshStandardMaterial({
      color: 0x0c0c0e,
      metalness: 0.25,
      roughness: 0.06
    });

    // Twin Turbochargers (Turbine & Compressor)
    this.materials.turboTurbine = new THREE.MeshStandardMaterial({
      color: 0x2c2e33,
      metalness: 0.82,
      roughness: 0.48
    });

    this.materials.turboCompressor = new THREE.MeshStandardMaterial({
      color: 0xf0f4f8,
      metalness: 0.95,
      roughness: 0.12
    });

    // Tuned Tubular Stainless Steel Exhaust Headers (Exhaust Manifolds)
    this.materials.exhaustHeader = new THREE.MeshStandardMaterial({
      color: 0xa89580,
      metalness: 0.88,
      roughness: 0.28
    });

    // Historic 1906 Rolls-Royce Silver Coin (Standing Coin Test)
    this.materials.silverCoin = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.98,
      roughness: 0.06
    });

    // Water-to-Air Charge Coolers (Intercoolers)
    this.materials.intercooler = new THREE.MeshStandardMaterial({
      color: 0xd8dde6,
      metalness: 0.86,
      roughness: 0.22
    });

    // EngineLab: nenhum logotipo/imagem externa é distribuído; placa genérica sem marca.
    this.materials.rrBadge = new THREE.MeshStandardMaterial({ color: 0x34444f, metalness: .7, roughness: .3 });

  }

  _buildStudioFloor() {
    if (this.gridHelper) this.scene.remove(this.gridHelper);
    if (this.groundPad) this.scene.remove(this.groundPad);

    const isLight = this.currentTheme === 'light';

    // Studio grid
    const grid1 = isLight ? 0xd2d2d7 : 0x2c2c2e;
    const grid2 = isLight ? 0xe5e5ea : 0x121214;
    this.gridHelper = new THREE.GridHelper(30, 60, grid1, grid2);
    this.gridHelper.position.y = -1.8;
    this.scene.add(this.gridHelper);

    // Circular ground pad with soft shadow reception
    const padGeo = new THREE.CylinderGeometry(8, 8.5, 0.1, 48);
    const padMat = new THREE.MeshStandardMaterial({
      color: isLight ? 0xededf0 : 0x070709,
      roughness: 0.85,
      metalness: 0.15
    });
    this.groundPad = new THREE.Mesh(padGeo, padMat);
    this.groundPad.position.y = -1.85;
    this.groundPad.receiveShadow = true;
    this.scene.add(this.groundPad);
  }

  _buildCrankshaft() {
    this.crankshaftGroup.position.set(0, 0, 0);

    const crankLength = (CYLINDERS.length / 2) * CYL_SPACING; // ~6.9 units
    const zStart = (crankLength / 2) - (CYL_SPACING / 2); // front-most throw

    // Main central shaft line
    const mainJournalRadius = 0.24;
    const pinRadius = 0.20;
    const pinWidth = 0.38;
    const webThickness = 0.12;

    // Build 6 throws
    // Pin throw angles: 0°, 240°, 120°, 120°, 240°, 0°
    const throwAngles = [-30, 210, 90, 90, 210, -30];

    // Front Main Journal (#1) before Throw 1
    const frontMainGeo = new THREE.CylinderGeometry(mainJournalRadius, mainJournalRadius, 0.26, 24);
    frontMainGeo.rotateX(Math.PI / 2);
    const frontMainMesh = new THREE.Mesh(frontMainGeo, this.materials.crankshaft);
    frontMainMesh.position.set(0, 0, zStart + 0.38);
    frontMainMesh.userData.partInfo = {
      name: "Front Main Bearing Journal",
      metallurgy: "Nitro-Carburized 42CrMo4 Alloy Steel",
      tempK: "365 K",
      massGrams: "4,200 g",
      toleranceMm: "±0.002 mm",
      heritageNote: "Tri-metal lead-indium bearing shells with pressurized hydrodynamic oil wedge"
    };
    this.interactiveMeshes.push(frontMainMesh);
    this.crankshaftGroup.add(frontMainMesh);

    for (let i = 0; i < 6; i++) {
      const pinZ = zStart - i * CYL_SPACING;
      const angleRad = degToRad(throwAngles[i]);

      // Intermediate Main Bearing Journals (#2, #3, #4, #5, #6) between adjacent throws
      if (i < 5) {
        const interJournalZ = pinZ - CYL_SPACING / 2;
        const interGeo = new THREE.CylinderGeometry(mainJournalRadius, mainJournalRadius, 0.52, 24);
        interGeo.rotateX(Math.PI / 2);
        const interMesh = new THREE.Mesh(interGeo, this.materials.crankshaft);
        interMesh.position.set(0, 0, interJournalZ);
        interMesh.userData.partInfo = {
          name: `Main Bearing Journal #${i + 2}`,
          metallurgy: "Induction-Hardened 42CrMo4 Micro-Alloy Steel",
          tempK: "368 K",
          massGrams: "4,150 g",
          toleranceMm: "±0.002 mm",
          heritageNote: "Cross-drilled pressurized oil galleys lubricating adjacent connecting rod journals"
        };
        this.interactiveMeshes.push(interMesh);
        this.crankshaftGroup.add(interMesh);
      }

      // Crankpin group (rotates at throw angle around crank centerline)
      const throwSubGroup = new THREE.Group();
      throwSubGroup.position.set(0, 0, pinZ);
      throwSubGroup.rotation.z = angleRad;

      // Crankpin cylinder offset by radius R
      const pinGeo = new THREE.CylinderGeometry(pinRadius, pinRadius, pinWidth, 24);
      pinGeo.rotateX(Math.PI / 2);
      const pinMesh = new THREE.Mesh(pinGeo, this.materials.crankshaft);
      pinMesh.position.set(0, R, 0);
      pinMesh.userData.partInfo = {
        name: `Crankpin Throw #${i + 1} (${throwAngles[i]}°)`,
        metallurgy: "42CrMo4 Quenched & Tempered Micro-Alloy",
        tempK: "375 K",
        massGrams: "5,800 g",
        toleranceMm: "±0.002 mm",
        heritageNote: "120° symmetric throw indexing; primary & secondary balance"
      };
      this.interactiveMeshes.push(pinMesh);
      throwSubGroup.add(pinMesh);

      // Front & Rear Crank Webs with Counterweights
      for (const zOff of [-pinWidth / 2 - webThickness / 2, pinWidth / 2 + webThickness / 2]) {
        // Upper web connecting journal to pin
        const webArmGeo = new THREE.BoxGeometry(0.32, R + 0.2, webThickness);
        const webArm = new THREE.Mesh(webArmGeo, this.materials.crankshaft);
        webArm.position.set(0, R / 2, zOff);
        throwSubGroup.add(webArm);

        // Counterweight (heavy lobe opposite to crankpin)
        const cwGeo = new THREE.CylinderGeometry(0.58, 0.58, webThickness, 16, 1, false, Math.PI * 0.7, Math.PI * 0.6);
        cwGeo.rotateZ(Math.PI / 2);
        const cwMesh = new THREE.Mesh(cwGeo, this.materials.crankshaft);
        cwMesh.position.set(0, -0.32, zOff);
        cwMesh.scale.set(1.2, 0.7, 1.0);
        cwMesh.userData.partInfo = {
          name: `Crankshaft Counterweight (Throw #${i + 1})`,
          metallurgy: "Precision Dynamic Balanced Forged Steel",
          tempK: "360 K",
          massGrams: "4,650 g",
          toleranceMm: "±0.010 mm",
          heritageNote: "Precision-milled lightening pockets for minimal rotating inertia"
        };
        this.interactiveMeshes.push(cwMesh);
        throwSubGroup.add(cwMesh);
      }

      this.crankshaftGroup.add(throwSubGroup);
    }

    // Rear main journal & Flywheel
    const rearZ = zStart - 5 * CYL_SPACING - 0.45;
    const rearMainGeo = new THREE.CylinderGeometry(mainJournalRadius, mainJournalRadius, 0.4, 24);
    rearMainGeo.rotateX(Math.PI / 2);
    const rearMain = new THREE.Mesh(rearMainGeo, this.materials.crankshaft);
    rearMain.position.set(0, 0, rearZ);
    this.crankshaftGroup.add(rearMain);

    // Billet Steel Flywheel with Ring Gear
    const flywheelGeo = new THREE.CylinderGeometry(1.45, 1.45, 0.28, 48);
    flywheelGeo.rotateX(Math.PI / 2);
    this.flywheelMesh = new THREE.Mesh(flywheelGeo, this.materials.flywheel);
    this.flywheelMesh.position.set(0, 0, rearZ - 0.25);
    this.flywheelMesh.userData.partInfo = {
      name: "Billet Steel Flywheel",
      metallurgy: "Forged Steel with Induction-Hardened Ring Gear",
      tempK: "340 K",
      massGrams: "14,500 g",
      toleranceMm: "±0.005 mm",
      heritageNote: "High-inertia rotational dampener ensuring velvety idle speed stability"
    };
    this.interactiveMeshes.push(this.flywheelMesh);
    this.crankshaftGroup.add(this.flywheelMesh);

    // Ring gear teeth ring
    const ringGeo = new THREE.TorusGeometry(1.44, 0.05, 8, 72);
    const ringMesh = new THREE.Mesh(ringGeo, this.materials.gear);
    ringMesh.position.set(0, 0, rearZ - 0.25);
    this.crankshaftGroup.add(ringMesh);

    // Front Crankshaft Snout & Seal Collar
    const frontZ = zStart + 0.45;
    const damperGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 24);
    damperGeo.rotateX(Math.PI / 2);
    const damperMesh = new THREE.Mesh(damperGeo, this.materials.crankshaft);
    damperMesh.position.set(0, 0, frontZ);
    damperMesh.userData.partInfo = {
      name: "Front Crankshaft Snout & Seal Collar",
      metallurgy: "Precision Ground 42CrMo4 Alloy Steel",
      tempK: "350 K",
      massGrams: "2,200 g",
      toleranceMm: "±0.002 mm",
      heritageNote: "Hardened crank nose piloting the FEAD harmonic balancer and timing drive gear"
    };
    this.interactiveMeshes.push(damperMesh);
    this.crankshaftGroup.add(damperMesh);

    const crankTimingGearGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.18, 28);
    crankTimingGearGeo.rotateX(Math.PI / 2);
    const crankTimingGear = new THREE.Mesh(crankTimingGearGeo, this.materials.gear);
    crankTimingGear.position.set(0, 0, frontZ - 0.2);
    this.crankshaftGroup.add(crankTimingGear);
  }

  _buildCylindersAndPistons() {
    const crankLength = 6 * CYL_SPACING;
    const zStart = (crankLength / 2) - (CYL_SPACING / 2);

    this.cylinderMeshes = [];

    CYLINDERS.forEach(cyl => {
      const pinIndex = cyl.pin - 1;
      const baseZ = zStart - pinIndex * CYL_SPACING;
      // Slight Z-offset so Bank 1 and Bank 2 connecting rods fit side-by-side on same crankpin
      const zOffset = cyl.bank === 'R' ? 0.08 : -0.08;
      const cylZ = baseZ + zOffset;

      const bankAngleRad = degToRad(cyl.bankAngle); // +30° or -30°

      // Piston Assembly Group
      const pistonGroup = new THREE.Group();

      // 1. Piston Slipper Skirt & Pin Boss Body (Ganesan Section 12.6.1, p. 367)
      const pistonRadius = BORE * 0.48; // ~0.42
      const pistonHeight = 0.52;
      const pistonGeo = new THREE.CylinderGeometry(pistonRadius, pistonRadius, pistonHeight, 32);
      const pistonMesh = new THREE.Mesh(pistonGeo, this.materials.piston);
      pistonMesh.castShadow = true;
      pistonMesh.userData.partInfo = {
        name: `Low-Friction Slipper Piston (Cylinder #${cyl.id})`,
        metallurgy: "Forged T6 High-Silicon Aluminum Alloy (AlSi12CuNiMg) with Graphite Coated Skirt",
        tempK: "460 K",
        massGrams: "410 g",
        toleranceMm: "±0.003 mm",
        heritageNote: "Ganesan p. 367: Shortened slipper skirt with reduced surface contact area minimizes mechanical friction (mmep) and inertia loading"
      };
      this.interactiveMeshes.push(pistonMesh);
      pistonGroup.add(pistonMesh);

      // 2. Ganesan Toroidal Squish Combustion Chamber Bowl (Ganesan Sec. 11.18.1, Fig. 11.19d & Sec. 20.6.1, p. 669)
      const bowlGroup = new THREE.Group();
      bowlGroup.position.y = pistonHeight / 2;

      // Annular squish quench land (70% squish area, Ganesan p. 700)
      const squishLandGeo = new THREE.CylinderGeometry(pistonRadius, pistonRadius, 0.02, 32);
      const squishLand = new THREE.Mesh(squishLandGeo, this.materials.piston);
      squishLand.position.y = 0.01;
      bowlGroup.add(squishLand);

      // Recessed Toroidal Donut Bowl Cavity (creates vertical smoke-ring vortex)
      const bowlTorusGeo = new THREE.TorusGeometry(0.20, 0.07, 16, 32);
      bowlTorusGeo.rotateX(Math.PI / 2);
      const ceramicBowlMat = new THREE.MeshStandardMaterial({
        color: 0xc89d6c, // Thermal barrier ceramic bronze coating
        metalness: 0.25,
        roughness: 0.4
      });
      const bowlTorus = new THREE.Mesh(bowlTorusGeo, ceramicBowlMat);
      bowlTorus.position.y = -0.01;
      bowlTorus.userData.partInfo = {
        name: `Toroidal Squish Combustion Bowl (Cylinder #${cyl.id})`,
        metallurgy: "Plasma-Sprayed Zirconia Thermal Barrier Coating (TBC) on Crown",
        tempK: "480 K",
        massGrams: "75 g",
        toleranceMm: "±0.002 mm",
        heritageNote: "Ganesan Fig. 11.19(d) & 20.24: Toroidal donut cavity with 70% squish area generates high-velocity air vortex for ultra-lean stratified combustion"
      };
      this.interactiveMeshes.push(bowlTorus);
      bowlGroup.add(bowlTorus);

      // Central conical pip in the toroidal bowl (aerodynamic vortex guide)
      const pipGeo = new THREE.ConeGeometry(0.08, 0.08, 16);
      const pipMesh = new THREE.Mesh(pipGeo, ceramicBowlMat);
      pipMesh.position.y = 0.02;
      pipMesh.userData.partInfo = {
        name: `Combustion Bowl Central Deflector Pip`,
        metallurgy: "Heat-Resistant Nickel-Chromium Alloy Inlay",
        tempK: "510 K",
        massGrams: "25 g",
        toleranceMm: "±0.001 mm",
        heritageNote: "Guides fuel spray into toroidal circulation without wall impingement (Ganesan p. 355)"
      };
      this.interactiveMeshes.push(pipMesh);
      bowlGroup.add(pipMesh);

      pistonGroup.add(bowlGroup);

      // Piston Rings (3 ring grooves)
      for (let r = 0; r < 3; r++) {
        const ringGeo = new THREE.TorusGeometry(pistonRadius + 0.005, 0.012, 6, 32);
        const ring = new THREE.Mesh(ringGeo, this.materials.gear);
        ring.position.y = 0.18 - r * 0.06;
        pistonGroup.add(ring);
      }

      // Wrist Pin (Bronze)
      const pinGeo = new THREE.CylinderGeometry(0.09, 0.09, pistonRadius * 1.8, 16);
      pinGeo.rotateX(Math.PI / 2);
      const pinMesh = new THREE.Mesh(pinGeo, this.materials.wristPin);
      pinMesh.position.y = 0.0; // Co-axial alignment with connecting rod small-end bushing (Ganesan Sec. 12.6.1)
      pinMesh.userData.partInfo = {
        name: `Floating Wrist Pin (Cylinder #${cyl.id})`,
        metallurgy: "Case-Hardened 16MnCr5 Alloy Steel with Diamond-Like Carbon (DLC)",
        tempK: "440 K",
        massGrams: "115 g",
        toleranceMm: "±0.001 mm",
        heritageNote: "Full-floating gudgeon pin retained with high-tensile wire circlips"
      };
      this.interactiveMeshes.push(pinMesh);
      pistonGroup.add(pinMesh);

      // In-Cylinder Combustion Fireball (inside combustion chamber at top of piston)
      const fireGeo = new THREE.SphereGeometry(pistonRadius * 0.9, 16, 12);
      const fireMesh = new THREE.Mesh(fireGeo, this.materials.fire.clone());
      fireMesh.position.y = 0.35;
      fireMesh.visible = false;
      pistonGroup.add(fireMesh);

      // In-Cylinder Spark Light (dynamic point light)
      const cylLight = new THREE.PointLight(0xff7700, 0, 3.5);
      cylLight.position.y = 0.45;
      pistonGroup.add(cylLight);

      this.rootGroup.add(pistonGroup);

      // Connecting Rod Assembly Group
      const rodGroup = new THREE.Group();

      // H-Beam central shaft
      const rodWidth = 0.16;
      const rodDepth = 0.12;
      const rodShaftGeo = new THREE.BoxGeometry(rodWidth, L, rodDepth);
      const rodShaft = new THREE.Mesh(rodShaftGeo, this.materials.rod);
      rodShaft.position.y = L / 2;
      rodShaft.userData.partInfo = {
        name: `H-Beam Connecting Rod (Cylinder #${cyl.id})`,
        metallurgy: "Forged & Shot-Peened 34CrNiMo6 High-Strength Alloy Steel",
        tempK: "410 K",
        massGrams: "620 g",
        toleranceMm: "±0.004 mm",
        heritageNote: "Fracture-split cracked big end journal ensuring 100% molecular mating accuracy"
      };
      this.interactiveMeshes.push(rodShaft);
      rodGroup.add(rodShaft);

      // Big End (around crankpin)
      const bigEndGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 24);
      bigEndGeo.rotateX(Math.PI / 2);
      const bigEnd = new THREE.Mesh(bigEndGeo, this.materials.rod);
      rodGroup.add(bigEnd);

      // Small End (around wristpin)
      const smallEndGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.14, 20);
      smallEndGeo.rotateX(Math.PI / 2);
      const smallEnd = new THREE.Mesh(smallEndGeo, this.materials.rod);
      smallEnd.position.y = L;
      rodGroup.add(smallEnd);

      this.rootGroup.add(rodGroup);

      // Store in cylinder dynamic cache
      this.cylinderMeshes.push({
        id: cyl.id,
        bank: cyl.bank,
        pin: cyl.pin,
        throwAngle: cyl.throwAngle,
        bankAngleRad,
        cylZ,
        pistonGroup,
        rodGroup,
        fireMesh,
        cylLight,
        inValves: [],
        exValves: [],
        inSprings: [],
        exSprings: [],
        sparkGlow: null
      });
    });
  }

  _buildEngineBlock() {
    this.blockGroup.clear();

    const crankLength = 6 * CYL_SPACING;
    const zStart = (crankLength / 2) - (CYL_SPACING / 2);

    // 12 Cast Iron Cylinder Liners (Sleeves)
    CYLINDERS.forEach(cyl => {
      const pinIndex = cyl.pin - 1;
      const baseZ = zStart - pinIndex * CYL_SPACING;
      const zOffset = cyl.bank === 'R' ? 0.08 : -0.08;
      const cylZ = baseZ + zOffset;
      const bankAngleRad = degToRad(cyl.bankAngle);

      const linerRadius = BORE * 0.505; // ~0.444
      const linerHeight = 1.55;
      const linerGeo = new THREE.CylinderGeometry(linerRadius + 0.025, linerRadius, linerHeight, 32, 1, true);

      const liner = new THREE.Mesh(linerGeo, this.materials.liner);
      // Position liner along cylinder bank axis so it terminates flush at block deck (u = 2.40)
      const linerCenterDist = 1.62; // bounds: 0.845 to 2.395 (clears crank throws, terminates at deck)
      liner.position.set(
        Math.sin(bankAngleRad) * linerCenterDist,
        Math.cos(bankAngleRad) * linerCenterDist,
        cylZ
      );
      liner.rotation.z = -bankAngleRad;
      liner.userData.partInfo = {
        name: `Cylinder Liner #${cyl.id}`,
        metallurgy: "Centrifugally Cast Nodular Iron (Nikasil Bore)",
        tempK: "450 K",
        massGrams: "1,120 g",
        toleranceMm: "±0.003 mm",
        heritageNote: "Cross-hatch plateau honed cylinder bore ensuring microscopic oil retention"
      };
      this.interactiveMeshes.push(liner);
      this.blockGroup.add(liner);
    });

    // 60° V-Angle Outer Monoblock Casting (styled to match glass/section/solid)
    const blockMat = this._getCurrentBlockMaterial();

    // Crankcase lower saddle
    const crankcaseGeo = new THREE.CylinderGeometry(1.2, 1.25, crankLength + 0.4, 28, 1, false, Math.PI * 0.8, Math.PI * 1.4);
    crankcaseGeo.rotateX(Math.PI / 2);
    const crankcase = new THREE.Mesh(crankcaseGeo, blockMat);
    crankcase.position.set(0, -0.2, 0);
    crankcase.userData.partInfo = {
      name: "Deep-Skirt Crankcase Saddle",
      metallurgy: "High-Purity Cast Aluminum-Silicon Alloy (AlSi7Mg)",
      tempK: "360 K",
      massGrams: "28,500 g",
      toleranceMm: "±0.015 mm",
      heritageNote: "Cross-bolted main bearing caps for exceptional bottom-end torsional rigidity"
    };
    this.interactiveMeshes.push(crankcase);
    this.blockGroup.add(crankcase);

    // Right Bank outer casting slab (terminates at deck joint u = 2.35)
    const bankWallHeight = 1.45;
    const bankRGeo = new THREE.BoxGeometry(0.22, bankWallHeight, crankLength + 0.2);
    const bankR = new THREE.Mesh(bankRGeo, blockMat);
    const bRu = 1.62, bRv = 0.44;
    const bRx = bRu * Math.sin(BANK_ANGLE) + bRv * Math.cos(BANK_ANGLE);
    const bRy = bRu * Math.cos(BANK_ANGLE) - bRv * Math.sin(BANK_ANGLE);
    bankR.position.set(bRx, bRy, 0);
    bankR.rotation.z = -BANK_ANGLE;
    bankR.userData.partInfo = {
      name: "Bank 1 (Right) Outer Monoblock Wall",
      metallurgy: "AlSi7Mg T6 Structural Core",
      tempK: "370 K",
      massGrams: "18,400 g",
      toleranceMm: "±0.020 mm",
      heritageNote: "Integrated water jacket cooling channels enveloping all 6 cylinders"
    };
    this.interactiveMeshes.push(bankR);
    this.blockGroup.add(bankR);

    // Left Bank outer casting slab (terminates at deck joint u = 2.35)
    const bankLGeo = new THREE.BoxGeometry(0.22, bankWallHeight, crankLength + 0.2);
    const bankL = new THREE.Mesh(bankLGeo, blockMat);
    const bLu = 1.62, bLv = -0.44;
    const bLx = bLu * Math.sin(-BANK_ANGLE) + bLv * Math.cos(-BANK_ANGLE);
    const bLy = bLu * Math.cos(-BANK_ANGLE) - bLv * Math.sin(-BANK_ANGLE);
    bankL.position.set(bLx, bLy, 0);
    bankL.rotation.z = BANK_ANGLE;
    bankL.userData.partInfo = {
      name: "Bank 2 (Left) Outer Monoblock Wall",
      metallurgy: "AlSi7Mg T6 Structural Core",
      tempK: "370 K",
      massGrams: "18,400 g",
      toleranceMm: "±0.020 mm",
      heritageNote: "Integrated high-flow coolant passageways dampening mechanical resonance"
    };
    this.interactiveMeshes.push(bankL);
    this.blockGroup.add(bankL);

    // Front Timing Cover Plate
    const frontCoverGeo = new THREE.BoxGeometry(2.4, 2.8, 0.15);
    const frontCover = new THREE.Mesh(frontCoverGeo, blockMat);
    frontCover.position.set(0, 0.8, zStart + CYL_SPACING * 0.7);
    frontCover.userData.partInfo = {
      name: "Front Timing Chain & Gear Cover",
      metallurgy: "Die-Cast Magnesium-Aluminum Alloy",
      tempK: "345 K",
      massGrams: "4,200 g",
      toleranceMm: "±0.010 mm",
      heritageNote: "Acoustically decoupled timing chest isolating chain drive vibration"
    };
    this.interactiveMeshes.push(frontCover);
    this.blockGroup.add(frontCover);

    // Rear Bellhousing Plate
    const rearCoverGeo = new THREE.BoxGeometry(2.6, 2.8, 0.15);
    const rearCover = new THREE.Mesh(rearCoverGeo, blockMat);
    rearCover.position.set(0, 0.8, -zStart - CYL_SPACING * 0.7);
    rearCover.userData.partInfo = {
      name: "Rear Bellhousing Transmission Interface",
      metallurgy: "High-Tensile Cast Aluminum Alloy",
      tempK: "340 K",
      massGrams: "5,100 g",
      toleranceMm: "±0.010 mm",
      heritageNote: "Precision locating dowels aligning the 8-speed satellite-aided transmission"
    };
    this.interactiveMeshes.push(rearCover);
    this.blockGroup.add(rearCover);

    // Deep finned Oil Sump (Pan) at the bottom
    const sumpGeo = new THREE.BoxGeometry(1.8, 0.65, crankLength + 0.3);
    const sump = new THREE.Mesh(sumpGeo, this.materials.blockSolid);
    sump.position.set(0, -1.35, 0);
    sump.userData.partInfo = {
      name: "Finned Dry-Sump Oil Reservoir Pan",
      metallurgy: "Cast Aluminum with Integral Windage Tray",
      tempK: "365 K",
      massGrams: "7,800 g",
      toleranceMm: "±0.015 mm",
      heritageNote: "Multi-stage scavenge pumps maintaining constant oil pressure under 1.2G lateral loads"
    };
    this.interactiveMeshes.push(sump);
    this.blockGroup.add(sump);

    // Sump cooling fins
    for (let f = -5; f <= 5; f++) {
      const finGeo = new THREE.BoxGeometry(1.82, 0.04, 0.03);
      const fin = new THREE.Mesh(finGeo, this.materials.gear);
      fin.position.set(0, -1.35 + f * 0.05, 0);
      this.blockGroup.add(fin);
    }

    // Save references for Exploded View disassembly
    this.explodedAssemblies.blockSlabs = [
      { mesh: bankR, dir: new THREE.Vector3(1.0, 0.2, 0), basePos: bankR.position.clone() },
      { mesh: bankL, dir: new THREE.Vector3(-1.0, 0.2, 0), basePos: bankL.position.clone() },
      { mesh: frontCover, dir: new THREE.Vector3(0, 0, 1.2), basePos: frontCover.position.clone() },
      { mesh: rearCover, dir: new THREE.Vector3(0, 0, -1.2), basePos: rearCover.position.clone() },
      { mesh: sump, dir: new THREE.Vector3(0, -1.0, 0), basePos: sump.position.clone() }
    ];
  }

  _createCamLobeGeometry() {
    const baseR = 0.12;
    const lift = 0.07;
    const noseR = 0.045;
    const distNose = baseR + lift - noseR; // 0.145

    const sin_a = (baseR - noseR) / distNose;
    const cos_a = Math.sqrt(Math.max(0, 1.0 - sin_a * sin_a));

    const angle_base_top = Math.atan2(baseR * cos_a, baseR * sin_a);
    const angle_base_bot = Math.atan2(-baseR * cos_a, baseR * sin_a);
    const angle_nose_top = Math.atan2(noseR * cos_a, noseR * sin_a);
    const angle_nose_bot = Math.atan2(-noseR * cos_a, noseR * sin_a);

    const shape = new THREE.Shape();
    shape.absarc(0, 0, baseR, angle_base_bot, angle_base_top, false);
    shape.lineTo(distNose + noseR * sin_a, noseR * cos_a);
    shape.absarc(distNose, 0, noseR, angle_nose_top, angle_nose_bot, true);
    shape.lineTo(baseR * sin_a, -baseR * cos_a);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.065,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.005,
      bevelThickness: 0.005
    });
    geo.translate(0, 0, -0.0325);
    return geo;
  }

  _createBearingCapGeometry() {
    const shape = new THREE.Shape();
    const rIn = 0.068;
    const w = 0.22;
    const h = 0.075;

    shape.moveTo(-w / 2, 0);
    shape.lineTo(-w / 2, h);
    shape.lineTo(w / 2, h);
    shape.lineTo(w / 2, 0);
    shape.lineTo(rIn, 0);
    shape.absarc(0, 0, rIn, 0, Math.PI, false);
    shape.lineTo(-w / 2, 0);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelSegments: 1,
      steps: 1,
      bevelSize: 0.004,
      bevelThickness: 0.004
    });
    geo.translate(0, 0, -0.03);
    return geo;
  }

  _buildQuadCamValvetrain() {
    this.valvetrainGroup.clear();
    const crankLength = 6 * CYL_SPACING;
    const zStart = (crankLength / 2) - (CYL_SPACING / 2);

    this.valvetrainBankR = new THREE.Group();
    this.valvetrainBankL = new THREE.Group();
    this.valvetrainGroup.add(this.valvetrainBankR);
    this.valvetrainGroup.add(this.valvetrainBankL);
    this.explodedAssemblies.valvetrainR = this.valvetrainBankR;
    this.explodedAssemblies.valvetrainL = this.valvetrainBankL;

    this.camshaftMeshes = [];

    // Shared high-precision CAD geometries
    const camLobeGeo = this._createCamLobeGeometry();
    const bearingCapGeo = this._createBearingCapGeometry();
    const boltGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.025, 6);
    const camBarGeo = new THREE.CylinderGeometry(0.065, 0.065, crankLength + 0.5, 20);
    camBarGeo.rotateX(Math.PI / 2);
    const camGearGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.10, 32);
    camGearGeo.rotateX(Math.PI / 2);

    const inStemGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.62, 14);
    const inHeadGeo = new THREE.CylinderGeometry(0.16, 0.04, 0.04, 20);
    const exStemGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.62, 14);
    const exHeadGeo = new THREE.CylinderGeometry(0.13, 0.04, 0.04, 20);

    const springSeatGeo = new THREE.CylinderGeometry(0.10, 0.10, 0.02, 16);
    const springRetainerGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.025, 16);
    const tappetGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 20);

    const springCurve = this._createHelicalSpringCurve(0.075, 0.38, 6);
    const springGeo = new THREE.TubeGeometry(springCurve, 40, 0.013, 8, false);

    const u_deck = 2.45;
    const u_cam = 3.19;

    ['R', 'L'].forEach(bank => {
      const isR = bank === 'R';
      const bankAngle = isR ? BANK_ANGLE : -BANK_ANGLE;
      const b_sign = isR ? 1 : -1;
      const targetValvetrainGroup = isR ? this.valvetrainBankR : this.valvetrainBankL;

      const u_x = Math.sin(bankAngle);
      const u_y = Math.cos(bankAngle);
      const v_x = b_sign * Math.cos(bankAngle);
      const v_y = -b_sign * Math.sin(bankAngle);

      const bankCyls = CYLINDERS.filter(c => c.bank === bank);

      // 1. CNC Billet Aluminum Cylinder Head Casting
      const headWidth = 0.78;
      const headHeight = 0.65;
      const headLength = crankLength + 0.35;
      const headGeo = new THREE.BoxGeometry(headWidth, headHeight, headLength);
      const headMesh = new THREE.Mesh(headGeo, this.materials.cylinderHead);
      const u_head = 2.76;
      headMesh.position.set(u_head * u_x, u_head * u_y, 0);
      headMesh.rotation.z = -bankAngle;
      headMesh.userData.partInfo = {
        name: `Bank ${isR ? '1 (Right)' : '2 (Left)'} DOHC 24-Valve Cylinder Head`,
        metallurgy: "Precision CNC Cast AlSi7Mg0.3 Aluminum Alloy with Integrated Water Jackets",
        tempK: "385 K",
        massGrams: "21,800 g",
        toleranceMm: "±0.003 mm",
        heritageNote: "Rigid monoblock head casting housing 24 valves, hydraulic tappets, and twin camshafts"
      };
      this.interactiveMeshes.push(headMesh);
      targetValvetrainGroup.add(headMesh);

      // 2. Dual Camshafts (Intake on inner valley, Exhaust on outer flank)
      const camTypes = [
        { type: 'intake',  v_offset: -0.20, name: `Bank ${isR ? '1' : '2'} Intake Camshaft` },
        { type: 'exhaust', v_offset:  0.20, name: `Bank ${isR ? '1' : '2'} Exhaust Camshaft` }
      ];

      camTypes.forEach(ct => {
        const camX = u_cam * u_x + ct.v_offset * v_x;
        const camY = u_cam * u_y + ct.v_offset * v_y;

        const camShaftGroup = new THREE.Group();
        camShaftGroup.position.set(camX, camY, 0);

        // Main Camshaft Bar
        const camBar = new THREE.Mesh(camBarGeo, this.materials.camshaft);
        camBar.userData.partInfo = {
          name: ct.name,
          metallurgy: "Deep Nitrided Chilled Micro-Alloy Cast Iron",
          tempK: "370 K",
          massGrams: "3,400 g",
          toleranceMm: "±0.002 mm",
          heritageNote: "Dual VVT phasors continuously varying valve overlap for imperceptible torque delivery"
        };
        this.interactiveMeshes.push(camBar);
        camShaftGroup.add(camBar);

        // Camshaft Drive Sprocket at Front
        const camGear = new THREE.Mesh(camGearGeo, this.materials.gear);
        camGear.position.set(0, 0, zStart + 0.32);
        camShaftGroup.add(camGear);

        // 12 Precision Cam Lobes (2 valves per cylinder x 6 cylinders)
        const angle_to_valve = isR ? 240.0 : 300.0;

        bankCyls.forEach(cyl => {
          const pinIndex = cyl.pin - 1;
          const baseZ = zStart - pinIndex * CYL_SPACING;
          const zOffset = b_sign * 0.08;
          const cylZ = baseZ + zOffset;

          const peak_crank = (cyl.firingTdc + (ct.type === 'intake' ? 460 : 260)) % 720;
          const peak_cam = peak_crank / 2.0;
          const lobe_offset_rad = degToRad((angle_to_valve - peak_cam) % 360);

          [cylZ - 0.13, cylZ + 0.13].forEach(valveZ => {
            const lobe = new THREE.Mesh(camLobeGeo, this.materials.camshaft);
            lobe.position.set(0, 0, valveZ);
            lobe.rotation.z = lobe_offset_rad;
            camShaftGroup.add(lobe);
          });
        });

        targetValvetrainGroup.add(camShaftGroup);
        this.camshaftMeshes.push({ cfg: { bank, type: ct.type }, group: camShaftGroup });

        // 7 Camshaft Bearing Bridges & Caps
        const cylZs = bankCyls.map(cyl => {
          const pinIndex = cyl.pin - 1;
          return zStart - pinIndex * CYL_SPACING + b_sign * 0.08;
        });

        const bearingZs = [zStart + 0.18];
        for (let i = 0; i < cylZs.length - 1; i++) {
          bearingZs.push((cylZs[i] + cylZs[i + 1]) / 2.0);
        }
        bearingZs.push(-zStart - 0.18);

        bearingZs.forEach(bz => {
          const capGroup = new THREE.Group();
          capGroup.position.set(camX, camY, bz);
          capGroup.rotation.z = -bankAngle;

          const capMesh = new THREE.Mesh(bearingCapGeo, this.materials.gear);
          capGroup.add(capMesh);

          // Fastening studs
          [-0.07, 0.07].forEach(bx => {
            const bolt = new THREE.Mesh(boltGeo, this.materials.starlightChrome);
            bolt.position.set(bx, 0.08, 0);
            capGroup.add(bolt);
          });

          targetValvetrainGroup.add(capGroup);
        });
      });

      // 3. 24 Valves with Helical Springs & Bucket Tappets (12 Intake + 12 Exhaust per bank)
      bankCyls.forEach(cyl => {
        const cylMesh = this.cylinderMeshes.find(m => m.id === cyl.id);
        if (!cylMesh) return;

        cylMesh.inValves = [];
        cylMesh.inSprings = [];
        cylMesh.exValves = [];
        cylMesh.exSprings = [];

        const pinIndex = cyl.pin - 1;
        const baseZ = zStart - pinIndex * CYL_SPACING;
        const zOffset = b_sign * 0.08;
        const cylZ = baseZ + zOffset;

        // INTAKE VALVES (v_offset = -0.20)
        const in_valX = u_deck * u_x - 0.20 * v_x;
        const in_valY = u_deck * u_y - 0.20 * v_y;

        [cylZ - 0.13, cylZ + 0.13].forEach(valveZ => {
          const valveGroup = new THREE.Group();

          // Poppet Valve Face
          const head = new THREE.Mesh(inHeadGeo, this.materials.intakeValve);
          head.position.y = 0.02;
          valveGroup.add(head);

          // Valve Stem
          const stem = new THREE.Mesh(inStemGeo, this.materials.intakeValve);
          stem.position.y = 0.31;
          valveGroup.add(stem);

          // Spring Seat in Head
          const seat = new THREE.Mesh(springSeatGeo, this.materials.gear);
          seat.position.y = 0.12;
          valveGroup.add(seat);

          // Helical Spring
          const spring = new THREE.Mesh(springGeo, this.materials.spring);
          spring.position.y = 0.14;
          valveGroup.add(spring);

          // Spring Retainer
          const retainer = new THREE.Mesh(springRetainerGeo, this.materials.gear);
          retainer.position.y = 0.52;
          valveGroup.add(retainer);

          // Hydraulic Bucket Tappet (directly contacts camshaft base circle at y = 0.62)
          const tappet = new THREE.Mesh(tappetGeo, this.materials.tappet);
          tappet.position.y = 0.58;
          tappet.userData.partInfo = {
            name: `Hydraulic Bucket Tappet (Cylinder #${cyl.id})`,
            metallurgy: "DLC-Coated Case-Hardened Chrome-Moly Steel",
            tempK: "375 K",
            massGrams: "42 g",
            toleranceMm: "±0.001 mm",
            heritageNote: "Zero-lash hydraulic lash adjuster maintaining dead-silent valvetrain clearance"
          };
          this.interactiveMeshes.push(tappet);
          valveGroup.add(tappet);

          valveGroup.position.set(in_valX, in_valY, valveZ);
          valveGroup.rotation.z = -bankAngle;
          valveGroup.userData = {
            baseX: in_valX,
            baseY: in_valY,
            bankAngle: bankAngle
          };

          targetValvetrainGroup.add(valveGroup);
          cylMesh.inValves.push(valveGroup);
          cylMesh.inSprings.push(spring);
        });

        // EXHAUST VALVES (v_offset = +0.20)
        const ex_valX = u_deck * u_x + 0.20 * v_x;
        const ex_valY = u_deck * u_y + 0.20 * v_y;

        [cylZ - 0.13, cylZ + 0.13].forEach(valveZ => {
          const valveGroup = new THREE.Group();

          const head = new THREE.Mesh(exHeadGeo, this.materials.exhaustValve);
          head.position.y = 0.02;
          valveGroup.add(head);

          const stem = new THREE.Mesh(exStemGeo, this.materials.exhaustValve);
          stem.position.y = 0.31;
          valveGroup.add(stem);

          const seat = new THREE.Mesh(springSeatGeo, this.materials.gear);
          seat.position.y = 0.12;
          valveGroup.add(seat);

          const spring = new THREE.Mesh(springGeo, this.materials.spring);
          spring.position.y = 0.14;
          valveGroup.add(spring);

          const retainer = new THREE.Mesh(springRetainerGeo, this.materials.gear);
          retainer.position.y = 0.52;
          valveGroup.add(retainer);

          const tappet = new THREE.Mesh(tappetGeo, this.materials.tappet);
          tappet.position.y = 0.58;
          tappet.userData.partInfo = {
            name: `Exhaust Bucket Tappet (Cylinder #${cyl.id})`,
            metallurgy: "DLC-Coated Case-Hardened Chrome-Moly Steel",
            tempK: "410 K",
            massGrams: "42 g",
            toleranceMm: "±0.001 mm",
            heritageNote: "Zero-lash hydraulic lash adjuster ensuring smooth exhaust valve opening"
          };
          this.interactiveMeshes.push(tappet);
          valveGroup.add(tappet);

          valveGroup.position.set(ex_valX, ex_valY, valveZ);
          valveGroup.rotation.z = -bankAngle;
          valveGroup.userData = {
            baseX: ex_valX,
            baseY: ex_valY,
            bankAngle: bankAngle
          };

          targetValvetrainGroup.add(valveGroup);
          cylMesh.exValves.push(valveGroup);
          cylMesh.exSprings.push(spring);
        });

        // Central High-Energy Spark Plug
        const plugGroup = new THREE.Group();
        const ceramicGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.5, 14);
        const ceramic = new THREE.Mesh(ceramicGeo, this.materials.sparkCeramic);
        ceramic.position.y = 0.25;
        plugGroup.add(ceramic);

        const hexGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.18, 6);
        const hex = new THREE.Mesh(hexGeo, this.materials.sparkMetal);
        hex.position.y = 0.08;
        plugGroup.add(hex);

        const sparkGlowGeo = new THREE.SphereGeometry(0.08, 12, 12);
        const sparkGlow = new THREE.Mesh(sparkGlowGeo, this.materials.sparkPlasma.clone());
        sparkGlow.position.y = -0.05;
        sparkGlow.visible = false;
        plugGroup.add(sparkGlow);
        cylMesh.sparkGlow = sparkGlow;

        plugGroup.position.set(u_deck * u_x, u_deck * u_y, cylZ);
        plugGroup.rotation.z = -bankAngle;
        targetValvetrainGroup.add(plugGroup);
      });
    });
  }

  _createHelicalSpringCurve(radius, height, coils) {
    const points = [];
    const totalPoints = 60;
    for (let i = 0; i <= totalPoints; i++) {
      const t = i / totalPoints;
      const angle = t * coils * Math.PI * 2;
      const x = radius * Math.cos(angle);
      const z = radius * Math.sin(angle);
      const y = t * height;
      points.push(new THREE.Vector3(x, y, z));
    }
    return new THREE.CatmullRomCurve3(points);
  }

  _buildTimingDrive() {
    this.timingDriveGroup.clear();
    this.phaserRotors = [];
    const crankLength = 6 * CYL_SPACING;
    const frontZ = (crankLength / 2) + 0.25;

    // Materials
    const guideMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, metalness: 0.4, roughness: 0.6 });
    const chainMat = new THREE.MeshStandardMaterial({ color: 0x8a929b, metalness: 0.88, roughness: 0.28 });
    const phaserMat = new THREE.MeshStandardMaterial({ color: 0xb4bcc8, metalness: 0.88, roughness: 0.22 });
    const solMat = new THREE.MeshStandardMaterial({ color: 0x1d1d1f, metalness: 0.5, roughness: 0.5 });
    const sprocketMat = this.materials.gear || new THREE.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.85, roughness: 0.3 });

    // 1. Dual Crankshaft Timing Drive Sprockets (Nose of Crankshaft at 0, 0, frontZ)
    // Reference: Ganesan Section 2.10 (p. 66) & Section 12.6.1 - 2:1 speed reduction to camshafts
    const crankSprocketGroup = new THREE.Group();
    crankSprocketGroup.position.set(0, 0, frontZ);
    const crankSprocketGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 28);
    crankSprocketGeo.rotateX(Math.PI / 2);
    const crankSprocket = new THREE.Mesh(crankSprocketGeo, sprocketMat);
    crankSprocket.userData.partInfo = {
      name: "Dual-Row Crankshaft Timing Chain Drive Sprocket",
      metallurgy: "Carburized & Case-Hardened 20MnCr5 Alloy Steel",
      tempK: "365 K",
      massGrams: "950 g",
      toleranceMm: "±0.002 mm",
      heritageNote: "Ganesan Sec. 2.10: 21-tooth duplex drive sprocket running at 1:2 ratio to camshaft 42-tooth sprockets"
    };
    this.interactiveMeshes.push(crankSprocket);
    crankSprocketGroup.add(crankSprocket);
    this.timingDriveGroup.add(crankSprocketGroup);

    // 2. Continuous VVT Camshaft Phasers & Fast-Response Solenoids (Double-VANOS / Quad VVT)
    // Mounted directly at true DOHC camshaft noses:
    // Bank 1 (Right): Intake (1.422, 2.863), Exhaust (1.768, 2.663)
    // Bank 2 (Left):  Intake (-1.422, 2.863), Exhaust (-1.768, 2.663)
    // Completely clears FEAD Upper Guide Idler (0.78, 1.88) by >1.17 units (Ganesan Sec. 12.6 & 20.7.5)
    const phaserConfigs = [
      { side: 'R', cam: 'Intake',  sign:  1, x:  1.422, y: 2.863, name: "Bank 1 Intake Continuous VVT Phaser" },
      { side: 'R', cam: 'Exhaust', sign:  1, x:  1.768, y: 2.663, name: "Bank 1 Exhaust Continuous VVT Phaser" },
      { side: 'L', cam: 'Intake',  sign: -1, x: -1.422, y: 2.863, name: "Bank 2 Intake Continuous VVT Phaser" },
      { side: 'L', cam: 'Exhaust', sign: -1, x: -1.768, y: 2.663, name: "Bank 2 Exhaust Continuous VVT Phaser" }
    ];

    phaserConfigs.forEach(cfg => {
      const phaserMountGroup = new THREE.Group();
      phaserMountGroup.position.set(cfg.x, cfg.y, frontZ + 0.06);

      // Rotating phaser rotor group (rotates with cam angle)
      const phaserRotorGroup = new THREE.Group();

      // Precision vaned hydraulic phaser rotor housing
      const phaserGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.09, 28);
      phaserGeo.rotateX(Math.PI / 2);
      const phaserMesh = new THREE.Mesh(phaserGeo, phaserMat);
      phaserMesh.userData.partInfo = {
        name: cfg.name,
        metallurgy: "Vaned Sintered Steel Rotor in Precision CNC Aluminum Housing",
        tempK: "345 K",
        massGrams: "1,220 g",
        toleranceMm: "±0.001 mm",
        heritageNote: `Ganesan Sec. 2.10 (Eq. 2.73, p. 66) & Sec. 20.7.5 (p. 672): Continuously adjusts ${cfg.cam.toLowerCase()} timing up to 50° crank angle for Atkinson high-expansion lean cycle and zero overlap idle.`
      };
      this.interactiveMeshes.push(phaserMesh);
      phaserRotorGroup.add(phaserMesh);

      // 4-toothed timing target reluctor wheel for camshaft position Hall sensor
      for (let t = 0; t < 4; t++) {
        const toothGeo = new THREE.BoxGeometry(0.03, 0.06, 0.016);
        const tooth = new THREE.Mesh(toothGeo, this.materials.starlightChrome);
        const tAngle = (t * Math.PI) / 2;
        tooth.position.set(0.185 * Math.cos(tAngle), 0.185 * Math.sin(tAngle), 0.05);
        phaserRotorGroup.add(tooth);
      }

      phaserMountGroup.add(phaserRotorGroup);
      this.phaserRotors.push(phaserRotorGroup);

      // Fast-response oil control spool solenoid (mounted stationary on timing chest facing phaser axis)
      const solGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.10, 16);
      solGeo.rotateX(Math.PI / 2);
      const solMesh = new THREE.Mesh(solGeo, solMat);
      solMesh.position.z = 0.08;
      solMesh.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} ${cfg.cam} Fast-Response VVT Oil Control Solenoid`,
        metallurgy: "Precision Electromagnetic Spool Valve in Anodized Aluminum Housing",
        tempK: "340 K",
        massGrams: "210 g",
        toleranceMm: "±0.001 mm",
        heritageNote: "High-speed PWM hydraulic spool directing 6.5 bar engine oil into advancing/retarding phaser vanes in <40 ms."
      };
      this.interactiveMeshes.push(solMesh);
      phaserMountGroup.add(solMesh);

      this.timingDriveGroup.add(phaserMountGroup);
    });

    // 3. Dual Duplex Bush Roller Timing Chains (Bank 1 Right & Bank 2 Left)
    // Reference: Ganesan Section 12.6.1 & 20.7.5 - Direct positive drive from crankshaft to camshaft sprockets
    // Bank 1 Timing Chain Loop
    const chain1Points = [
      new THREE.Vector3( 0.00, -0.22, frontZ + 0.02),
      new THREE.Vector3( 0.22,  0.02, frontZ + 0.02),
      new THREE.Vector3( 0.68,  0.92, frontZ + 0.02),
      new THREE.Vector3( 1.18,  1.82, frontZ + 0.02),
      new THREE.Vector3( 1.62,  2.58, frontZ + 0.02),
      new THREE.Vector3( 1.76,  2.76, frontZ + 0.02),
      new THREE.Vector3( 1.58,  3.02, frontZ + 0.02),
      new THREE.Vector3( 1.32,  2.96, frontZ + 0.02),
      new THREE.Vector3( 0.98,  2.45, frontZ + 0.02),
      new THREE.Vector3( 0.58,  1.55, frontZ + 0.02),
      new THREE.Vector3( 0.22,  0.72, frontZ + 0.02),
      new THREE.Vector3( 0.08,  0.15, frontZ + 0.02)
    ];
    const chain1Curve = new THREE.CatmullRomCurve3(chain1Points, true, 'centripetal');
    const chain1Geo = new THREE.TubeGeometry(chain1Curve, 120, 0.022, 8, true);
    const chain1Mesh = new THREE.Mesh(chain1Geo, chainMat);
    chain1Mesh.userData.partInfo = {
      name: "Bank 1 Duplex Bush Roller Timing Chain (Right Bank)",
      metallurgy: "Shot-Peened High-Alloy Carbon Steel Links with Seamless Hardened Rollers",
      tempK: "360 K",
      massGrams: "1,120 g",
      toleranceMm: "±0.005 mm",
      heritageNote: "Ganesan Sec. 12.6.1: Duplex 3/8\" pitch roller chain transmitting synchronous drive from crank nose to Bank 1 intake & exhaust VVT phasers."
    };
    this.interactiveMeshes.push(chain1Mesh);
    this.timingDriveGroup.add(chain1Mesh);

    // Bank 2 Timing Chain Loop
    const chain2Points = [
      new THREE.Vector3( 0.00, -0.22, frontZ - 0.02),
      new THREE.Vector3(-0.22,  0.02, frontZ - 0.02),
      new THREE.Vector3(-0.68,  0.92, frontZ - 0.02),
      new THREE.Vector3(-1.18,  1.82, frontZ - 0.02),
      new THREE.Vector3(-1.62,  2.58, frontZ - 0.02),
      new THREE.Vector3(-1.76,  2.76, frontZ - 0.02),
      new THREE.Vector3(-1.58,  3.02, frontZ - 0.02),
      new THREE.Vector3(-1.32,  2.96, frontZ - 0.02),
      new THREE.Vector3(-0.98,  2.45, frontZ - 0.02),
      new THREE.Vector3(-0.58,  1.55, frontZ - 0.02),
      new THREE.Vector3(-0.22,  0.72, frontZ - 0.02),
      new THREE.Vector3(-0.08,  0.15, frontZ - 0.02)
    ];
    const chain2Curve = new THREE.CatmullRomCurve3(chain2Points, true, 'centripetal');
    const chain2Geo = new THREE.TubeGeometry(chain2Curve, 120, 0.022, 8, true);
    const chain2Mesh = new THREE.Mesh(chain2Geo, chainMat);
    chain2Mesh.userData.partInfo = {
      name: "Bank 2 Duplex Bush Roller Timing Chain (Left Bank)",
      metallurgy: "Shot-Peened High-Alloy Carbon Steel Links with Seamless Hardened Rollers",
      tempK: "360 K",
      massGrams: "1,120 g",
      toleranceMm: "±0.005 mm",
      heritageNote: "Ganesan Sec. 12.6.1: Duplex roller chain transmitting synchronous drive from crank nose to Bank 2 intake & exhaust VVT phasers."
    };
    this.interactiveMeshes.push(chain2Mesh);
    this.timingDriveGroup.add(chain2Mesh);

    // 4. Low-Friction Carbon-Composite Timing Chain Guides & Hydraulic Tensioner Blades
    // Reference: Ganesan Section 12.6.1 - Prevents chain whip, resonance, and tooth hopping
    // Bank 1 Outer Fixed Guide Rail
    const guide1Geo = new THREE.BoxGeometry(0.06, 1.85, 0.05);
    const guide1 = new THREE.Mesh(guide1Geo, guideMat);
    guide1.position.set(0.96, 1.38, frontZ + 0.02);
    guide1.rotation.z = -degToRad(31);
    this.timingDriveGroup.add(guide1);

    // Bank 1 Inner Dynamic Tensioner Blade
    const tensioner1Geo = new THREE.BoxGeometry(0.05, 1.45, 0.05);
    const tensioner1 = new THREE.Mesh(tensioner1Geo, guideMat);
    tensioner1.position.set(0.58, 1.62, frontZ + 0.02);
    tensioner1.rotation.z = -degToRad(25);
    this.timingDriveGroup.add(tensioner1);

    // Bank 2 Outer Fixed Guide Rail
    const guide2Geo = new THREE.BoxGeometry(0.06, 1.85, 0.05);
    const guide2 = new THREE.Mesh(guide2Geo, guideMat);
    guide2.position.set(-0.96, 1.38, frontZ - 0.02);
    guide2.rotation.z = degToRad(31);
    this.timingDriveGroup.add(guide2);

    // Bank 2 Inner Dynamic Tensioner Blade
    const tensioner2Geo = new THREE.BoxGeometry(0.05, 1.45, 0.05);
    const tensioner2 = new THREE.Mesh(tensioner2Geo, guideMat);
    tensioner2.position.set(-0.58, 1.62, frontZ - 0.02);
    tensioner2.rotation.z = degToRad(25);
    this.timingDriveGroup.add(tensioner2);
  }

  /**
   * Generates exact analytical tangent-arc waypoints for a closed serpentine belt loop.
   * Grounded in Ganesan Chapter 12 & Euler-Eytelwein friction criteria:
   * - Common tangents (outer or crossed internal) follow exact trigonometry
   * - Wrap arcs follow circular pulley pitch radii
   * - Subdivided straight spans eliminate Catmull-Rom bulging or sagging
   */
  _generateBeltWaypoints(pulleys, arcSteps = 10, spanStepDist = 0.22, z = 0) {
    const n = pulleys.length;
    const segs = [];

    for (let i = 0; i < n; i++) {
      const p1 = pulleys[i];
      const p2 = pulleys[(i + 1) % n];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const d = Math.hypot(dx, dy);
      const baseAngle = Math.atan2(dy, dx);

      let T;
      if (p1.dir === p2.dir) {
        // Outer tangent: both wrap in standard sense (circle inside loop)
        const val = (p1.r - p2.r) / d;
        const delta = Math.asin(Math.max(-1, Math.min(1, val)));
        T = baseAngle + delta;
      } else if (p1.dir === 1 && p2.dir === -1) {
        // Crossed tangent: leaving normal pulley to reverse tensioner roller
        const gamma = Math.asin(Math.max(-1, Math.min(1, (p1.r + p2.r) / d)));
        T = baseAngle + gamma;
      } else {
        // Crossed tangent: leaving reverse tensioner roller to normal pulley
        const gamma = Math.asin(Math.max(-1, Math.min(1, (p1.r + p2.r) / d)));
        T = baseAngle - gamma;
      }

      // Contact normal angles:
      // For dir = +1 (normal), normal points to right of travel: T - PI/2
      // For dir = -1 (reverse), normal points to left of travel: T + PI/2
      const a1 = T - p1.dir * (Math.PI / 2);
      const a2 = T - p2.dir * (Math.PI / 2);

      segs.push({
        p1_exit: { x: p1.x + p1.r * Math.cos(a1), y: p1.y + p1.r * Math.sin(a1), alpha: a1 },
        p2_entry: { x: p2.x + p2.r * Math.cos(a2), y: p2.y + p2.r * Math.sin(a2), alpha: a2 }
      });
    }

    const waypoints = [];
    for (let i = 0; i < n; i++) {
      const prev = (i - 1 + n) % n;
      const entryPt = segs[prev].p2_entry;
      const exitPt = segs[i].p1_exit;
      const p = pulleys[i];

      let start = entryPt.alpha;
      let end = exitPt.alpha;

      if (p.dir === 1) {
        while (end <= start) end += Math.PI * 2;
      } else {
        while (end >= start) end -= Math.PI * 2;
      }

      // 1. Sample circular arc around pulley
      for (let s = 0; s < arcSteps; s++) {
        const frac = s / arcSteps;
        const angle = start + frac * (end - start);
        waypoints.push(new THREE.Vector3(
          p.x + p.r * Math.cos(angle),
          p.y + p.r * Math.sin(angle),
          z
        ));
      }

      // 2. Sample straight common tangent span to next pulley
      const nextEntry = segs[i].p2_entry;
      const spanLen = Math.hypot(nextEntry.x - exitPt.x, nextEntry.y - exitPt.y);
      const numSpanPts = Math.max(1, Math.floor(spanLen / spanStepDist));
      for (let sp = 0; sp < numSpanPts; sp++) {
        const frac = sp / numSpanPts;
        waypoints.push(new THREE.Vector3(
          exitPt.x + frac * (nextEntry.x - exitPt.x),
          exitPt.y + frac * (nextEntry.y - exitPt.y),
          z
        ));
      }
    }

    return waypoints;
  }

  _buildAccessoryBeltDrive() {
    this.feadGroup.clear();
    this.feadPulleys = [];
    this.explodedAssemblies.fead = [];

    const crankLength = 6 * CYL_SPACING;
    const frontZ = (crankLength / 2) + 0.25;
    const feadZ = frontZ + 0.28;       // Belt 1 (Primary 8PK) plane
    const feadZ2 = feadZ + 0.08;       // Belt 2 (Secondary 4PK Climate) plane (0.08 forward separation)

    // ------------------------------------------------------------------------
    // 1. Dual-Sheave Crankshaft TVD Damper Pulley (Inner 8PK + Outer 4PK)
    // Reference: Ganesan Chapter 18 (p. 542) & Chapter 12 (p. 362)
    // ------------------------------------------------------------------------
    const crankPulleyGroup = new THREE.Group();
    crankPulleyGroup.position.set(0, 0, feadZ);

    // Inner 8PK sheave (R = 0.54, width = 0.06, drives Belt 1)
    const innerSheaveGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.06, 48);
    innerSheaveGeo.rotateX(Math.PI / 2);
    const innerSheaveMesh = new THREE.Mesh(innerSheaveGeo, this.materials.flywheel);
    innerSheaveMesh.position.z = 0.0;
    innerSheaveMesh.userData.partInfo = {
      name: "Dual-Sheave Torsional Vibration Damper (TVD) - Inner 8PK Sheave",
      metallurgy: "High-Inertia Nodular Cast Iron with Vulcanized Elastomer Shear Ring",
      tempK: "355 K",
      massGrams: "8,200 g",
      toleranceMm: "±0.005 mm",
      heritageNote: "Ganesan Ch. 18 (p. 542): Tuned elastomeric harmonic balancer absorbing 6th & 12th order crankshaft torsional resonance (91% twist attenuation). Inner 8PK track powers coolant pump & alternator."
    };
    this.interactiveMeshes.push(innerSheaveMesh);
    crankPulleyGroup.add(innerSheaveMesh);

    // Center dividing ridge separating the 8PK and 4PK belt channels (prevents belt crossover)
    const centerFlangeGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.016, 48);
    centerFlangeGeo.rotateX(Math.PI / 2);
    const centerFlangeMesh = new THREE.Mesh(centerFlangeGeo, this.materials.crankshaft);
    centerFlangeMesh.position.z = 0.04;
    crankPulleyGroup.add(centerFlangeMesh);

    // Outer 4PK sheave (R = 0.50, width = 0.05, drives Belt 2 Climate Loop)
    const outerSheaveGeo = new THREE.CylinderGeometry(0.50, 0.50, 0.05, 48);
    outerSheaveGeo.rotateX(Math.PI / 2);
    const outerSheaveMesh = new THREE.Mesh(outerSheaveGeo, this.materials.flywheel);
    outerSheaveMesh.position.z = 0.08;
    outerSheaveMesh.userData.partInfo = {
      name: "Dual-Sheave TVD Damper - Outer 4PK Climate Sheave",
      metallurgy: "Nodular Cast Iron Precision CNC Grooved Track",
      tempK: "350 K",
      massGrams: "1,850 g",
      toleranceMm: "±0.005 mm",
      heritageNote: "Ganesan Ch. 12: Independent 4PK climate sheave dedicated to the variable swashplate A/C compressor, isolating cabin NVH from engine electrical loads."
    };
    this.interactiveMeshes.push(outerSheaveMesh);
    crankPulleyGroup.add(outerSheaveMesh);

    // Front retaining safety lip
    const frontLipGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.012, 48);
    frontLipGeo.rotateX(Math.PI / 2);
    const frontLipMesh = new THREE.Mesh(frontLipGeo, this.materials.crankshaft);
    frontLipMesh.position.z = 0.11;
    crankPulleyGroup.add(frontLipMesh);

    // Recessed annular web stepped inward to eliminate coplanar Z-fighting
    const crankWebGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.04, 36);
    crankWebGeo.rotateX(Math.PI / 2);
    const crankWebMesh = new THREE.Mesh(crankWebGeo, this.materials.crankshaft);
    crankWebMesh.position.z = -0.02;
    crankPulleyGroup.add(crankWebMesh);

    // Tuned elastomeric shear rubber damping ring (converts torsional resonance into viscous heat)
    const rubberGeo = new THREE.TorusGeometry(0.36, 0.024, 12, 36);
    const rubberMesh = new THREE.Mesh(rubberGeo, this.materials.tvdDamper || this.materials.belt);
    rubberMesh.position.z = 0.01;
    crankPulleyGroup.add(rubberMesh);

    // Billet steel center mounting hub
    const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 28);
    hubGeo.rotateX(Math.PI / 2);
    const hubMesh = new THREE.Mesh(hubGeo, this.materials.crankshaft);
    hubMesh.position.z = 0.03;
    crankPulleyGroup.add(hubMesh);

    // Central crankshaft nose bolt (Grade 12.9 chrome flanged bolt stepped forward)
    const boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16);
    boltGeo.rotateX(Math.PI / 2);
    const boltMesh = new THREE.Mesh(boltGeo, this.materials.starlightChrome);
    boltMesh.position.z = 0.13;
    crankPulleyGroup.add(boltMesh);

    // 6 Perimeter hub retaining bolts
    for (let b = 0; b < 6; b++) {
      const bAngle = (b * Math.PI * 2) / 6;
      const bStudGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.04, 12);
      bStudGeo.rotateX(Math.PI / 2);
      const bStud = new THREE.Mesh(bStudGeo, this.materials.starlightChrome);
      bStud.position.set(0.16 * Math.cos(bAngle), 0.16 * Math.sin(bAngle), 0.10);
      crankPulleyGroup.add(bStud);
    }

    // Inner sheave 8PK grooves
    for (let g = -0.022; g <= 0.022; g += 0.007) {
      const grooveGeo = new THREE.TorusGeometry(0.544, 0.0035, 6, 40);
      const groove = new THREE.Mesh(grooveGeo, this.materials.gear);
      groove.position.z = g;
      crankPulleyGroup.add(groove);
    }

    // Outer sheave 4PK grooves
    for (let g = 0.068; g <= 0.092; g += 0.008) {
      const grooveGeo = new THREE.TorusGeometry(0.504, 0.0035, 6, 40);
      const groove = new THREE.Mesh(grooveGeo, this.materials.gear);
      groove.position.z = g;
      crankPulleyGroup.add(groove);
    }

    this.feadCrankPulley = crankPulleyGroup;
    this.feadGroup.add(crankPulleyGroup);
    this.feadPulleys.push({ group: crankPulleyGroup, ratio: 1.0, dir: 1 });

    // ------------------------------------------------------------------------
    // 2. High-Flow Centrifugal Coolant Water Pump (Belt 1, Plane feadZ)
    // Reference: Ganesan Chapter 13 (Engine Cooling, pp. 396-410)
    // ------------------------------------------------------------------------
    const wpGroup = new THREE.Group();
    const wpPos = { x: 0.0, y: 1.35, z: feadZ };
    wpGroup.position.set(wpPos.x, wpPos.y, wpPos.z);

    // Water pump cast aluminum volute body seated strictly behind the pulley plane
    const wpBodyGeo = new THREE.CylinderGeometry(0.44, 0.48, 0.16, 24);
    wpBodyGeo.rotateX(Math.PI / 2);
    const wpBody = new THREE.Mesh(wpBodyGeo, this.materials.cylinderHead);
    wpBody.position.z = -0.14;
    wpGroup.add(wpBody);

    // Coolant discharge neck feeding engine block valley
    const wpNeckGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.28, 16);
    const wpNeck = new THREE.Mesh(wpNeckGeo, this.materials.cylinderHead);
    wpNeck.position.set(0.24, 0.22, -0.14);
    wpNeck.rotation.z = Math.PI / 4;
    wpGroup.add(wpNeck);

    // Water pump 8-rib grooved alloy pulley (R = 0.40, width = 0.06)
    const wpPulleyGroup = new THREE.Group();
    const wpPulleyGeo = new THREE.CylinderGeometry(0.40, 0.40, 0.06, 36);
    wpPulleyGeo.rotateX(Math.PI / 2);
    const wpPulley = new THREE.Mesh(wpPulleyGeo, this.materials.pulleyAlloy || this.materials.starlightChrome);
    wpPulley.userData.partInfo = {
      name: "Centrifugal Coolant Pump & Pulley (Belt 1)",
      metallurgy: "Cast ADC12 Aluminum Impeller with CNC Hard-Anodized Alloy Pulley",
      tempK: "365 K",
      massGrams: "2,450 g",
      toleranceMm: "±0.008 mm",
      heritageNote: "Ganesan Ch. 13 (pp. 396-410): Circulates 380 L/min of coolant across 12 cylinders and twin turbo jackets; consumes 0.46 - 6.5 kW auxiliary power via primary 8PK serpentine belt."
    };
    this.interactiveMeshes.push(wpPulley);
    wpPulleyGroup.add(wpPulley);

    // Recessed front dish on water pump pulley
    const wpDishGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.03, 28);
    wpDishGeo.rotateX(Math.PI / 2);
    const wpDish = new THREE.Mesh(wpDishGeo, this.materials.crankshaft);
    wpDish.position.z = -0.01;
    wpPulleyGroup.add(wpDish);

    // Central bearing snout with 4 retaining studs
    const wpCapGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 20);
    wpCapGeo.rotateX(Math.PI / 2);
    const wpCap = new THREE.Mesh(wpCapGeo, this.materials.starlightChrome);
    wpCap.position.z = 0.02;
    wpPulleyGroup.add(wpCap);

    for (let s = 0; s < 4; s++) {
      const sAngle = (s * Math.PI * 2) / 4;
      const studGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.03, 10);
      studGeo.rotateX(Math.PI / 2);
      const stud = new THREE.Mesh(studGeo, this.materials.crankshaft);
      stud.position.set(0.08 * Math.cos(sAngle), 0.08 * Math.sin(sAngle), 0.05);
      wpPulleyGroup.add(stud);
    }

    wpGroup.add(wpPulleyGroup);
    this.feadWaterPumpPulley = wpPulleyGroup;
    this.feadGroup.add(wpGroup);
    this.feadPulleys.push({ group: wpPulleyGroup, ratio: 170.0 / 130.0, dir: 1 });

    // ------------------------------------------------------------------------
    // 3. High-Output 250A Alternator with OAD Decoupler Pulley (Belt 1, Plane feadZ)
    // Reference: Ganesan Chapter 12 (p. 362)
    // ------------------------------------------------------------------------
    const altGroup = new THREE.Group();
    const altPos = { x: 1.45, y: 0.40, z: feadZ };
    altGroup.position.set(altPos.x, altPos.y, altPos.z);

    // Alternator cylindrical housing behind pulley plane
    const altHousingGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.30, 24);
    altHousingGeo.rotateX(Math.PI / 2);
    const altHousing = new THREE.Mesh(altHousingGeo, this.materials.cylinderHead);
    altHousing.position.z = -0.18;
    altGroup.add(altHousing);

    // Stator cooling vents exposing copper windings
    const copperGeo = new THREE.TorusGeometry(0.34, 0.045, 8, 24);
    const copperMesh = new THREE.Mesh(copperGeo, this.materials.copperWinding || this.materials.gear);
    copperMesh.position.z = -0.15;
    altGroup.add(copperMesh);

    // Overrunning Alternator Decoupler (OAD) Pulley (R = 0.23, width = 0.06)
    const altPulleyGroup = new THREE.Group();
    const altPulleyGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.06, 28);
    altPulleyGeo.rotateX(Math.PI / 2);
    const altPulley = new THREE.Mesh(altPulleyGeo, this.materials.pulleyAlloy || this.materials.crankshaft);
    altPulley.userData.partInfo = {
      name: "250A Alternator & OAD Decoupler Pulley (Belt 1)",
      metallurgy: "Cast Aluminum Housing with High-Strength Alloy Overrunning Spring Clutch",
      tempK: "370 K",
      massGrams: "6,900 g",
      toleranceMm: "±0.005 mm",
      heritageNote: "Ganesan Ch. 12 (p. 362): Generates 250A electrical power for 350-bar direct fuel injectors and dual ECUs; OAD one-way decoupler eliminates belt chirp and rotor inertia shock."
    };
    this.interactiveMeshes.push(altPulley);
    altPulleyGroup.add(altPulley);

    // OAD Clutch Hub Cap stepped forward
    const oadCapGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16);
    oadCapGeo.rotateX(Math.PI / 2);
    const oadCap = new THREE.Mesh(oadCapGeo, this.materials.starlightChrome);
    oadCap.position.z = 0.035;
    altPulleyGroup.add(oadCap);

    altGroup.add(altPulleyGroup);
    this.feadAlternatorPulley = altPulleyGroup;
    this.feadGroup.add(altGroup);
    this.feadPulleys.push({ group: altPulleyGroup, ratio: 170.0 / 70.0, dir: 1 });

    // ------------------------------------------------------------------------
    // 4. Upper Guide Idler Pulley (Belt 1, Plane feadZ)
    // Ensures >140° wrap angle on alternator and water pump pulleys
    // ------------------------------------------------------------------------
    const idlerGroup = new THREE.Group();
    const idlerPos = { x: 0.78, y: 1.88, z: feadZ };
    idlerGroup.position.set(idlerPos.x, idlerPos.y, idlerPos.z);

    const idlerPulleyGroup = new THREE.Group();
    const idlerGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.06, 28);
    idlerGeo.rotateX(Math.PI / 2);
    const idlerMesh = new THREE.Mesh(idlerGeo, this.materials.starlightChrome);
    idlerMesh.userData.partInfo = {
      name: "Upper Guide Idler Pulley (Belt 1)",
      metallurgy: "Deep-Groove Dual Sealed High-Speed Bearing in Precision Steel Shell",
      tempK: "335 K",
      massGrams: "720 g",
      toleranceMm: "±0.002 mm",
      heritageNote: "Ganesan Ch. 12: Ensures >140° wrap angle on alternator and water pump pulleys to satisfy Euler-Eytelwein friction criteria without excessive pre-tension."
    };
    this.interactiveMeshes.push(idlerMesh);
    idlerPulleyGroup.add(idlerMesh);

    // Center retaining bolt
    const idlerBoltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14);
    idlerBoltGeo.rotateX(Math.PI / 2);
    const idlerBolt = new THREE.Mesh(idlerBoltGeo, this.materials.crankshaft);
    idlerBolt.position.z = 0.035;
    idlerPulleyGroup.add(idlerBolt);

    idlerGroup.add(idlerPulleyGroup);
    this.feadIdlerPulley = idlerPulleyGroup;
    this.feadGroup.add(idlerGroup);
    this.feadPulleys.push({ group: idlerPulleyGroup, ratio: 170.0 / 75.0, dir: 1 });

    // ------------------------------------------------------------------------
    // 5. Primary Dynamic Hydraulic Tensioner (Belt 1, Slack Return Span)
    // Pivot at (-0.85, 0.95), swing arm extending to roller at (-0.52, 0.65)
    // Presses on the smooth outer back of the belt (reverse bend contact)
    // ------------------------------------------------------------------------
    const tensionerGroup = new THREE.Group();
    const tensionerPivotPos = { x: -0.85, y: 0.95, z: feadZ };
    tensionerGroup.position.set(tensionerPivotPos.x, tensionerPivotPos.y, tensionerPivotPos.z);

    // Internal torsion spring & hydraulic damper pivot base
    const tBaseGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.10, 20);
    tBaseGeo.rotateX(Math.PI / 2);
    const tBase = new THREE.Mesh(tBaseGeo, this.materials.crankshaft);
    tBase.position.z = -0.05;
    tensionerGroup.add(tBase);

    // Pivoting cast aluminum swing arm
    const armGroup = new THREE.Group();
    const armDx = 0.33;
    const armDy = -0.30;
    const armLength = Math.hypot(armDx, armDy); // ~0.446
    const armAngle = Math.atan2(armDy, armDx);  // ~ -0.738 rad

    const armGeo = new THREE.BoxGeometry(0.08, armLength, 0.05);
    const armMesh = new THREE.Mesh(armGeo, this.materials.rod);
    armMesh.position.set(armDx * 0.5, armDy * 0.5, -0.01);
    armMesh.rotation.z = armAngle + Math.PI / 2;
    armGroup.add(armMesh);

    // Smooth steel reverse-side idler roller (presses on smooth back of belt at world -0.52, 0.65)
    const tRollerGroup = new THREE.Group();
    tRollerGroup.position.set(armDx, armDy, 0); // World position: (-0.52, 0.65, feadZ)

    const tRollerGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 28);
    tRollerGeo.rotateX(Math.PI / 2);
    const tRoller = new THREE.Mesh(tRollerGeo, this.materials.starlightChrome);
    tRoller.userData.partInfo = {
      name: "Primary Dynamic Hydraulic Belt Tensioner (Belt 1)",
      metallurgy: "Precision Sintered Pivot with Internal Hydraulic Fluid Damper & Sealed Roller",
      tempK: "340 K",
      massGrams: "1,850 g",
      toleranceMm: "±0.003 mm",
      heritageNote: "Ganesan Ch. 12: Positioned strictly on the slack span (T2) returning to the crankshaft; maintains 520 N static belt preload across thermal expansion cycles with hydraulic whip damping."
    };
    this.interactiveMeshes.push(tRoller);
    tRollerGroup.add(tRoller);

    // Center retaining fastener on tensioner roller
    const tRollerBoltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14);
    tRollerBoltGeo.rotateX(Math.PI / 2);
    const tRollerBolt = new THREE.Mesh(tRollerBoltGeo, this.materials.crankshaft);
    tRollerBolt.position.z = 0.035;
    tRollerGroup.add(tRollerBolt);

    armGroup.add(tRollerGroup);
    tensionerGroup.add(armGroup);

    this.feadTensionerArm = armGroup;
    this.feadTensionerPulley = tRollerGroup;
    this.feadGroup.add(tensionerGroup);
    this.feadPulleys.push({ group: tRollerGroup, ratio: 170.0 / 80.0, dir: -1 });

    // ------------------------------------------------------------------------
    // 6. Belt 1: Primary Continuous Multi-Ribbed Serpentine Belt (Micro-V 8PK)
    // Analytical Closed Tangent-Arc Curve across all 5 Pulleys at feadZ
    // ------------------------------------------------------------------------
    const belt1Pulleys = [
      { name: 'Crank_Inner', x:  0.00, y: 0.00, r: 0.54, dir:  1 },
      { name: 'Alternator',  x:  1.45, y: 0.40, r: 0.23, dir:  1 },
      { name: 'Guide_Idler', x:  0.78, y: 1.88, r: 0.23, dir:  1 },
      { name: 'Water_Pump',  x:  0.00, y: 1.35, r: 0.40, dir:  1 },
      { name: 'Tensioner',   x: -0.52, y: 0.65, r: 0.22, dir: -1 }
    ];

    const belt1Waypoints = this._generateBeltWaypoints(belt1Pulleys, 12, 0.20, feadZ);
    const belt1Curve = new THREE.CatmullRomCurve3(belt1Waypoints, true, 'centripetal');
    const belt1Geo = new THREE.TubeGeometry(belt1Curve, 240, 0.034, 8, true);
    belt1Geo.scale(1.0, 1.0, 0.70); // Flatten slightly to represent multi-ribbed belt cross section

    const beltMat = this.materials.belt || new THREE.MeshStandardMaterial({
      color: 0x18191c,
      roughness: 0.82,
      metalness: 0.12
    });

    this.feadBelt1Mesh = new THREE.Mesh(belt1Geo, beltMat);
    this.feadBelt1Mesh.userData.partInfo = {
      name: "Primary Multi-Ribbed Serpentine Belt (Micro-V 8PK)",
      metallurgy: "High-Tensile Continuous Aramid Tensile Cords in Heat-Resistant EPDM Elastomer",
      tempK: "350 K",
      massGrams: "380 g",
      toleranceMm: "±0.050 mm",
      heritageNote: "Ganesan Ch. 12 (pp. 358-365) & Ch. 13: 8PK multi-V profile transmitting 9.4 kW auxiliary load across coolant pump and 250A alternator at 96.5% mechanical efficiency under Euler-Eytelwein law."
    };
    this.interactiveMeshes.push(this.feadBelt1Mesh);
    this.feadGroup.add(this.feadBelt1Mesh);
    this.serpentineBeltMesh = this.feadBelt1Mesh; // Backwards compatibility alias

    // ------------------------------------------------------------------------
    // 7. Variable Swashplate A/C Compressor (Belt 2, Plane feadZ2 = feadZ + 0.08)
    // Reference: Ganesan Chapter 12 (Auxiliary load amep)
    // ------------------------------------------------------------------------
    const acGroup = new THREE.Group();
    const acPos = { x: -1.45, y: 0.40, z: feadZ2 };
    acGroup.position.set(acPos.x, acPos.y, acPos.z);

    // Compressor ribbed cylindrical body behind pulley plane
    const acBodyGeo = new THREE.CylinderGeometry(0.40, 0.44, 0.32, 24);
    acBodyGeo.rotateX(Math.PI / 2);
    const acBody = new THREE.Mesh(acBodyGeo, this.materials.cylinderHead);
    acBody.position.z = -0.19;
    acGroup.add(acBody);

    // Magnetic clutch and 4PK alloy pulley (R = 0.38, width = 0.05)
    const acPulleyGroup = new THREE.Group();
    const acPulleyGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.05, 32);
    acPulleyGeo.rotateX(Math.PI / 2);
    const acPulley = new THREE.Mesh(acPulleyGeo, this.materials.pulleyAlloy || this.materials.starlightChrome);
    acPulley.userData.partInfo = {
      name: "Variable Swashplate A/C Compressor Pulley (Belt 2)",
      metallurgy: "Forged Alloy Steel Clutch Rotor with Direct-Driven Triangular Dampener",
      tempK: "345 K",
      massGrams: "5,400 g",
      toleranceMm: "±0.008 mm",
      heritageNote: "Ganesan Ch. 12: External-controlled 7-piston swashplate compressor absorbing 0.35 - 3.1 kW parasitic load; driven by dedicated 4PK climate belt from outer crankshaft TVD sheave."
    };
    this.interactiveMeshes.push(acPulley);
    acPulleyGroup.add(acPulley);

    // Magnetic clutch triangular leaf spring hub
    for (let a = 0; a < 3; a++) {
      const leafGeo = new THREE.BoxGeometry(0.14, 0.035, 0.02);
      const leaf = new THREE.Mesh(leafGeo, this.materials.starlightChrome);
      const leafAngle = (a * Math.PI * 2) / 3;
      leaf.position.set(0.12 * Math.cos(leafAngle), 0.12 * Math.sin(leafAngle), 0.035);
      leaf.rotation.z = leafAngle;
      acPulleyGroup.add(leaf);
    }

    acGroup.add(acPulleyGroup);
    this.feadAcPulley = acPulleyGroup;
    this.feadGroup.add(acGroup);
    this.feadPulleys.push({ group: acPulleyGroup, ratio: 158.0 / 125.0, dir: 1 });

    // ------------------------------------------------------------------------
    // 8. Dedicated A/C Dynamic Belt Tensioner (Belt 2, Slack Return Span)
    // Pivot at (-1.05, -0.45, feadZ2), swing arm extending to roller at (-0.70, -0.20, feadZ2)
    // Presses on the outer smooth back of the 4PK belt on the return run
    // ------------------------------------------------------------------------
    const acTensionerGroup = new THREE.Group();
    const acTensionerPivotPos = { x: -1.05, y: -0.45, z: feadZ2 };
    acTensionerGroup.position.set(acTensionerPivotPos.x, acTensionerPivotPos.y, acTensionerPivotPos.z);

    // Tensioner base mount on engine block flank
    const acTBaseGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 20);
    acTBaseGeo.rotateX(Math.PI / 2);
    const acTBase = new THREE.Mesh(acTBaseGeo, this.materials.crankshaft);
    acTBase.position.z = -0.05;
    acTensionerGroup.add(acTBase);

    // Pivoting swing arm extending to (-0.70, -0.20)
    const acArmGroup = new THREE.Group();
    const acArmDx = 0.35;
    const acArmDy = 0.25;
    const acArmLength = Math.hypot(acArmDx, acArmDy); // ~0.430
    const acArmAngle = Math.atan2(acArmDy, acArmDx);  // ~ 0.620 rad

    const acArmGeo = new THREE.BoxGeometry(0.07, acArmLength, 0.04);
    const acArmMesh = new THREE.Mesh(acArmGeo, this.materials.rod);
    acArmMesh.position.set(acArmDx * 0.5, acArmDy * 0.5, -0.01);
    acArmMesh.rotation.z = acArmAngle + Math.PI / 2;
    acArmGroup.add(acArmMesh);

    // Smooth steel reverse-side idler roller (presses on smooth back of 4PK belt at world -0.70, -0.20)
    const acTRollerGroup = new THREE.Group();
    acTRollerGroup.position.set(acArmDx, acArmDy, 0); // World position: (-0.70, -0.20, feadZ2)

    const acTRollerGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 24);
    acTRollerGeo.rotateX(Math.PI / 2);
    const acTRoller = new THREE.Mesh(acTRollerGeo, this.materials.starlightChrome);
    acTRoller.userData.partInfo = {
      name: "Climate Loop Dynamic Belt Tensioner (Belt 2)",
      metallurgy: "High-Strength Alloy Pivot with Internal Spring & Sealed Reverse Roller",
      tempK: "338 K",
      massGrams: "1,250 g",
      toleranceMm: "±0.003 mm",
      heritageNote: "Ganesan Ch. 12: Maintains 380 N static preload on the 4PK climate belt slack return span; absorbs magnetic clutch engagement transients."
    };
    this.interactiveMeshes.push(acTRoller);
    acTRollerGroup.add(acTRoller);

    // Center retaining fastener on A/C tensioner roller
    const acTRollerBoltGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.035, 12);
    acTRollerBoltGeo.rotateX(Math.PI / 2);
    const acTRollerBolt = new THREE.Mesh(acTRollerBoltGeo, this.materials.crankshaft);
    acTRollerBolt.position.z = 0.03;
    acTRollerGroup.add(acTRollerBolt);

    acArmGroup.add(acTRollerGroup);
    acTensionerGroup.add(acArmGroup);

    this.feadAcTensionerArm = acArmGroup;
    this.feadAcTensionerPulley = acTRollerGroup;
    this.feadGroup.add(acTensionerGroup);
    this.feadPulleys.push({ group: acTRollerGroup, ratio: 158.0 / 75.0, dir: -1 });

    // ------------------------------------------------------------------------
    // 9. Belt 2: Secondary Climate Auxiliary Belt (Micro-V 4PK)
    // Analytical Closed Tangent-Arc Curve across all 3 Pulleys at feadZ2
    // ------------------------------------------------------------------------
    const belt2Pulleys = [
      { name: 'Crank_Outer', x:  0.00, y:  0.00, r: 0.50, dir:  1 },
      { name: 'AC_Comp',     x: -1.45, y:  0.40, r: 0.38, dir:  1 },
      { name: 'AC_Tension',  x: -0.70, y: -0.20, r: 0.18, dir: -1 }
    ];

    const belt2Waypoints = this._generateBeltWaypoints(belt2Pulleys, 12, 0.20, feadZ2);
    const belt2Curve = new THREE.CatmullRomCurve3(belt2Waypoints, true, 'centripetal');
    const belt2Geo = new THREE.TubeGeometry(belt2Curve, 180, 0.026, 8, true);
    belt2Geo.scale(1.0, 1.0, 0.60); // 4PK profile narrower than 8PK

    this.feadBelt2Mesh = new THREE.Mesh(belt2Geo, beltMat);
    this.feadBelt2Mesh.userData.partInfo = {
      name: "Secondary Climate Auxiliary Belt (Micro-V 4PK)",
      metallurgy: "Heat-Resistant EPDM Elastomer with Continuous Polyamide Tensile Cords",
      tempK: "345 K",
      massGrams: "190 g",
      toleranceMm: "±0.050 mm",
      heritageNote: "Ganesan Ch. 12: Independent 4PK multi-ribbed belt (860 mm) driven by outer crankshaft TVD sheave. Isolated drive isolates passenger compartment from engine torsional pulsations."
    };
    this.interactiveMeshes.push(this.feadBelt2Mesh);
    this.feadGroup.add(this.feadBelt2Mesh);

    // Register FEAD for Exploded Assembly
    this.explodedAssemblies.fead = [
      { group: this.feadGroup, basePos: new THREE.Vector3(0, 0, 0) }
    ];
  }

  _buildTwinTurbochargers() {
    this.turboGroup.clear();
    this.turboImpellers = [];
    this.explodedAssemblies.turbos = [];
    this.turbineHousings = [];

    // Symmetrical Twin Turbochargers: Right Bank (+X) and Left Bank (-X)
    // Mounted on outside flanks alongside cylinder banks with CAD precision
    const turboConfigs = [
      { side: 'R', sign: 1,  x:  2.28, y: 1.35, z: -0.25 },
      { side: 'L', sign: -1, x: -2.28, y: 1.35, z: -0.25 }
    ];

    turboConfigs.forEach(cfg => {
      const tbGroup = new THREE.Group();
      tbGroup.position.set(cfg.x, cfg.y, cfg.z);

      // All rotating parts share the exact same longitudinal Z axis (parallel to crankshaft)

      // 1. Turbine Exhaust Downpipe (Exhaust discharge running rearward along -Z)
      const downpipeFlangeGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 24);
      downpipeFlangeGeo.rotateX(Math.PI / 2);
      const dpFlange = new THREE.Mesh(downpipeFlangeGeo, this.materials.turboTurbine);
      dpFlange.position.set(0, 0, -0.38);
      tbGroup.add(dpFlange);

      // High-flow downpipe tube extending rearward
      const downpipeGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.0, 24);
      downpipeGeo.rotateX(Math.PI / 2);
      const downpipeMesh = new THREE.Mesh(downpipeGeo, this.materials.turboTurbine);
      downpipeMesh.position.set(0, -0.04, -0.90);
      downpipeMesh.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Exhaust Downpipe (Hot Side)`,
        metallurgy: "Hydroformed 321 Austenitic Stainless Steel",
        tempK: "880 K",
        massGrams: "3,850 g",
        toleranceMm: "±0.015 mm",
        heritageNote: "Low-backpressure mandrel-bent downpipe routing exhaust gases to catalytic converters"
      };
      this.interactiveMeshes.push(downpipeMesh);
      tbGroup.add(downpipeMesh);

      // 2. Turbine Volute Housing (Cast Iron Snail Shell, Hot Side)
      const turbineGeo = new THREE.TorusGeometry(0.33, 0.11, 20, 36, Math.PI * 1.85);
      const turbineMesh = new THREE.Mesh(turbineGeo, this.materials.turboTurbine);
      turbineMesh.position.set(0, 0, -0.27);
      turbineMesh.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Inconel Turbine Volute Housing`,
        metallurgy: "D-5S High-Nickel Ni-Resist Ductile Iron with Inconel 713C Turbine Wheel",
        tempK: "1,180 K",
        massGrams: "6,800 g",
        toleranceMm: "±0.008 mm",
        heritageNote: "Twin-scroll volute directing exhaust gas pulses onto Inconel turbine wheel at up to 210,000 RPM"
      };
      this.interactiveMeshes.push(turbineMesh);
      this.turbineHousings.push(turbineMesh);
      tbGroup.add(turbineMesh);

      // Turbine Tangential Inlet Flange (Faces inward to mate cleanly with header collector)
      const turbInletGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.22, 16);
      turbInletGeo.rotateZ(Math.PI / 2);
      const turbInlet = new THREE.Mesh(turbInletGeo, this.materials.turboTurbine);
      turbInlet.position.set(-cfg.sign * 0.28, 0.08, -0.27);
      tbGroup.add(turbInlet);

      // 3. CHRA Center Bearing Cartridge (Water & Oil Cooled Center Housing)
      const chraGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.28, 20);
      chraGeo.rotateX(Math.PI / 2);
      const chraMesh = new THREE.Mesh(chraGeo, this.materials.gear);
      chraMesh.position.set(0, 0, 0);
      chraMesh.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} CHRA Ceramic Ball Bearing Cartridge`,
        metallurgy: "Silicon Nitride (Si3N4) Ceramic Ball Bearings in Nodular Iron Core",
        tempK: "460 K",
        massGrams: "2,400 g",
        toleranceMm: "±0.002 mm",
        heritageNote: "Water and oil cooled center housing providing frictionless spool-up with near-zero lag"
      };
      this.interactiveMeshes.push(chraMesh);
      tbGroup.add(chraMesh);

      // CHRA Cooling Ribs / Flanges
      for (const ribZ of [-0.08, 0, 0.08]) {
        const ribGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.02, 20);
        ribGeo.rotateX(Math.PI / 2);
        const rib = new THREE.Mesh(ribGeo, this.materials.gear);
        rib.position.set(0, 0, ribZ);
        tbGroup.add(rib);
      }

      // Oil Feed Line (top vertical fitting)
      const oilLineGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.32, 12);
      const feedLine = new THREE.Mesh(oilLineGeo, this.materials.starlightChrome);
      feedLine.position.set(0, 0.22, 0);
      tbGroup.add(feedLine);

      // Oil Drain Line (bottom vertical fitting)
      const drainLineGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.32, 12);
      const drainLine = new THREE.Mesh(drainLineGeo, this.materials.starlightChrome);
      drainLine.position.set(0, -0.22, 0);
      tbGroup.add(drainLine);

      // 4. Compressor Housing (Mirror Billet Aluminum Volute, Cold Side)
      const compGeo = new THREE.TorusGeometry(0.36, 0.12, 20, 36, Math.PI * 1.85);
      const compMesh = new THREE.Mesh(compGeo, this.materials.turboCompressor);
      compMesh.position.set(0, 0, 0.27);
      compMesh.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Billet CNC Compressor Volute`,
        metallurgy: "A356.0 Aerospace Cast Aluminum (T6 Tempered)",
        tempK: "390 K",
        massGrams: "3,200 g",
        toleranceMm: "±0.005 mm",
        heritageNote: "Ported shroud anti-surge ring delivering continuous 1.62 bar absolute boost pressure"
      };
      this.interactiveMeshes.push(compMesh);
      tbGroup.add(compMesh);

      // Compressor Inlet Bellmouth (Velocity Stack facing forward along +Z)
      const inletGeo = new THREE.CylinderGeometry(0.20, 0.16, 0.32, 24);
      inletGeo.rotateX(Math.PI / 2);
      const inletMesh = new THREE.Mesh(inletGeo, this.materials.turboCompressor);
      inletMesh.position.set(0, 0, 0.55);
      tbGroup.add(inletMesh);

      // Compressor Impeller Wheel (Billet CNC Spinner with 8 aerodynamic blades)
      const impellerGroup = new THREE.Group();
      impellerGroup.position.set(0, 0, 0.32);

      const noseConeGeo = new THREE.ConeGeometry(0.06, 0.14, 16);
      noseConeGeo.rotateX(Math.PI / 2);
      const noseCone = new THREE.Mesh(noseConeGeo, this.materials.starlightChrome);
      noseCone.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Billet Titanium Compressor Impeller`,
        metallurgy: "Milled 5-Axis Forged Ti-6Al-4V Titanium Alloy",
        tempK: "380 K",
        massGrams: "215 g",
        toleranceMm: "±0.001 mm",
        heritageNote: "Ultra-low inertia extended-tip aerodynamic wheel achieving full boost at just 1,600 RPM"
      };
      this.interactiveMeshes.push(noseCone);
      impellerGroup.add(noseCone);

      for (let b = 0; b < 8; b++) {
        const bladeGeo = new THREE.BoxGeometry(0.14, 0.012, 0.08);
        const blade = new THREE.Mesh(bladeGeo, this.materials.turboCompressor);
        const angle = (b / 8) * Math.PI * 2;
        blade.position.set(Math.cos(angle) * 0.09, Math.sin(angle) * 0.09, 0);
        blade.rotation.z = angle + 0.35;
        blade.rotation.x = 0.25;
        impellerGroup.add(blade);
      }
      tbGroup.add(impellerGroup);
      this.turboImpellers.push(impellerGroup);

      // Compressor Charge Boost Pipe (leads upward/inward into intercooler plenum)
      const boostPipeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-cfg.sign * 0.24, 0.28, 0.27),
        new THREE.Vector3(-cfg.sign * 0.55, 0.65, 0.24),
        new THREE.Vector3(-cfg.sign * 0.85, 0.95, 0.22)
      ]);
      const boostPipeGeo = new THREE.TubeGeometry(boostPipeCurve, 20, 0.085, 16, false);
      const boostPipeMesh = new THREE.Mesh(boostPipeGeo, this.materials.starlightChrome);
      tbGroup.add(boostPipeMesh);

      // 5. Wastegate Actuator Canister & Calibrated Linkage
      const wgBracketGeo = new THREE.BoxGeometry(0.18, 0.03, 0.08);
      const wgBracket = new THREE.Mesh(wgBracketGeo, this.materials.gear);
      wgBracket.position.set(cfg.sign * 0.32, 0.12, 0.10);
      tbGroup.add(wgBracket);

      // Actuator canister cylinder aligned along Z
      const wastegateGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.22, 18);
      wastegateGeo.rotateX(Math.PI / 2);
      const wastegate = new THREE.Mesh(wastegateGeo, this.materials.starlightChrome);
      wastegate.position.set(cfg.sign * 0.40, 0.12, 0.02);
      wastegate.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Electronic Wastegate Actuator`,
        metallurgy: "Stainless Steel Diaphragm with High-Speed Stepper Motor",
        tempK: "370 K",
        massGrams: "780 g",
        toleranceMm: "±0.010 mm",
        heritageNote: "Closed-loop electronic boost modulation delivering the signature Rolls-Royce flat 900 Nm wave"
      };
      this.interactiveMeshes.push(wastegate);
      tbGroup.add(wastegate);

      // Stainless actuator rod running rearward to turbine wastegate flapper arm
      const rodGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.26, 12);
      rodGeo.rotateX(Math.PI / 2);
      const rod = new THREE.Mesh(rodGeo, this.materials.starlightChrome);
      rod.position.set(cfg.sign * 0.40, 0.12, -0.22);
      tbGroup.add(rod);

      // Flapper pivot arm on turbine housing
      const flapperArmGeo = new THREE.BoxGeometry(0.12, 0.02, 0.04);
      const flapperArm = new THREE.Mesh(flapperArmGeo, this.materials.turboTurbine);
      flapperArm.position.set(cfg.sign * 0.34, 0.12, -0.35);
      tbGroup.add(flapperArm);

      this.turboGroup.add(tbGroup);

      // Exploded view registration
      this.explodedAssemblies.turbos.push({
        group: tbGroup,
        basePos: tbGroup.position.clone(),
        sign: cfg.sign
      });
    });
  }

  _buildExhaustHeaders() {
    this.exhaustHeadersGroup.clear();
    this.explodedAssemblies.exhausts = [];
    this.exhaustRunners = [];

    const crankLength = 6 * CYL_SPACING;
    const zStart = (crankLength / 2) - (CYL_SPACING / 2);

    const banks = [
      { side: 'R', sign: 1,  bankAngle:  BANK_ANGLE, turboX:  2.28, turboY: 1.35, turboZ: -0.25 },
      { side: 'L', sign: -1, bankAngle: -BANK_ANGLE, turboX: -2.28, turboY: 1.35, turboZ: -0.25 }
    ];

    banks.forEach(b => {
      const bankGroup = new THREE.Group();
      const port_u = 2.68;
      const port_v = b.sign * 0.38;
      const portX = port_u * Math.sin(b.bankAngle) + port_v * Math.cos(b.bankAngle);
      const portY = port_u * Math.cos(b.bankAngle) - port_v * Math.sin(b.bankAngle);

      // Turbine Inlet collector point (where runners merge)
      const collectorX = b.turboX - b.sign * 0.28;
      const collectorY = b.turboY + 0.08;
      const collectorZ = b.turboZ - 0.27;

      // 6 Tuned Stainless Steel Header Runners for cylinders 1-6 / 7-12
      for (let c = 0; c < 6; c++) {
        const zOffset = b.side === 'R' ? 0.08 : -0.08;
        const cylZ = zStart - c * CYL_SPACING + zOffset;
        const cylNum = b.side === 'R' ? c + 1 : c + 7;

        // Exhaust port collar flange
        const flangeGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16);
        flangeGeo.rotateZ(Math.PI / 2);
        const flange = new THREE.Mesh(flangeGeo, this.materials.exhaustHeader);
        flange.position.set(portX, portY, cylZ);
        bankGroup.add(flange);

        // Smooth sweeping 3D runner curve
        const midX = (portX + collectorX) * 0.5 + b.sign * 0.12;
        const midY = (portY + collectorY) * 0.5 - 0.15;
        const midZ = (cylZ + collectorZ) * 0.5;

        const runnerCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(portX, portY, cylZ),
          new THREE.Vector3(portX + b.sign * 0.18, portY - 0.25, cylZ * 0.85 + collectorZ * 0.15),
          new THREE.Vector3(midX, midY, midZ),
          new THREE.Vector3(collectorX, collectorY, collectorZ)
        ]);

        const runnerGeo = new THREE.TubeGeometry(runnerCurve, 24, 0.048, 12, false);
        const runnerMesh = new THREE.Mesh(runnerGeo, this.materials.exhaustHeader);
        runnerMesh.userData.partInfo = {
          name: `Equal-Length Exhaust Runner (Cylinder #${cylNum})`,
          metallurgy: "Hydroformed 321 Stainless Steel (1.5mm wall thickness)",
          tempK: "1,050 K",
          massGrams: "480 g",
          toleranceMm: "±0.010 mm",
          heritageNote: "Equal-length runner pulse tuning scavenges residual combustion exhaust pulses"
        };
        this.interactiveMeshes.push(runnerMesh);
        this.exhaustRunners.push(runnerMesh);
        bankGroup.add(runnerMesh);
      }

      // Collector merge cone
      const colGeo = new THREE.ConeGeometry(0.16, 0.24, 16);
      colGeo.rotateZ(b.sign * (Math.PI / 2));
      const colMesh = new THREE.Mesh(colGeo, this.materials.exhaustHeader);
      colMesh.position.set(collectorX - b.sign * 0.08, collectorY, collectorZ);
      colMesh.userData.partInfo = {
        name: `${b.side === 'R' ? 'Bank 1' : 'Bank 2'} Exhaust Collector Merge Pyramid`,
        metallurgy: "Investment Cast 321 Stainless Steel",
        tempK: "1,120 K",
        massGrams: "1,250 g",
        toleranceMm: "±0.005 mm",
        heritageNote: "Aerodynamic merge collector converting gas kinetic velocity into turbine drive energy"
      };
      this.interactiveMeshes.push(colMesh);
      bankGroup.add(colMesh);

      this.exhaustHeadersGroup.add(bankGroup);
      this.explodedAssemblies.exhausts.push({
        group: bankGroup,
        basePos: bankGroup.position.clone(),
        sign: b.sign
      });
    });
  }

  _buildIntercoolersAndPlenums() {
    this.intercoolerGroup.clear();
    this.explodedAssemblies.intercoolers = [];
    this.scvFlaps = [];

    const crankLength = 6 * CYL_SPACING;
    const intercoolerLength = crankLength + 0.2;

    // Dual Water-to-Air Charge Air Coolers sitting above cylinder banks
    const icConfigs = [
      { side: 'R', sign: 1,  x:  1.25, y: 2.35 },
      { side: 'L', sign: -1, x: -1.25, y: 2.35 }
    ];

    icConfigs.forEach(cfg => {
      const icGroup = new THREE.Group();
      icGroup.position.set(cfg.x, cfg.y, 0);
      icGroup.rotation.z = cfg.sign * (BANK_ANGLE * 0.4);

      // 1. Main Charge Cooler Billet Aluminum Enclosure
      const housingGeo = new THREE.BoxGeometry(0.92, 0.42, intercoolerLength);
      const housing = new THREE.Mesh(housingGeo, this.materials.intercooler);
      housing.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Water-to-Air Charge Air Cooler`,
        metallurgy: "Furnace-Brazed Aluminum Core with Cast End Tanks",
        tempK: "325 K",
        massGrams: "8,900 g",
        toleranceMm: "±0.008 mm",
        heritageNote: "Dedicated secondary cooling radiator circuit cooling intake air from 160°C down to 40°C"
      };
      this.interactiveMeshes.push(housing);
      icGroup.add(housing);

      // 2. Goodwood Piano Black Acoustic Shroud Top Cover
      const shroudGeo = new THREE.BoxGeometry(0.86, 0.06, intercoolerLength - 0.2);
      const shroud = new THREE.Mesh(shroudGeo, this.materials.pianoBlack);
      shroud.position.y = 0.22;
      shroud.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Acoustic Damping Cover`,
        metallurgy: "Multilayer Composite with Goodwood Piano Black Finish",
        tempK: "320 K",
        massGrams: "1,600 g",
        toleranceMm: "±0.015 mm",
        heritageNote: "Sound-deadening composite shell isolating high-frequency turbo induction hiss"
      };
      this.interactiveMeshes.push(shroud);
      icGroup.add(shroud);

      // 3. Rolls-Royce Starlight Mirror-Polished Center Plaque
      const plaqueGeo = new THREE.BoxGeometry(0.48, 0.02, 2.4);
      const plaque = new THREE.Mesh(plaqueGeo, this.materials.starlightChrome);
      plaque.position.set(0, 0.255, 0);
      plaque.userData.partInfo = {
        name: "Rolls-Royce Goodwood Hand-Built Bespoke Plaque",
        metallurgy: "Mirror-Polished Stainless Ingot with Laser-Etched Insignia",
        tempK: "315 K",
        massGrams: "650 g",
        toleranceMm: "±0.001 mm",
        heritageNote: "Hand-engraved signature of the master engine builder at Goodwood, West Sussex"
      };
      this.interactiveMeshes.push(plaque);

      // Official Rolls-Royce Vitreous Enamel Crest on Plaque
      const icBadgeGeo = new THREE.PlaneGeometry(0.24, 0.39);
      icBadgeGeo.rotateX(-Math.PI / 2);
      const icBadge = new THREE.Mesh(icBadgeGeo, this.materials.rrBadge);
      icBadge.position.set(0, 0.012, 0.2);
      plaque.add(icBadge);

      icGroup.add(plaque);

      // Subtle longitudinal accent fin lines
      for (let l = -2; l <= 2; l++) {
        const stripeGeo = new THREE.BoxGeometry(0.04, 0.015, intercoolerLength - 0.4);
        const stripe = new THREE.Mesh(stripeGeo, this.materials.starlightChrome);
        stripe.position.set(l * 0.18, 0.252, 0);
        icGroup.add(stripe);
      }

      // 4. Polished Intake Runner Horns with Ganesan Swirl Control Valves (SCV)
      // Reference: Ganesan Section 20.8.6 (Fig. 20.10, p. 678)
      const scvShaftGeo = new THREE.CylinderGeometry(0.02, 0.02, intercoolerLength - 0.2, 12);
      scvShaftGeo.rotateX(Math.PI / 2);
      const scvShaft = new THREE.Mesh(scvShaftGeo, this.materials.starlightChrome);
      scvShaft.position.set(-cfg.sign * 0.40, -0.32, 0);
      scvShaft.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Swirl Control Valve (SCV) Operating Spindle`,
        metallurgy: "Stainless Steel Operating Spindle with Precision Needle Bearings",
        tempK: "320 K",
        massGrams: "420 g",
        toleranceMm: "±0.002 mm",
        heritageNote: "Ganesan Fig. 20.10: Electronic actuator rotates spindle to close secondary runner at cruising speeds, forcing air into helical port for lean burn"
      };
      this.interactiveMeshes.push(scvShaft);
      icGroup.add(scvShaft);

      // SCV Electronic Servo Actuator at front of manifold
      const scvActGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.16, 16);
      scvActGeo.rotateZ(Math.PI / 2);
      const scvAct = new THREE.Mesh(scvActGeo, this.materials.pianoBlack);
      scvAct.position.set(-cfg.sign * 0.40, -0.32, (intercoolerLength / 2) - 0.05);
      icGroup.add(scvAct);

      const zStart = (crankLength / 2) - (CYL_SPACING / 2);
      for (let c = 0; c < 6; c++) {
        const runnerZ = zStart - c * CYL_SPACING;
        const runnerGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.55, 16);
        const runner = new THREE.Mesh(runnerGeo, this.materials.starlightChrome);
        runner.position.set(-cfg.sign * 0.28, -0.35, runnerZ);
        runner.rotation.z = -cfg.sign * (BANK_ANGLE * 0.6);
        icGroup.add(runner);

        // Individual SCV Butterfly Flap in secondary intake path
        const scvFlapGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.015, 20);
        scvFlapGeo.rotateX(Math.PI / 2);
        const scvFlap = new THREE.Mesh(scvFlapGeo, this.materials.gear);
        scvFlap.position.set(-cfg.sign * 0.32, -0.32, runnerZ);
        scvFlap.userData.partInfo = {
          name: `Cylinder ${cfg.side === 'R' ? c + 1 : c + 7} Swirl Control Butterfly Flap`,
          metallurgy: "High-Tensile Stamped Stainless Disc on Ground Spindle",
          tempK: "320 K",
          massGrams: "24 g",
          toleranceMm: "±0.005 mm",
          heritageNote: "Ganesan Section 20.8.6 & Fig. 20.10: In lean mode, flap closes to create intense helical swirl (A/F up to 24:1) with minimum fuel wastage"
        };
        this.interactiveMeshes.push(scvFlap);
        this.scvFlaps.push(scvFlap);
        icGroup.add(scvFlap);
      }

      this.intercoolerGroup.add(icGroup);
      this.explodedAssemblies.intercoolers.push({
        group: icGroup,
        basePos: icGroup.position.clone(),
        sign: cfg.sign
      });
    });

    // 5. Water Cooling Crossover Manifolds (Valley front & rear)
    [-intercoolerLength / 2 + 0.4, intercoolerLength / 2 - 0.4].forEach(zPos => {
      const crossTubeGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 16);
      crossTubeGeo.rotateZ(Math.PI / 2);
      const crossTube = new THREE.Mesh(crossTubeGeo, this.materials.starlightChrome);
      crossTube.position.set(0, 2.35, zPos);
      crossTube.userData.partInfo = {
        name: "Coolant Crossover Distribution Pipe",
        metallurgy: "Seamless Extruded Aluminum Alloy 6061-T6",
        tempK: "330 K",
        massGrams: "1,150 g",
        toleranceMm: "±0.005 mm",
        heritageNote: "Equalizes coolant temperature between Bank 1 and Bank 2 within 0.5°C"
      };
      this.interactiveMeshes.push(crossTube);
      this.intercoolerGroup.add(crossTube);
    });
  }

  _buildGdiFuelSystem() {
    this.fuelSystemGroup.clear();
    this.explodedAssemblies.fuelSystem = [];

    const crankLength = 6 * CYL_SPACING;
    const railConfigs = [
      { side: 'R', sign: 1,  x:  0.88, y: 1.82 },
      { side: 'L', sign: -1, x: -0.88, y: 1.82 }
    ];

    railConfigs.forEach(cfg => {
      const railGroup = new THREE.Group();
      railGroup.position.set(cfg.x, cfg.y, 0);

      // 1. High-Pressure Forged Stainless Common Rail (200-350 bar)
      const railTubeGeo = new THREE.CylinderGeometry(0.045, 0.045, crankLength + 0.1, 16);
      railTubeGeo.rotateX(Math.PI / 2);
      const railTube = new THREE.Mesh(railTubeGeo, this.materials.starlightChrome);
      railTube.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} High-Pressure Common Rail (350 bar)`,
        metallurgy: "High-Yield Forged Stainless Steel Alloy (Nitride Hardened)",
        tempK: "340 K",
        massGrams: "2,450 g",
        toleranceMm: "±0.002 mm",
        heritageNote: "Maintains pulsation-damped 350 bar hydrostatic pressure for piezoelectric micro-droplet injection"
      };
      this.interactiveMeshes.push(railTube);
      railGroup.add(railTube);

      // 2. High-Pressure Piezo Direct Fuel Injectors (6 per bank)
      const zStart = (crankLength / 2) - (CYL_SPACING / 2);
      for (let c = 0; c < 6; c++) {
        const cylZ = zStart - c * CYL_SPACING;
        const injGroup = new THREE.Group();
        injGroup.position.set(0, -0.08, cylZ);
        injGroup.rotation.z = -cfg.sign * (BANK_ANGLE * 0.5);

        // Injector Body
        const bodyGeo = new THREE.CylinderGeometry(0.022, 0.016, 0.32, 16);
        const bodyMesh = new THREE.Mesh(bodyGeo, this.materials.sparkMetal);
        bodyMesh.userData.partInfo = {
          name: `Cylinder ${cfg.side === 'R' ? c + 1 : c + 7} Piezo Direct Fuel Injector`,
          metallurgy: "Multilayer Ceramic Piezoelectric Crystal Stack in Invar Housing",
          tempK: "385 K",
          massGrams: "185 g",
          toleranceMm: "±0.0005 mm",
          heritageNote: "Delivers up to 5 ultra-precise injection pulses per combustion event at 350 bar"
        };
        this.interactiveMeshes.push(bodyMesh);
        injGroup.add(bodyMesh);

        // Injector Electrical Connector Collar
        const collarGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.06, 12);
        const collar = new THREE.Mesh(collarGeo, this.materials.pianoBlack);
        collar.position.y = 0.12;
        injGroup.add(collar);

        railGroup.add(injGroup);
      }

      // 3. High-Pressure Mechanical Fuel Pump at rear of rail
      const hpPumpGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.36, 24);
      hpPumpGeo.rotateX(Math.PI / 2);
      const hpPump = new THREE.Mesh(hpPumpGeo, this.materials.starlightChrome);
      hpPump.position.set(0, 0.06, -crankLength / 2 - 0.18);
      hpPump.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Camshaft-Driven HP Fuel Pump`,
        metallurgy: "DLC-Coated Piston in Forged Stainless Steel Pump Body",
        tempK: "355 K",
        massGrams: "3,100 g",
        toleranceMm: "±0.001 mm",
        heritageNote: "Driven by triple-lobe cam on exhaust camshaft, generating 350 bar system rail pressure"
      };
      this.interactiveMeshes.push(hpPump);
      railGroup.add(hpPump);

      this.fuelSystemGroup.add(railGroup);
      this.explodedAssemblies.fuelSystem.push({
        group: railGroup,
        basePos: railGroup.position.clone(),
        sign: cfg.sign
      });
    });
  }

  _buildCatalyticConverters() {
    this.catalyticGroup.clear();
    this.explodedAssemblies.catalytic = [];

    const catConfigs = [
      { side: 'R', sign: 1,  x:  1.95, y: 0.15, z: -0.65 },
      { side: 'L', sign: -1, x: -1.95, y: 0.15, z: -0.65 }
    ];

    catConfigs.forEach(cfg => {
      const catGroup = new THREE.Group();
      catGroup.position.set(cfg.x, cfg.y, cfg.z);
      catGroup.rotation.y = cfg.sign * 0.12;

      // 1. Close-Coupled Three-Way Catalytic Converter Canister
      const canGeo = new THREE.CylinderGeometry(0.32, 0.28, 1.1, 24);
      canGeo.rotateX(Math.PI / 2);
      const canMesh = new THREE.Mesh(canGeo, this.materials.exhaustHeader);
      canMesh.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Close-Coupled Catalytic Converter`,
        metallurgy: "Dual Cordierite Monolith Substrate with Platinum-Palladium-Rhodium Washcoat",
        tempK: "680 K (Light-Off > 250°C)",
        massGrams: "7,400 g",
        toleranceMm: "±0.010 mm",
        heritageNote: "99.4% conversion efficiency for HC, CO, and NOx within 18 seconds of cold start"
      };
      this.interactiveMeshes.push(canMesh);
      catGroup.add(canMesh);

      // 2. Embossed Heat Shield Cover
      const shieldGeo = new THREE.CylinderGeometry(0.34, 0.30, 0.95, 24, 1, true, 0, Math.PI);
      shieldGeo.rotateX(Math.PI / 2);
      shieldGeo.rotateZ(cfg.sign * 0.8);
      const shieldMesh = new THREE.Mesh(shieldGeo, this.materials.starlightChrome);
      shieldMesh.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Multi-Layer Thermal Heat Shield`,
        metallurgy: "Embossed Dimpled Inconel-625 Foil with Aerogel Insulation Core",
        tempK: "360 K",
        massGrams: "1,200 g",
        toleranceMm: "±0.020 mm",
        heritageNote: "Retains 90% of exhaust thermal energy to maximize catalytic light-off kinetics"
      };
      this.interactiveMeshes.push(shieldMesh);
      catGroup.add(shieldMesh);

      // 3. Heated Wideband Lambda Oxygen Sensor (Pre-Catalyst)
      const o2SensorGeo = new THREE.CylinderGeometry(0.035, 0.025, 0.24, 12);
      o2SensorGeo.rotateZ(cfg.sign * (Math.PI / 3));
      const o2Sensor = new THREE.Mesh(o2SensorGeo, this.materials.sparkMetal);
      o2Sensor.position.set(cfg.sign * 0.25, 0.15, 0.38);
      o2Sensor.userData.partInfo = {
        name: `${cfg.side === 'R' ? 'Bank 1' : 'Bank 2'} Pre-Cat Wideband Lambda Sensor`,
        metallurgy: "Zirconia (ZrO2) Solid Electrolyte with Heated Platinum Electrodes",
        tempK: "650 K",
        massGrams: "210 g",
        toleranceMm: "±0.005 mm",
        heritageNote: "Closed-loop feedback regulating air-fuel equivalence ratio lambda = 1.000 ± 0.003"
      };
      this.interactiveMeshes.push(o2Sensor);
      catGroup.add(o2Sensor);

      // 4. Downpipe to exhaust tunnel
      const downpipeGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.9, 20);
      downpipeGeo.rotateX(Math.PI / 2 - 0.2);
      const downpipe = new THREE.Mesh(downpipeGeo, this.materials.exhaustHeader);
      downpipe.position.set(0, -0.1, -0.85);
      catGroup.add(downpipe);

      this.catalyticGroup.add(catGroup);
      this.explodedAssemblies.catalytic.push({
        group: catGroup,
        basePos: catGroup.position.clone(),
        sign: cfg.sign
      });
    });
  }

  _buildLubricationSystem() {
    this.lubricationGroup.clear();
    this.explodedAssemblies.lubrication = [];

    const lubGroup = new THREE.Group();
    lubGroup.position.set(0, -1.05, 0);

    const crankLength = 6 * CYL_SPACING;

    // 1. Dry/Wet Hybrid Oil Sump Pan (Lower crankcase base)
    const panGeo = new THREE.BoxGeometry(1.5, 0.28, crankLength + 0.3);
    const panMesh = new THREE.Mesh(panGeo, this.materials.pianoBlack);
    panMesh.userData.partInfo = {
      name: "Die-Cast Aluminum Structural Oil Pan & Lower Bedplate",
      metallurgy: "AlSi9Cu3 Pressure Die-Casting with Cast Iron Main Bearing Inserts",
      tempK: "365 K",
      massGrams: "14,200 g",
      toleranceMm: "±0.010 mm",
      heritageNote: "Structural stiffening bedplate cross-bolted to engine block, preventing torsional deflection"
    };
    this.interactiveMeshes.push(panMesh);
    lubGroup.add(panMesh);

    // 2. High-Capacity Multi-Stage Gerotor Oil Pump (Front lower crank drive)
    const pumpGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.22, 24);
    pumpGeo.rotateZ(Math.PI / 2);
    const pumpMesh = new THREE.Mesh(pumpGeo, this.materials.starlightChrome);
    pumpMesh.position.set(0, 0.08, crankLength / 2 + 0.12);
    pumpMesh.userData.partInfo = {
      name: "Variable-Displacement Dual-Stage Gerotor Oil Pump",
      metallurgy: "Sintered Steel Rotor with Squeeze-Cast Housing",
      tempK: "360 K",
      massGrams: "3,850 g",
      toleranceMm: "±0.002 mm",
      heritageNote: "Map-controlled pressure delivery delivering 4.5 bar oil pressure to hydrodynamic rod bearings"
    };
    this.interactiveMeshes.push(pumpMesh);
    lubGroup.add(pumpMesh);

    // 3. Liquid-Cooled Oil-to-Water Plate Heat Exchanger & Billet Filter Housing
    const coolerGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.42, 24);
    const coolerMesh = new THREE.Mesh(coolerGeo, this.materials.pianoBlack);
    coolerMesh.position.set(0.68, 0.14, crankLength / 2 - 0.4);
    coolerMesh.userData.partInfo = {
      name: "Oil-to-Coolant 12-Plate Stainless Heat Exchanger",
      metallurgy: "Vacuum-Brazed Stainless Steel Stamped Plate Matrix",
      tempK: "360 K",
      massGrams: "2,600 g",
      toleranceMm: "±0.005 mm",
      heritageNote: "Rapidly heats oil during cold starts and stabilizes peak oil temperature at 95°C under high load"
    };
    this.interactiveMeshes.push(coolerMesh);
    lubGroup.add(coolerMesh);

    // Chrome Spin-On Filter Cap
    const filterCapGeo = new THREE.CylinderGeometry(0.222, 0.222, 0.05, 24);
    const filterCap = new THREE.Mesh(filterCapGeo, this.materials.starlightChrome);
    filterCap.position.set(0.68, 0.36, crankLength / 2 - 0.4);
    lubGroup.add(filterCap);

    // 4. Main Pressurized Oil Galleries (Distribution Tubes)
    const galleryGeo = new THREE.CylinderGeometry(0.035, 0.035, crankLength + 0.1, 16);
    galleryGeo.rotateX(Math.PI / 2);
    const galleryMesh = new THREE.Mesh(galleryGeo, this.materials.starlightChrome);
    galleryMesh.position.set(0, 0.28, 0);
    lubGroup.add(galleryMesh);

    this.lubricationGroup.add(lubGroup);
    this.explodedAssemblies.lubrication.push({
      group: lubGroup,
      basePos: lubGroup.position.clone()
    });
  }

  _buildCooledEgrSystem() {
    this.egrGroup.clear();
    this.explodedAssemblies.egr = [];

    // Finned Cooled EGR Heat Exchanger & Electronic Stepper Valve
    // Reference: Ganesan Section 14.18 (Exhaust Gas Recirculation, pp. 443-445, Fig. 14.11)
    const egrAssembly = new THREE.Group();
    egrAssembly.position.set(0, 1.45, -1.8);

    // 1. Stainless Steel EGR Cooler Canister (Finned Heat Exchanger)
    const coolerGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.75, 24);
    coolerGeo.rotateX(Math.PI / 2);
    const coolerMat = new THREE.MeshStandardMaterial({ color: 0x9099a2, metalness: 0.85, roughness: 0.3 });
    const coolerMesh = new THREE.Mesh(coolerGeo, coolerMat);
    coolerMesh.userData.partInfo = {
      name: "Liquid-Cooled Exhaust Gas Recirculation (EGR) Cooler",
      metallurgy: "Laser-Welded Stainless Steel (AISI 316L) Shell-and-Tube Matrix",
      tempK: "420 K",
      massGrams: "2,850 g",
      toleranceMm: "±0.005 mm",
      heritageNote: "Ganesan Section 14.18: Drops exhaust gas temp from 750°C to 120°C before intake mixing to suppress peak flame temp and eliminate NOx"
    };
    this.interactiveMeshes.push(coolerMesh);
    egrAssembly.add(coolerMesh);

    // Cooling fins along cooler canister
    for (let f = -4; f <= 4; f++) {
      const finGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.02, 24);
      finGeo.rotateX(Math.PI / 2);
      const finMesh = new THREE.Mesh(finGeo, coolerMat);
      finMesh.position.z = f * 0.07;
      egrAssembly.add(finMesh);
    }

    // 2. Electronic Stepper Motor EGR Control Valve
    const valveBodyGeo = new THREE.BoxGeometry(0.22, 0.28, 0.22);
    const valveBody = new THREE.Mesh(valveBodyGeo, this.materials.pianoBlack);
    valveBody.position.set(0, 0.16, 0.45);
    valveBody.userData.partInfo = {
      name: "Electronic Fast-Response EGR Stepper Metering Valve",
      metallurgy: "Cast Iron Body with High-Torque Digital Stepper Actuator",
      tempK: "370 K",
      massGrams: "1,200 g",
      toleranceMm: "±0.001 mm",
      heritageNote: "Ganesan Fig. 20.10: Meters 0-20% inert exhaust gas into intake manifold; eliminates throttling pumping loss in cruising mode"
    };
    this.interactiveMeshes.push(valveBody);
    egrAssembly.add(valveBody);

    // 3. Stainless crossover tubes linking exhaust headers to intake plenum
    [-1, 1].forEach(sign => {
      const tubeGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.2, 16);
      tubeGeo.rotateZ(sign * (Math.PI / 4));
      const tube = new THREE.Mesh(tubeGeo, this.materials.starlightChrome);
      tube.position.set(sign * 0.45, -0.15, 0.1);
      egrAssembly.add(tube);
    });

    this.egrGroup.add(egrAssembly);
    this.explodedAssemblies.egr.push({
      group: egrAssembly,
      basePos: egrAssembly.position.clone()
    });
  }

  _buildStandingCoin() {
    this.coinGroup.clear();

    // The Historic 1906 Sir Henry Royce Coin Balance Test
    // Demonstrating absolute primary and secondary balance on edge in the intake valley
    const coinHolderGroup = new THREE.Group();
    coinHolderGroup.position.set(0, 1.88, 0.45);

    // 1. Polished Chrome Valley Pedestal / Engine Plaque
    const pedestalGeo = new THREE.BoxGeometry(0.65, 0.05, 0.65);
    const pedestal = new THREE.Mesh(pedestalGeo, this.materials.starlightChrome);
    pedestal.userData.partInfo = {
      name: "Royce Balance Test Calibration Pedestal",
      metallurgy: "Mirror-Lapped Stainless Steel (Optical Flatness)",
      tempK: "305 K",
      massGrams: "1,450 g",
      toleranceMm: "±0.0005 mm",
      heritageNote: "Optically flat platform mounted over engine crankcase valley for vibration testing"
    };
    this.interactiveMeshes.push(pedestal);
    coinHolderGroup.add(pedestal);

    // Inset Piano Black Medallion Pad
    const padGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.02, 32);
    const pad = new THREE.Mesh(padGeo, this.materials.pianoBlack);
    pad.position.y = 0.03;
    coinHolderGroup.add(pad);

    // 2. Standing Silver Coin (1906 British Sovereign / Silver Crown)
    const coinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.022, 48);
    coinGeo.rotateZ(Math.PI / 2);
    const coinMesh = new THREE.Mesh(coinGeo, this.materials.silverCoin);
    coinMesh.position.y = 0.18 + 0.04;
    coinMesh.rotation.y = 0.45; // Sits at an elegant 3/4 display angle
    coinMesh.userData.partInfo = {
      name: "1906 Rolls-Royce Silver Sovereign (Coin Test)",
      metallurgy: "92.5% Sterling Silver (Crown Coinage Alloy)",
      tempK: "298 K",
      massGrams: "28.28 g",
      toleranceMm: "±0.001 mm",
      heritageNote: "The historic proof of pure V12 balance: stays standing on its 1.2mm edge while revving to 6,000 RPM"
    };
    this.interactiveMeshes.push(coinMesh);
    coinHolderGroup.add(coinMesh);

    // Coin Milled Reeded Outer Edge Ring
    const rimGeo = new THREE.TorusGeometry(0.182, 0.012, 12, 48);
    rimGeo.rotateY(Math.PI / 2);
    const rimMesh = new THREE.Mesh(rimGeo, this.materials.silverCoin);
    rimMesh.position.y = 0.18 + 0.04;
    rimMesh.rotation.y = 0.45;
    coinHolderGroup.add(rimMesh);

    this.standingCoin = coinMesh;

    // 3. Official Rolls-Royce Goodwood Enamel Crest Badge Plaque
    const badgeHolderGeo = new THREE.BoxGeometry(0.38, 0.02, 0.62);
    const badgeHolder = new THREE.Mesh(badgeHolderGeo, this.materials.starlightChrome);
    badgeHolder.position.set(0, 0.015, 0.68);
    badgeHolder.rotation.x = 0.22;
    badgeHolder.userData.partInfo = {
      name: "Rolls-Royce Motor Cars Official Goodwood Crest",
      metallurgy: "Vitreous Cobalt Enamel on Solid Sterling Silver",
      tempK: "305 K",
      massGrams: "185 g",
      toleranceMm: "±0.0002 mm",
      heritageNote: "The official Rolls-Royce insignia featuring the interlocking RR monogram in authentic Goodwood Cobalt Blue"
    };
    this.interactiveMeshes.push(badgeHolder);
    coinHolderGroup.add(badgeHolder);

    const badgePlaneGeo = new THREE.PlaneGeometry(0.34, 0.55);
    badgePlaneGeo.rotateX(-Math.PI / 2);
    const badgePlane = new THREE.Mesh(badgePlaneGeo, this.materials.rrBadge);
    badgePlane.position.y = 0.012;
    badgeHolder.add(badgePlane);

    this.coinGroup.add(coinHolderGroup);
  }

  _buildGasParticles() {
    this.particlesGroup.clear();
    this.intakeParticles = [];
    this.exhaustParticles = [];

    // Intake Particles (Cyan / Blue fresh air-fuel mixture)
    const intakeMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending
    });

    // Exhaust Particles (Orange / Fire glow)
    const exhaustMat = new THREE.MeshBasicMaterial({
      color: 0xff3d00,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending
    });

    const particleGeo = new THREE.SphereGeometry(0.04, 8, 8);

    // Create 60 intake and 60 exhaust flow particles distributed across cylinders
    for (let i = 0; i < 60; i++) {
      const pIn = new THREE.Mesh(particleGeo, intakeMat);
      pIn.visible = false;
      this.particlesGroup.add(pIn);
      this.intakeParticles.push({ mesh: pIn, progress: Math.random(), cylIndex: i % 12 });

      const pEx = new THREE.Mesh(particleGeo, exhaustMat);
      pEx.visible = false;
      this.particlesGroup.add(pEx);
      this.exhaustParticles.push({ mesh: pEx, progress: Math.random(), cylIndex: i % 12 });
    }
  }

  _buildCallouts() {
    this.calloutsGroup.clear();

    // 3D Visual HUD Callout tags grounded in Prof. V. Ganesan "IC Engines"
    const calloutData = [
      { text: "Toroidal Squish Combustion Bowl · Ganesan Sec. 11.18.1", pos: new THREE.Vector3(0.45, 1.45, 0.4) },
      { text: "Atkinson Continuous VVT Phaser · Ganesan Eq. 2.73",     pos: new THREE.Vector3(-0.72, 2.3, 1.9) },
      { text: "Swirl Control Valve (SCV) · Ganesan Fig. 20.10",          pos: new THREE.Vector3(1.35, 1.9, 0.1) },
      { text: "Cooled EGR Heat Exchanger · Ganesan Sec. 14.18",          pos: new THREE.Vector3(0, 1.8, -1.8) },
      { text: "350-bar GDI Piezo Injector · Ganesan Sec. 20.6",         pos: new THREE.Vector3(-0.88, 1.95, -0.5) },
      { text: "Water-to-Air Charge Air Cooler · Ganesan Sec. 18.10.1",   pos: new THREE.Vector3(1.3, 2.7, -0.4) },
      { text: "Close-Coupled Catalyst & O2 · Ganesan Sec. 14.15",        pos: new THREE.Vector3(1.95, 0.35, -0.65) },
      { text: "Hydrodynamic Gerotor Bedplate · Ganesan Sec. 12.9.2",     pos: new THREE.Vector3(0, -1.1, 0.5) },
      { text: "Sir Henry Royce Coin Test · Primary & Secondary Balance", pos: new THREE.Vector3(0, 2.3, 0.45) }
    ];

    calloutData.forEach(item => {
      const dotGeo = new THREE.SphereGeometry(0.04, 12, 12);
      const dotMat = new THREE.MeshBasicMaterial({ color: 0x2997ff });
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.copy(item.pos);
      this.calloutsGroup.add(dot);

      // Line leader
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.35, 0.35, 0)
      ]);
      const lineMat = new THREE.LineBasicMaterial({ color: 0x2997ff, transparent: true, opacity: 0.5 });
      const line = new THREE.Line(lineGeo, lineMat);
      line.position.copy(item.pos);
      this.calloutsGroup.add(line);
    });
  }

  _getCurrentBlockMaterial() {
    switch (this.cutawayMode) {
      case 'glass':   return this.materials.blockGlass;
      case 'section': return this.materials.blockSection;
      case 'solid':   return this.materials.blockSolid;
      case 'xray':    return this.materials.blockXray;
      default:        return this.materials.blockGlass;
    }
  }

  setCutawayMode(mode) {
    this.cutawayMode = mode;
    this._buildEngineBlock();
  }

  setTheme(theme = 'light') {
    this.currentTheme = theme;
    const isLight = theme === 'light';

    // 1. Scene background and fog
    const bgColor = isLight ? 0xf5f5f7 : 0x000000;
    this.scene.background.setHex(bgColor);
    this.scene.fog.color.setHex(bgColor);
    this.scene.fog.density = isLight ? 0.015 : 0.035;

    // 2. Studio Lighting - Day mode is bright, crisp, and high-visibility
    if (this.ambientLight) {
      this.ambientLight.intensity = isLight ? 1.6 : 0.75;
    }
    if (this.keyLight) {
      this.keyLight.intensity = isLight ? 2.4 : 1.8;
    }
    if (this.fillLight) {
      this.fillLight.intensity = isLight ? 1.2 : 0.4;
      this.fillLight.color.setHex(isLight ? 0xf0f4f8 : 0x8bc34a);
    }
    if (this.blueRim) {
      this.blueRim.intensity = isLight ? 1.0 : 0.9;
    }
    if (this.groundLight) {
      this.groundLight.intensity = isLight ? 0.85 : 0.35;
      this.groundLight.color.setHex(isLight ? 0xffffff : 0xff9800);
    }

    // 3. Studio floor
    this._buildStudioFloor();

    // 4. Materials Adaptation
    if (this.materials.blockGlass) {
      this.materials.blockGlass.color.setHex(isLight ? 0x8fa3b7 : 0x243242);
      this.materials.blockGlass.opacity = isLight ? 0.45 : 0.65;
      this.materials.blockGlass.transmission = isLight ? 0.95 : 0.88;
      this.materials.blockGlass.roughness = isLight ? 0.06 : 0.12;
    }

    if (this.materials.blockSolid) {
      this.materials.blockSolid.color.setHex(isLight ? 0xc4c9d2 : 0x1f242c);
    }

    if (this.materials.blockSection) {
      this.materials.blockSection.color.setHex(isLight ? 0xb8bfc9 : 0x2a313d);
    }

    if (this.materials.blockXray) {
      this.materials.blockXray.color.setHex(isLight ? 0x0071e3 : 0x00f0ff);
    }

    // Rebuild engine block with active material
    this._buildEngineBlock();
  }

  setOverlay(name, enabled) {
    if (this.overlays.hasOwnProperty(name)) {
      this.overlays[name] = enabled;
      if (name === 'callouts') {
        this.calloutsGroup.visible = enabled;
      }
    }
  }

  isolateCylinder(cylId) {
    this.overlays.isolateCyl = cylId;
  }

  setCameraPreset(presetKey) {
    const preset = this.cameraPresets[presetKey];
    if (!preset) return;

    // Smooth lerp can be driven in update loop or instant
    this.camera.position.copy(preset.pos);
    this.controls.target.copy(preset.target);
    this.controls.update();
  }

  /**
   * Toggle Ganesan Atkinson & Stratified Lean Burn 3D Visual Articulations
   * Ref: Ganesan Section 20.8.6 (SCV helical swirl), Section 20.6 (Stratified lean fireball)
   * @param {boolean} isEco
   */
  setEcoMode(isEco) {
    this.isEcoMode = isEco;

    // 1. Swirl Control Valve (SCV) butterfly flaps
    this.scvFlaps.forEach(flap => {
      flap.rotation.y = isEco ? (Math.PI / 2) : 0;
    });

    // 2. Combustion flame coloring
    if (this.cylinderMeshes) {
      this.cylinderMeshes.forEach(cyl => {
        if (cyl.fireMesh && cyl.fireMesh.material) {
          cyl.fireMesh.material.color.setHex(isEco ? 0x38bdf8 : 0xff4500);
        }
        if (cyl.cylLight) {
          cyl.cylLight.color.setHex(isEco ? 0x60a5fa : 0xffaa44);
        }
      });
    }
  }

  /**
   * Main Kinematic Update Loop - updates all 12 cylinders and rotating parts
   * @param {object} engineState - from computeEngineState(crankAngleDeg, rpm)
   */
  update(engineState) {
    if (engineState.isEcoMode !== undefined && engineState.isEcoMode !== this.isEcoMode) {
      this.setEcoMode(engineState.isEcoMode);
    }

    const crankAngleRad = degToRad(engineState.crankAngleDeg);

    // 1. Rotate Crankshaft Group
    this.crankshaftGroup.rotation.z = crankAngleRad;

    // 2. Rotate Camshafts (Quad-cam at 1/2 speed) & VVT Phaser Rotors
    const camAngleRad = degToRad(engineState.camAngleDeg);
    this.camshaftMeshes.forEach(cam => {
      cam.group.rotation.z = camAngleRad;
    });
    if (this.phaserRotors) {
      this.phaserRotors.forEach(r => {
        r.rotation.z = camAngleRad;
      });
    }

    // 3. Articulate all 12 Cylinders (Pistons, Connecting Rods, Valves, Fireballs, Sparks)
    this.cylinderMeshes.forEach((cylMesh, idx) => {
      const state = engineState.cylinders[idx];
      const isIsolated = this.overlays.isolateCyl !== null && this.overlays.isolateCyl !== state.id;

      // Dim or hide if isolated
      cylMesh.pistonGroup.visible = !isIsolated;
      cylMesh.rodGroup.visible = !isIsolated;

      // Kinematic piston position along cylinder bore axis
      // state.kinematics.x is distance from crank axis to wrist pin in meters
      // Convert to 3D scene units with SCALE:
      const wristPinDist = state.kinematics.x * SCALE;
      const bankAngle = cylMesh.bankAngleRad;

      // Wrist pin 3D position
      const wristPinX = Math.sin(bankAngle) * wristPinDist;
      const wristPinY = Math.cos(bankAngle) * wristPinDist;
      const cylZ = cylMesh.cylZ;

      // Update Piston 3D Group
      cylMesh.pistonGroup.position.set(wristPinX, wristPinY, cylZ);
      cylMesh.pistonGroup.rotation.z = -bankAngle;

      // Crankpin 3D position for this cylinder's throw:
      // The crank throw angle is cylMesh.throwAngle
      const totalThrowAngleRad = crankAngleRad + degToRad(cylMesh.throwAngle);
      const crankPinX = -Math.sin(totalThrowAngleRad) * R;
      const crankPinY = Math.cos(totalThrowAngleRad) * R;

      // Update Connecting Rod 3D Group
      // Position big end at crankpin
      cylMesh.rodGroup.position.set(crankPinX, crankPinY, cylZ);

      // Rod points towards wristpin (dx, dy)
      const dx = wristPinX - crankPinX;
      const dy = wristPinY - crankPinY;
      const rodAngle = Math.atan2(dx, dy);
      cylMesh.rodGroup.rotation.z = -rodAngle;

      // 4. Valvetrain Lift & Helical Spring Compression
      const inLiftUnits = (state.valves.intakeMm / 1000.0) * SCALE;
      const exLiftUnits = (state.valves.exhaustMm / 1000.0) * SCALE;

      // Depress intake valves down into chamber
      cylMesh.inValves.forEach((v, vIdx) => {
        if (v.userData && v.userData.baseX !== undefined) {
          v.position.x = v.userData.baseX - inLiftUnits * Math.sin(bankAngle);
          v.position.y = v.userData.baseY - inLiftUnits * Math.cos(bankAngle);
        }
        // Compress helical spring visually
        const spring = cylMesh.inSprings[vIdx];
        if (spring) {
          const compFactor = 1.0 - (state.valves.intakeNorm * 0.35);
          spring.scale.set(1.0, compFactor, 1.0);
        }
      });

      // Depress exhaust valves down into chamber
      cylMesh.exValves.forEach((v, vIdx) => {
        if (v.userData && v.userData.baseX !== undefined) {
          v.position.x = v.userData.baseX - exLiftUnits * Math.sin(bankAngle);
          v.position.y = v.userData.baseY - exLiftUnits * Math.cos(bankAngle);
        }
        const spring = cylMesh.exSprings[vIdx];
        if (spring) {
          const compFactor = 1.0 - (state.valves.exhaustNorm * 0.35);
          spring.scale.set(1.0, compFactor, 1.0);
        }
      });

      // 5. In-Cylinder Combustion Fire FX & Spark Discharge
      if (this.overlays.combustionFx && !isIsolated) {
        // Spark plug glow
        if (cylMesh.sparkGlow) {
          cylMesh.sparkGlow.visible = state.isSparking;
          cylMesh.sparkGlow.material.opacity = state.isSparking ? 0.95 : 0.0;
        }

        // Combustion fireball
        if (cylMesh.fireMesh) {
          cylMesh.fireMesh.visible = state.isCombusting;
          if (state.isCombusting) {
            const fireIntensity = Math.sin((state.cycleDeg / 110) * Math.PI);
            cylMesh.fireMesh.material.opacity = fireIntensity * 0.85;
            cylMesh.fireMesh.scale.setScalar(0.9 + fireIntensity * 0.4);
            cylMesh.cylLight.intensity = fireIntensity * 4.5;
          } else {
            cylMesh.cylLight.intensity = 0;
          }
        }
      } else {
        if (cylMesh.sparkGlow) cylMesh.sparkGlow.visible = false;
        if (cylMesh.fireMesh) cylMesh.fireMesh.visible = false;
        cylMesh.cylLight.intensity = 0;
      }
    });

    // 6. Gas Flow Streamlines (Intake & Exhaust particles)
    if (this.overlays.gasFlow) {
      const dt = 0.016;
      this.intakeParticles.forEach(p => {
        const cylState = engineState.cylinders[p.cylIndex];
        const isIntake = cylState.phase.code === 'INTAKE';
        p.mesh.visible = isIntake;
        if (isIntake) {
          p.progress = (p.progress + dt * 2.5) % 1.0;
          const bankAngle = degToRad(cylState.bankAngle);
          const headX = Math.sin(bankAngle) * (R + L + 0.7);
          const headY = Math.cos(bankAngle) * (R + L + 0.7);
          // Stream from intake runner towards valve
          p.mesh.position.set(
            headX + (1.0 - p.progress) * 0.5 * (cylState.bank === 'R' ? -1 : 1),
            headY + (1.0 - p.progress) * 0.4,
            CYLINDERS[p.cylIndex].pin * CYL_SPACING - 3.2
          );
        }
      });

      this.exhaustParticles.forEach(p => {
        const cylState = engineState.cylinders[p.cylIndex];
        const isExhaust = cylState.phase.code === 'EXHAUST';
        p.mesh.visible = isExhaust;
        if (isExhaust) {
          p.progress = (p.progress + dt * 3.0) % 1.0;
          const bankAngle = degToRad(cylState.bankAngle);
          const headX = Math.sin(bankAngle) * (R + L + 0.65);
          const headY = Math.cos(bankAngle) * (R + L + 0.65);
          // Stream outward into exhaust header
          p.mesh.position.set(
            headX + p.progress * 0.8 * (cylState.bank === 'R' ? 1 : -1),
            headY + p.progress * 0.4,
            CYLINDERS[p.cylIndex].pin * CYL_SPACING - 3.2
          );
        }
      });
    } else {
      this.intakeParticles.forEach(p => p.mesh.visible = false);
      this.exhaustParticles.forEach(p => p.mesh.visible = false);
    }

    // 7. Dynamic Turbo Spool & Coin Micro-Stability Update
    if (this.turboImpellers && this.turboImpellers.length > 0) {
      const spoolStep = (engineState.rpm / 60.0) * 0.12;
      this.turboImpellers.forEach(imp => {
        imp.rotation.z += spoolStep;
      });
    }

    if (this.standingCoin && engineState.coinStability) {
      const microAmp = (engineState.coinStability.vibrationAmplitudeMm || 0.001) * 0.02;
      const t = performance.now() * 0.006;
      this.standingCoin.position.x = Math.sin(t * 16.0) * microAmp;
    }

    // 7b. Dynamic FEAD Dual-Belt & Pulley Rotations (Ganesan Ch. 12)
    if (this.feadPulleys && this.feadPulleys.length > 0) {
      this.feadPulleys.forEach(p => {
        p.group.rotation.z = crankAngleRad * p.ratio * p.dir;
      });
    }
    if (this.feadTensionerArm) {
      // Primary 8PK dynamic tensioner micro-deflection responding to 6th & 12th order torque pulses
      this.feadTensionerArm.rotation.z = Math.sin(crankAngleRad * 6.0) * 0.025;
    }
    if (this.feadAcTensionerArm) {
      // Secondary 4PK climate tensioner micro-deflection with phase lag from A/C swashplate stroke
      this.feadAcTensionerArm.rotation.z = Math.sin(crankAngleRad * 6.0 + 1.2) * 0.030;
    }

    // 8. Dynamic Thermal FLIR Emission Modulation
    if (this.isThermalMode) {
      const rpmRatio = (engineState.rpm - 600) / 5400; // 0 to 1
      const boostRatio = (engineState.boostBar || 0) / 1.62;
      const thermalStress = Math.min(1.0, Math.max(0.0, rpmRatio * 0.7 + boostRatio * 0.6));

      const glowIntensity = 0.7 + thermalStress * 2.2;
      if (this.materials.exhaustHeader) {
        this.materials.exhaustHeader.emissiveIntensity = glowIntensity;
        if (thermalStress > 0.65) {
          this.materials.exhaustHeader.emissive.setHex(0xffaa22); // Molten incandescent yellow
        } else {
          this.materials.exhaustHeader.emissive.setHex(0xcc1100); // Crimson red
        }
      }
      if (this.materials.turboTurbine) {
        this.materials.turboTurbine.emissiveIntensity = glowIntensity * 1.3;
        if (thermalStress > 0.65) {
          this.materials.turboTurbine.emissive.setHex(0xff8800);
        } else {
          this.materials.turboTurbine.emissive.setHex(0xdd1100);
        }
      }
    }

    // 9. Cinematic Drone Auto-Tour Orbital Camera
    if (this.isAutoTour) {
      this.tourProgress = (this.tourProgress + 0.0016) % 1.0;
      const angle = this.tourProgress * Math.PI * 2;
      const radius = 6.2 + Math.sin(angle * 2) * 1.2;
      const camY = 2.6 + Math.cos(angle * 3) * 1.4;
      this.camera.position.set(
        Math.sin(angle) * radius,
        camY,
        Math.cos(angle) * radius
      );
      this.controls.target.set(0, 0.7 + Math.sin(angle * 2) * 0.4, 0);
    }

    // 10. Update OrbitControls & Render
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  setExplodedFactor(factor) {
    this.explodedFactor = THREE.MathUtils.clamp(factor, 0.0, 1.0);
    const f = this.explodedFactor;

    // 1. Intercoolers: move upward (+Y) and outward (±X)
    if (this.explodedAssemblies.intercoolers) {
      this.explodedAssemblies.intercoolers.forEach(item => {
        item.group.position.set(
          item.basePos.x + item.sign * f * 1.3,
          item.basePos.y + f * 1.6,
          item.basePos.z
        );
      });
    }

    // 2. Valvetrain (Heads, Quad Camshafts, 48 Valves, Helical Springs, Plugs):
    // Displace outward along the 60° bank angle axis: (sin(30°), cos(30°))
    if (this.valvetrainBankR) {
      this.valvetrainBankR.position.set(
        Math.sin(BANK_ANGLE) * f * 1.5,
        Math.cos(BANK_ANGLE) * f * 1.5,
        0
      );
    }
    if (this.valvetrainBankL) {
      this.valvetrainBankL.position.set(
        -Math.sin(BANK_ANGLE) * f * 1.5,
        Math.cos(BANK_ANGLE) * f * 1.5,
        0
      );
    }

    // 3. Twin Turbochargers: move outward along X and slightly down
    if (this.explodedAssemblies.turbos) {
      this.explodedAssemblies.turbos.forEach(item => {
        item.group.position.set(
          item.basePos.x + item.sign * f * 1.8,
          item.basePos.y - f * 0.3,
          item.basePos.z
        );
      });
    }

    // 4. Exhaust Headers: move outward along X
    if (this.explodedAssemblies.exhausts) {
      this.explodedAssemblies.exhausts.forEach(item => {
        item.group.position.set(
          item.basePos.x + item.sign * f * 1.4,
          item.basePos.y - f * 0.15,
          item.basePos.z
        );
      });
    }

    // 5. Monoblock casting outer slabs: separate outward
    if (this.explodedAssemblies.blockSlabs) {
      this.explodedAssemblies.blockSlabs.forEach(item => {
        item.mesh.position.copy(item.basePos).addScaledVector(item.dir, f * 1.2);
      });
    }

    // 6. GDI High-Pressure Fuel System
    if (this.explodedAssemblies.fuelSystem) {
      this.explodedAssemblies.fuelSystem.forEach(item => {
        item.group.position.set(
          item.basePos.x + item.sign * f * 1.1,
          item.basePos.y + f * 1.4,
          item.basePos.z
        );
      });
    }

    // 7. Close-Coupled Catalytic Converters
    if (this.explodedAssemblies.catalytic) {
      this.explodedAssemblies.catalytic.forEach(item => {
        item.group.position.set(
          item.basePos.x + item.sign * f * 1.9,
          item.basePos.y - f * 0.4,
          item.basePos.z
        );
      });
    }

    // 8. Lubrication Pan & Pump System
    if (this.explodedAssemblies.lubrication) {
      this.explodedAssemblies.lubrication.forEach(item => {
        item.group.position.set(
          item.basePos.x,
          item.basePos.y - f * 1.0,
          item.basePos.z
        );
      });
    }

    // 9. Cooled EGR Heat Exchanger & Stepper Valve
    if (this.explodedAssemblies.egr) {
      this.explodedAssemblies.egr.forEach(item => {
        item.group.position.set(
          item.basePos.x,
          item.basePos.y + f * 1.4,
          item.basePos.z - f * 0.5
        );
      });
    }

    // 10. Standing Coin: lifts slightly with the valley
    if (this.coinGroup) {
      this.coinGroup.position.y = f * 1.2;
    }

    // 11. FEAD Accessory Belts & Pulleys: move forward along +Z
    if (this.explodedAssemblies.fead) {
      this.explodedAssemblies.fead.forEach(item => {
        item.group.position.set(
          item.basePos.x,
          item.basePos.y,
          item.basePos.z + f * 1.6
        );
      });
    }
  }

  setThermalMode(enabled) {
    this.isThermalMode = !!enabled;

    if (this.isThermalMode) {
      this.scene.background.setHex(0x06060c);
      this.scene.fog.color.setHex(0x06060c);
      if (this.ambientLight) this.ambientLight.intensity = 0.5;
      if (this.keyLight) this.keyLight.intensity = 0.8;
      if (this.fillLight) this.fillLight.intensity = 0.3;

      // Apply FLIR false-color thermal palette:
      // Cool rotating assembly: Deep Indigo/Cyan
      this.materials.crankshaft.color.setHex(0x1a3a88);
      this.materials.crankshaft.emissive.setHex(0x0a1640);
      this.materials.crankshaft.emissiveIntensity = 0.4;

      this.materials.rod.color.setHex(0x225599);
      this.materials.rod.emissive.setHex(0x0e244d);
      this.materials.rod.emissiveIntensity = 0.35;

      // Pistons & Liners: Warm amber
      this.materials.piston.color.setHex(0xff7700);
      this.materials.piston.emissive.setHex(0x552200);
      this.materials.piston.emissiveIntensity = 0.5;

      this.materials.liner.color.setHex(0xcc6600);
      this.materials.liner.emissive.setHex(0x441800);
      this.materials.liner.emissiveIntensity = 0.4;

      // Exhaust headers: Incandescent orange-red
      this.materials.exhaustHeader.color.setHex(0xff2a00);
      this.materials.exhaustHeader.emissive.setHex(0xcc1100);
      this.materials.exhaustHeader.emissiveIntensity = 1.0;

      // Turbines: High-temp crimson
      this.materials.turboTurbine.color.setHex(0xff1100);
      this.materials.turboTurbine.emissive.setHex(0xdd1100);
      this.materials.turboTurbine.emissiveIntensity = 1.2;

      // Compressors: Cool cyan
      this.materials.turboCompressor.color.setHex(0x0099bb);
      this.materials.turboCompressor.emissive.setHex(0x002233);
      this.materials.turboCompressor.emissiveIntensity = 0.3;

      // Intercoolers: Cryogenic blue
      this.materials.intercooler.color.setHex(0x0066cc);
      this.materials.intercooler.emissive.setHex(0x001a44);
      this.materials.intercooler.emissiveIntensity = 0.4;

      // Exhaust valves: Hot orange
      this.materials.exhaustValve.color.setHex(0xff4400);
      this.materials.exhaustValve.emissive.setHex(0x881100);
      this.materials.exhaustValve.emissiveIntensity = 0.8;
    } else {
      // Restore normal PBR materials and studio lighting
      this._initMaterials();
      this.setTheme(this.currentTheme);
    }
  }

  toggleAutoTour(enabled) {
    this.isAutoTour = enabled !== undefined ? enabled : !this.isAutoTour;
    if (this.isAutoTour) {
      this.tourProgress = 0.0;
    }
    return this.isAutoTour;
  }

  setInspectorEnabled(enabled) {
    this.isInspectorEnabled = !!enabled;
    if (!this.isInspectorEnabled) {
      if (this.hoveredMesh) {
        this._unhighlightPart(this.hoveredMesh);
        this.hoveredMesh = null;
      }
      if (this.onPartHover) {
        this.onPartHover(null);
      }
    }
    return this.isInspectorEnabled;
  }

  clearHighlight() {
    if (this.hoveredMesh) {
      this._unhighlightPart(this.hoveredMesh);
      this.hoveredMesh = null;
    }
  }

  _onPointerMove(e) {
    // If inspector mode is off or user is actively orbiting/dragging, do not perform hover raycasting
    if (!this.isInspectorEnabled || this.isOrbiting) {
      if (this.hoveredMesh) {
        this._unhighlightPart(this.hoveredMesh);
        this.hoveredMesh = null;
      }
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.interactiveMeshes, false);

    if (intersects.length > 0) {
      const hitMesh = intersects[0].object;
      if (this.hoveredMesh !== hitMesh) {
        if (this.hoveredMesh) this._unhighlightPart(this.hoveredMesh);
        this.hoveredMesh = hitMesh;
        this._highlightPart(hitMesh);
      }
      if (this.onPartHover && hitMesh.userData && hitMesh.userData.partInfo) {
        this.onPartHover(hitMesh.userData.partInfo);
      }
    } else {
      if (this.hoveredMesh) {
        this._unhighlightPart(this.hoveredMesh);
        this.hoveredMesh = null;
      }
      if (this.onPartHover) {
        this.onPartHover(null);
      }
    }
  }

  _onPointerClick(e) {
    if (this.isOrbiting) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.interactiveMeshes, false);

    if (intersects.length > 0) {
      const hitMesh = intersects[0].object;
      if (this.hoveredMesh !== hitMesh) {
        if (this.hoveredMesh) this._unhighlightPart(this.hoveredMesh);
        this.hoveredMesh = hitMesh;
        this._highlightPart(hitMesh);
      }
      if (hitMesh.userData && hitMesh.userData.partInfo) {
        const worldPos = new THREE.Vector3();
        hitMesh.getWorldPosition(worldPos);
        this.controls.target.lerp(worldPos, 0.75);
        if (this.onPartClick) {
          this.onPartClick(hitMesh.userData.partInfo, hitMesh);
        }
        if (this.onPartHover) {
          this.onPartHover(hitMesh.userData.partInfo);
        }
      }
    } else {
      // Clicked on empty space: unhighlight and dismiss
      if (this.hoveredMesh) {
        this._unhighlightPart(this.hoveredMesh);
        this.hoveredMesh = null;
      }
      if (this.onPartHover) {
        this.onPartHover(null);
      }
    }
  }

  _highlightPart(mesh) {
    if (!mesh || !mesh.material) return;
    if (!mesh.userData._origMaterial) {
      mesh.userData._origMaterial = mesh.material;
    }
    mesh.material = mesh.userData._origMaterial.clone();
    if (mesh.material.emissive) {
      mesh.material.emissive.setHex(0x0071e3); // Rolls-Royce / Apple Pro Electric Cyan
      mesh.material.emissiveIntensity = 0.9;
    }
  }

  _unhighlightPart(mesh) {
    if (!mesh || !mesh.userData || !mesh.userData._origMaterial) return;
    mesh.material.dispose();
    mesh.material = mesh.userData._origMaterial;
    mesh.userData._origMaterial = null;
  }

  onWindowResize() {
    this.width = this.container.clientWidth;
    this.height = this.container.clientHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }
}
