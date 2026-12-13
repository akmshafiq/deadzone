import * as THREE from 'three';
import { createProceduralTextures, ProceduralTextureSet } from './Textures';
import { AABBCollider, GraphicsQuality, SpawnPoint } from './types';

export interface FacilityEnvironment {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  colliders: AABBCollider[];
  spawnPoints: SpawnPoint[];
  reactorCoreMesh: THREE.Mesh;
  beaconMeshes: THREE.Mesh[];
  keyLight: THREE.DirectionalLight;
  update: (elapsedTime: number) => void;
  setQuality: (quality: GraphicsQuality, isSoftwareGl: boolean) => void;
  dispose: () => void;
}

const ARENA_HALF_SIZE = 28; // 56m x 56m research hangar
const WALL_HEIGHT = 8.5;

export function buildFacilityEnvironment(
  scene: THREE.Scene,
  maxAnisotropy: number,
  quality: GraphicsQuality,
  isSoftwareGl: boolean
): FacilityEnvironment {
  const textures: ProceduralTextureSet = createProceduralTextures(maxAnisotropy);
  const group = new THREE.Group();
  const raycastTargets: THREE.Object3D[] = [];
  const colliders: AABBCollider[] = [];
  const beaconMeshes: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const normalMappedMaterials: Array<{
    material: THREE.MeshStandardMaterial;
    normalMap: THREE.Texture;
    roughnessMap: THREE.Texture;
  }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Atmospheric dark military facility sky & fog
  scene.background = new THREE.Color(0x0b0f14);
  scene.fog = new THREE.FogExp2(0x0b0f14, 0.021);

  // Lighting rig: Cool hemisphere + warm/neutral key light + subtle reactor & beacon accents
  const hemiLight = new THREE.HemisphereLight(0x7c93ad, 0x1b1e23, 0.85);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xdbeafe, 1.45);
  keyLight.position.set(16, 28, 14);
  keyLight.castShadow = !isSoftwareGl && quality !== 'low';
  keyLight.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 75;
  const d = 32;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xf59e0b, 0.35);
  rimLight.position.set(-20, 12, -22);
  group.add(rimLight);

  // Materials
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.floor,
      normalMap: textures.floorNormal,
      roughnessMap: textures.floorRoughness,
      roughness: 0.85,
      metalness: 0.12,
    })
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.wall,
      normalMap: textures.wallNormal,
      roughnessMap: textures.wallRoughness,
      roughness: 0.82,
      metalness: 0.18,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a3038,
      roughness: 0.42,
      metalness: 0.78,
    })
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1d22,
      roughness: 0.55,
      metalness: 0.65,
    })
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4046,
      roughness: 0.92,
      metalness: 0.05,
    })
  );
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.hazard,
      roughness: 0.65,
      metalness: 0.2,
    })
  );
  const containerRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.containerRed,
      normalMap: textures.containerRedNormal,
      roughnessMap: textures.containerRedRoughness,
      roughness: 0.68,
      metalness: 0.35,
    })
  );
  const containerOliveMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.containerOlive,
      normalMap: textures.containerOliveNormal,
      roughnessMap: textures.containerOliveRoughness,
      roughness: 0.72,
      metalness: 0.3,
    })
  );
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.crate,
      roughness: 0.78,
      metalness: 0.15,
    })
  );
  const reactorGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.0,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 2.2,
      roughness: 0.25,
      metalness: 0.1,
    })
  );
  const emergencyStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xef4444,
      emissiveIntensity: 1.8,
      roughness: 0.35,
      metalness: 0.15,
    })
  );
  const overheadStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x94a3b8,
      emissiveIntensity: 1.4,
      roughness: 0.3,
      metalness: 0.1,
    })
  );
  normalMappedMaterials.push(
    { material: floorMat, normalMap: textures.floorNormal, roughnessMap: textures.floorRoughness },
    { material: wallMat, normalMap: textures.wallNormal, roughnessMap: textures.wallRoughness },
    {
      material: containerRedMat,
      normalMap: textures.containerRedNormal,
      roughnessMap: textures.containerRedRoughness,
    },
    {
      material: containerOliveMat,
      normalMap: textures.containerOliveNormal,
      roughnessMap: textures.containerOliveRoughness,
    }
  );

  // Floor
  const floorGeo = trackGeo(new THREE.PlaneGeometry(ARENA_HALF_SIZE * 2, ARENA_HALF_SIZE * 2));
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.userData.surfaceType = 'concrete';
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  raycastTargets.push(floor);

  // Perimeter Facility Walls + Colliders
  const wallThick = 1.6;
  const wallLength = ARENA_HALF_SIZE * 2 + wallThick * 2;
  const addWall = (x: number, z: number, w: number, dLen: number) => {
    const geo = trackGeo(new THREE.BoxGeometry(w, WALL_HEIGHT, dLen));
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.userData.surfaceType = 'concrete';
    mesh.position.set(x, WALL_HEIGHT / 2, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
    raycastTargets.push(mesh);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: 0,
      maxY: WALL_HEIGHT,
      minZ: z - dLen / 2,
      maxZ: z + dLen / 2,
    });
  };

  addWall(0, -ARENA_HALF_SIZE - wallThick / 2, wallLength, wallThick); // North
  addWall(0, ARENA_HALF_SIZE + wallThick / 2, wallLength, wallThick); // South
  addWall(-ARENA_HALF_SIZE - wallThick / 2, 0, wallThick, ARENA_HALF_SIZE * 2); // West
  addWall(ARENA_HALF_SIZE + wallThick / 2, 0, wallThick, ARENA_HALF_SIZE * 2); // East

  // Ceiling structural trusses & glowing light bays
  const beamGeo = trackGeo(new THREE.BoxGeometry(ARENA_HALF_SIZE * 2, 0.55, 0.7));
  const lightBarGeo = trackGeo(new THREE.BoxGeometry(6, 0.14, 0.35));
  const instanceTransform = new THREE.Object3D();
  const beamInstances = new THREE.InstancedMesh(beamGeo, darkMetalMat, 5);
  const stripInstances = new THREE.InstancedMesh(lightBarGeo, overheadStripMat, 15);
  let beamIndex = 0;
  let stripIndex = 0;
  for (let z = -20; z <= 20; z += 10) {
    instanceTransform.position.set(0, WALL_HEIGHT - 0.3, z);
    instanceTransform.rotation.set(0, 0, 0);
    instanceTransform.scale.set(1, 1, 1);
    instanceTransform.updateMatrix();
    beamInstances.setMatrixAt(beamIndex++, instanceTransform.matrix);

    for (let x = -14; x <= 14; x += 14) {
      instanceTransform.position.set(x, WALL_HEIGHT - 0.62, z);
      instanceTransform.updateMatrix();
      stripInstances.setMatrixAt(stripIndex++, instanceTransform.matrix);
    }
  }
  beamInstances.castShadow = true;
  beamInstances.receiveShadow = true;
  beamInstances.instanceMatrix.needsUpdate = true;
  stripInstances.instanceMatrix.needsUpdate = true;
  group.add(beamInstances, stripInstances);

  const ductGeo = trackGeo(new THREE.BoxGeometry(1, 0.62, 0.82));
  const ductInstances = new THREE.InstancedMesh(ductGeo, steelMat, 3);
  for (let i = 0; i < 3; i++) {
    instanceTransform.position.set(0, WALL_HEIGHT - 1.15, -13 + i * 13);
    instanceTransform.rotation.set(0, 0, 0);
    instanceTransform.scale.set(50, 1, 1);
    instanceTransform.updateMatrix();
    ductInstances.setMatrixAt(i, instanceTransform.matrix);
  }
  ductInstances.castShadow = true;
  ductInstances.instanceMatrix.needsUpdate = true;
  group.add(ductInstances);

  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 1, 6, 1));
  const pipeInstances = new THREE.InstancedMesh(pipeGeo, steelMat, 6);
  const pipeRuns = [
    { x: 0, z: -6, alongX: true },
    { x: 0, z: -2, alongX: true },
    { x: 0, z: 2, alongX: true },
    { x: 0, z: 6, alongX: true },
    { x: -26, z: 0, alongX: false },
    { x: 26, z: 0, alongX: false },
  ];
  pipeRuns.forEach((pipe, index) => {
    instanceTransform.position.set(pipe.x, WALL_HEIGHT - 0.65, pipe.z);
    instanceTransform.rotation.set(pipe.alongX ? 0 : Math.PI / 2, 0, pipe.alongX ? Math.PI / 2 : 0);
    instanceTransform.scale.set(1, 55, 1);
    instanceTransform.updateMatrix();
    pipeInstances.setMatrixAt(index, instanceTransform.matrix);
  });
  pipeInstances.castShadow = true;
  pipeInstances.instanceMatrix.needsUpdate = true;
  group.add(pipeInstances);

  const bracketGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.34, 0.2));
  const bracketInstances = new THREE.InstancedMesh(bracketGeo, darkMetalMat, 16);
  for (let i = 0; i < 16; i++) {
    instanceTransform.position.set(-24 + i * 3.2, WALL_HEIGHT - 1.52, i % 2 === 0 ? -13 : 13);
    instanceTransform.rotation.set(0, 0, 0);
    instanceTransform.scale.set(1, 1, 1);
    instanceTransform.updateMatrix();
    bracketInstances.setMatrixAt(i, instanceTransform.matrix);
  }
  bracketInstances.instanceMatrix.needsUpdate = true;
  group.add(bracketInstances);

  const coneGeo = trackGeo(new THREE.CylinderGeometry(0.12, 1.85, 7, 8, 1, true));
  const coneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x9bb7d1,
      transparent: true,
      opacity: 0.035,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  const coneInstances = new THREE.InstancedMesh(coneGeo, coneMat, 6);
  const conePositions = [
    [-14, -15], [0, -15], [14, -15],
    [-14, 15], [0, 15], [14, 15],
  ];
  conePositions.forEach(([x, z], index) => {
    instanceTransform.position.set(x, 4.65, z);
    instanceTransform.rotation.set(0, 0, 0);
    instanceTransform.scale.set(1, 1, 1);
    instanceTransform.updateMatrix();
    coneInstances.setMatrixAt(index, instanceTransform.matrix);
  });
  coneInstances.instanceMatrix.needsUpdate = true;
  group.add(coneInstances);

  const dustCount = 48;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 46;
    dustPositions[i * 3 + 1] = Math.random() * 7.4;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 46;
  }
  const dustBasePositions = dustPositions.slice();
  const dustGeometry = trackGeo(new THREE.BufferGeometry());
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xc5d4de,
      size: 0.045,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  const dust = new THREE.Points(dustGeometry, dustMat);
  dust.frustumCulled = false;
  group.add(dust);

  // Structural wall pilasters (instanced-like or grouped columns along walls)
  const pilasterGeo = trackGeo(new THREE.BoxGeometry(1.1, WALL_HEIGHT, 1.1));
  for (let p = -21; p <= 21; p += 14) {
    const northP = new THREE.Mesh(pilasterGeo, steelMat);
    northP.position.set(p, WALL_HEIGHT / 2, -ARENA_HALF_SIZE + 0.35);
    group.add(northP);

    const southP = new THREE.Mesh(pilasterGeo, steelMat);
    southP.position.set(p, WALL_HEIGHT / 2, ARENA_HALF_SIZE - 0.35);
    group.add(southP);

    const westP = new THREE.Mesh(pilasterGeo, steelMat);
    westP.position.set(-ARENA_HALF_SIZE + 0.35, WALL_HEIGHT / 2, p);
    group.add(westP);

    const eastP = new THREE.Mesh(pilasterGeo, steelMat);
    eastP.position.set(ARENA_HALF_SIZE - 0.35, WALL_HEIGHT / 2, p);
    group.add(eastP);
  }

  const panelGeo = trackGeo(new THREE.BoxGeometry(1.25, 1.5, 0.16));
  const panelInstances = new THREE.InstancedMesh(panelGeo, darkMetalMat, 8);
  const grilleGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const grilleInstances = new THREE.InstancedMesh(grilleGeo, steelMat, 24);
  const panelSpots = [
    { x: -14, z: -27.9, ry: 0 }, { x: 14, z: -27.9, ry: 0 },
    { x: -14, z: 27.9, ry: Math.PI }, { x: 14, z: 27.9, ry: Math.PI },
    { x: -27.9, z: -14, ry: Math.PI / 2 }, { x: -27.9, z: 14, ry: Math.PI / 2 },
    { x: 27.9, z: -14, ry: -Math.PI / 2 }, { x: 27.9, z: 14, ry: -Math.PI / 2 },
  ];
  const panelPosition = new THREE.Vector3();
  const panelQuaternion = new THREE.Quaternion();
  const panelScale = new THREE.Vector3(1, 1, 1);
  const panelWorldMatrix = new THREE.Matrix4();
  let grilleIndex = 0;
  panelSpots.forEach((panel, index) => {
    panelPosition.set(panel.x, 2.45, panel.z);
    panelQuaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), panel.ry);
    panelWorldMatrix.compose(panelPosition, panelQuaternion, panelScale);
    panelInstances.setMatrixAt(index, panelWorldMatrix);
    for (let slat = 0; slat < 3; slat++) {
      instanceTransform.position.set(0, 0.35 - slat * 0.32, 0.095);
      instanceTransform.rotation.set(0, 0, 0);
      instanceTransform.scale.set(0.82, 0.035, 0.025);
      instanceTransform.updateMatrix();
      grilleInstances.setMatrixAt(grilleIndex++, panelWorldMatrix.clone().multiply(instanceTransform.matrix));
    }
  });
  panelInstances.instanceMatrix.needsUpdate = true;
  grilleInstances.instanceMatrix.needsUpdate = true;
  group.add(panelInstances, grilleInstances);

  // Central Containment Reactor (Multi-part hero centerpiece at 0,0,0)
  const reactorGroup = new THREE.Group();
  const plinthGeo = trackGeo(new THREE.CylinderGeometry(3.4, 3.8, 0.7, 8));
  const plinth = new THREE.Mesh(plinthGeo, concreteMat);
  plinth.position.y = 0.35;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  reactorGroup.add(plinth);
  raycastTargets.push(plinth);

  const hazardRingGeo = trackGeo(new THREE.CylinderGeometry(3.45, 3.45, 0.22, 8));
  const hazardRing = new THREE.Mesh(hazardRingGeo, hazardMat);
  hazardRing.position.y = 0.62;
  reactorGroup.add(hazardRing);

  const reactorMarkGeo = trackGeo(new THREE.BoxGeometry(8.7, 0.025, 0.28));
  const reactorMarks = new THREE.InstancedMesh(reactorMarkGeo, hazardMat, 4);
  for (let i = 0; i < 4; i++) {
    const horizontal = i < 2;
    instanceTransform.position.set(
      horizontal ? 0 : (i === 2 ? -4.35 : 4.35),
      0.025,
      horizontal ? (i === 0 ? -4.35 : 4.35) : 0
    );
    instanceTransform.rotation.set(0, horizontal ? 0 : Math.PI / 2, 0);
    instanceTransform.scale.set(1, 1, 1);
    instanceTransform.updateMatrix();
    reactorMarks.setMatrixAt(i, instanceTransform.matrix);
  }
  reactorMarks.instanceMatrix.needsUpdate = true;
  reactorGroup.add(reactorMarks);

  const coreGeo = trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 5.2, 16));
  const reactorCoreMesh = new THREE.Mesh(coreGeo, reactorGlowMat);
  reactorCoreMesh.position.y = 3.2;
  reactorGroup.add(reactorCoreMesh);
  raycastTargets.push(reactorCoreMesh);

  const capGeo = trackGeo(new THREE.CylinderGeometry(2.4, 1.8, 1.1, 8));
  const topCap = new THREE.Mesh(capGeo, steelMat);
  topCap.position.y = 6.2;
  topCap.castShadow = true;
  reactorGroup.add(topCap);

  // 4 Armored Reactor Struts
  const strutGeo = trackGeo(new THREE.BoxGeometry(0.45, 5.5, 0.65));
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const strut = new THREE.Mesh(strutGeo, darkMetalMat);
    strut.userData.surfaceType = 'metal';
    strut.position.set(Math.cos(angle) * 2.0, 3.3, Math.sin(angle) * 2.0);
    strut.rotation.y = -angle;
    strut.castShadow = true;
    strut.receiveShadow = true;
    reactorGroup.add(strut);
    raycastTargets.push(strut);
  }

  // Reactor center point light (1 of 2 dynamic point lights for performance)
  const reactorLight = new THREE.PointLight(0x06b6d4, 6.5, 20, 1.6);
  reactorLight.position.set(0, 3.6, 0);
  reactorGroup.add(reactorLight);

  group.add(reactorGroup);
  colliders.push({
    minX: -3.2,
    maxX: 3.2,
    minY: 0,
    maxY: 7,
    minZ: -3.2,
    maxZ: 3.2,
  });

  // Multi-part Shipping Containers (tactical cover)
  const addContainer = (
    x: number,
    z: number,
    rotated90: boolean,
    mat: THREE.Material
  ) => {
    const cGroup = new THREE.Group();
    const len = 6.4;
    const width = 2.6;
    const height = 2.85;

    const bodyGeo = trackGeo(new THREE.BoxGeometry(len, height, width));
    const body = new THREE.Mesh(bodyGeo, mat);
    body.userData.surfaceType = 'metal';
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    cGroup.add(body);
    raycastTargets.push(body);

    // Steel corner frame ribs
    const frameGeo = trackGeo(new THREE.BoxGeometry(0.22, height + 0.08, width + 0.08));
    for (const sx of [-len / 2 + 0.1, 0, len / 2 - 0.1]) {
      const rib = new THREE.Mesh(frameGeo, darkMetalMat);
      rib.position.set(sx, height / 2, 0);
      cGroup.add(rib);
    }

    // Roof cap plate
    const roofGeo = trackGeo(new THREE.BoxGeometry(len + 0.1, 0.12, width + 0.1));
    const roof = new THREE.Mesh(roofGeo, steelMat);
    roof.position.y = height + 0.04;
    cGroup.add(roof);

    cGroup.position.set(x, 0, z);
    if (rotated90) {
      cGroup.rotation.y = Math.PI / 2;
    }
    group.add(cGroup);

    const halfX = rotated90 ? width / 2 : len / 2;
    const halfZ = rotated90 ? len / 2 : width / 2;
    colliders.push({
      minX: x - halfX,
      maxX: x + halfX,
      minY: 0,
      maxY: height,
      minZ: z - halfZ,
      maxZ: z + halfZ,
    });
  };

  addContainer(-12, -10, false, containerRedMat);
  addContainer(12, 10, false, containerOliveMat);
  addContainer(-13, 11, true, containerOliveMat);
  addContainer(13, -11, true, containerRedMat);

  // Concrete Blast Barriers & Military Supply Crates
  const addBarrier = (x: number, z: number, rotated90: boolean) => {
    const bGroup = new THREE.Group();
    const len = 3.8;
    const w = 0.85;
    const h = 1.25;

    const baseGeo = trackGeo(new THREE.BoxGeometry(len, 0.45, w));
    const base = new THREE.Mesh(baseGeo, concreteMat);
    base.userData.surfaceType = 'concrete';
    base.position.y = 0.225;
    base.castShadow = true;
    base.receiveShadow = true;
    bGroup.add(base);
    raycastTargets.push(base);

    const topGeo = trackGeo(new THREE.BoxGeometry(len - 0.1, h - 0.45, w * 0.62));
    const top = new THREE.Mesh(topGeo, concreteMat);
    top.userData.surfaceType = 'concrete';
    top.position.y = 0.45 + (h - 0.45) / 2;
    top.castShadow = true;
    top.receiveShadow = true;
    bGroup.add(top);
    raycastTargets.push(top);

    const stripeGeo = trackGeo(new THREE.BoxGeometry(len - 0.08, 0.14, w * 0.64));
    const stripe = new THREE.Mesh(stripeGeo, hazardMat);
    stripe.position.y = h - 0.14;
    bGroup.add(stripe);

    bGroup.position.set(x, 0, z);
    if (rotated90) bGroup.rotation.y = Math.PI / 2;
    group.add(bGroup);

    const halfX = rotated90 ? w / 2 : len / 2;
    const halfZ = rotated90 ? len / 2 : w / 2;
    colliders.push({
      minX: x - halfX,
      maxX: x + halfX,
      minY: 0,
      maxY: h,
      minZ: z - halfZ,
      maxZ: z + halfZ,
    });
  };

  addBarrier(0, 8.5, false);
  addBarrier(0, -8.5, false);
  addBarrier(-8.5, 0, true);
  addBarrier(8.5, 0, true);

  const addCrateStack = (x: number, z: number) => {
    const sGroup = new THREE.Group();
    const bigGeo = trackGeo(new THREE.BoxGeometry(1.5, 1.5, 1.5));
    const big = new THREE.Mesh(bigGeo, crateMat);
    big.userData.surfaceType = 'wood';
    big.position.set(0, 0.75, 0);
    big.castShadow = true;
    big.receiveShadow = true;
    sGroup.add(big);
    raycastTargets.push(big);

    const smallGeo = trackGeo(new THREE.BoxGeometry(1.0, 1.0, 1.0));
    const small = new THREE.Mesh(smallGeo, crateMat);
    small.userData.surfaceType = 'wood';
    small.position.set(0.15, 2.0, -0.1);
    small.rotation.y = 0.3;
    small.castShadow = true;
    sGroup.add(small);
    raycastTargets.push(small);

    const side = new THREE.Mesh(smallGeo, crateMat);
    side.userData.surfaceType = 'wood';
    side.position.set(1.3, 0.5, 0.25);
    side.rotation.y = -0.2;
    side.castShadow = true;
    side.receiveShadow = true;
    sGroup.add(side);
    raycastTargets.push(side);

    sGroup.position.set(x, 0, z);
    group.add(sGroup);

    colliders.push({
      minX: x - 0.85,
      maxX: x + 1.85,
      minY: 0,
      maxY: 2.5,
      minZ: z - 0.85,
      maxZ: z + 0.85,
    });
  };

  addCrateStack(-6.5, 15.5);
  addCrateStack(6.5, -15.5);
  addCrateStack(-19.5, -2.0);
  addCrateStack(19.0, 2.5);

  // 4 Perimeter Breach Airlocks + Emergency Beacons (Enemy Spawn Locations)
  const spawnPoints: SpawnPoint[] = [
    { position: new THREE.Vector3(-22, 0, -22), direction: new THREE.Vector3(1, 0, 1).normalize() },
    { position: new THREE.Vector3(22, 0, -22), direction: new THREE.Vector3(-1, 0, 1).normalize() },
    { position: new THREE.Vector3(-22, 0, 22), direction: new THREE.Vector3(1, 0, -1).normalize() },
    { position: new THREE.Vector3(22, 0, 22), direction: new THREE.Vector3(-1, 0, -1).normalize() },
    { position: new THREE.Vector3(0, 0, -24), direction: new THREE.Vector3(0, 0, 1) },
    { position: new THREE.Vector3(-24, 0, 0), direction: new THREE.Vector3(1, 0, 0) },
    { position: new THREE.Vector3(24, 0, 0), direction: new THREE.Vector3(-1, 0, 0) },
  ];

  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.24, 10, 10));
  const frameBoxGeo = trackGeo(new THREE.BoxGeometry(4.2, 3.6, 0.45));
  const breachDoors = [
    { x: 0, z: -ARENA_HALF_SIZE + 0.25, ry: 0 },
    { x: 0, z: ARENA_HALF_SIZE - 0.25, ry: 0 },
    { x: -ARENA_HALF_SIZE + 0.25, z: 0, ry: Math.PI / 2 },
    { x: ARENA_HALF_SIZE - 0.25, z: 0, ry: Math.PI / 2 },
  ];

  const breachStripGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const breachStrips = new THREE.InstancedMesh(breachStripGeo, emergencyStripMat, 12);
  const breachWorldMatrix = new THREE.Matrix4();
  const breachPosition = new THREE.Vector3();
  const breachQuaternion = new THREE.Quaternion();
  const breachScale = new THREE.Vector3(1, 1, 1);
  let breachStripIndex = 0;
  for (const door of breachDoors) {
    const doorGroup = new THREE.Group();
    const frame = new THREE.Mesh(frameBoxGeo, darkMetalMat);
    frame.position.y = 1.8;
    doorGroup.add(frame);

    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, 3.85, 0);
    doorGroup.add(beacon);
    beaconMeshes.push(beacon);

    doorGroup.position.set(door.x, 0, door.z);
    doorGroup.rotation.y = door.ry;
    group.add(doorGroup);

    const facing = door.x < 0 || door.z < 0 ? 1 : -1;
    breachPosition.set(door.x, 0, door.z);
    breachQuaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), door.ry);
    breachWorldMatrix.compose(breachPosition, breachQuaternion, breachScale);
    for (const localX of [-2.04, 2.04]) {
      instanceTransform.position.set(localX, 1.8, facing * 0.27);
      instanceTransform.rotation.set(0, 0, 0);
      instanceTransform.scale.set(0.09, 3.0, 0.12);
      instanceTransform.updateMatrix();
      breachStrips.setMatrixAt(breachStripIndex++, breachWorldMatrix.clone().multiply(instanceTransform.matrix));
    }
    instanceTransform.position.set(0, 3.32, facing * 0.27);
    instanceTransform.rotation.set(0, 0, 0);
    instanceTransform.scale.set(4.2, 0.12, 0.12);
    instanceTransform.updateMatrix();
    breachStrips.setMatrixAt(breachStripIndex++, breachWorldMatrix.clone().multiply(instanceTransform.matrix));
  }
  breachStrips.instanceMatrix.needsUpdate = true;
  group.add(breachStrips);

  // One emergency amber point light in north-west breach corridor (total 2 point lights for high FPS)
  const hazardPointLight = new THREE.PointLight(0xef4444, 4.5, 24, 1.7);
  hazardPointLight.position.set(0, 4.2, -24);
  group.add(hazardPointLight);

  scene.add(group);

  let currentQuality = quality;
  const setQuality = (nextQuality: GraphicsQuality, swGl: boolean) => {
    currentQuality = nextQuality;
    keyLight.castShadow = !swGl && nextQuality !== 'low';
    const res = nextQuality === 'high' ? 1536 : nextQuality === 'medium' ? 1024 : 512;
    if (keyLight.shadow.mapSize.width !== res) {
      keyLight.shadow.mapSize.set(res, res);
      if (keyLight.shadow.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
    }
    for (const entry of normalMappedMaterials) {
      entry.material.normalMap = nextQuality === 'low' ? null : entry.normalMap;
      entry.material.roughnessMap = nextQuality === 'high' ? entry.roughnessMap : null;
      entry.material.normalScale.set(nextQuality === 'high' ? 0.75 : 0.45, nextQuality === 'high' ? 0.75 : 0.45);
      entry.material.needsUpdate = true;
    }
    coneInstances.visible = nextQuality !== 'low' && !swGl;
    coneMat.opacity = nextQuality === 'high' ? 0.045 : 0.025;
    dust.visible = nextQuality !== 'low' && !swGl;
    dustGeometry.setDrawRange(0, nextQuality === 'high' ? dustCount : nextQuality === 'medium' ? 24 : 0);
    beamInstances.castShadow = !swGl && nextQuality === 'high';
  };

  const update = (elapsedTime: number) => {
    // Subtle reactor hum & beacon pulse
    const highQuality = currentQuality === 'high';
    const pulse = 1.35 + Math.sin(elapsedTime * 3.2) * 0.45;
    reactorGlowMat.emissiveIntensity = pulse;
    reactorLight.intensity = (highQuality ? 5.8 : 4.6) + Math.sin(elapsedTime * 3.2) * 1.1;

    const alarmWave = Math.sin(elapsedTime * 6.4 + Math.sin(elapsedTime * 2.1) * 1.7);
    const alarm = 0.28 + Math.max(0, alarmWave) * 1.85;
    beaconMat.emissiveIntensity = alarm;
    emergencyStripMat.emissiveIntensity = alarm * 0.85;
    hazardPointLight.intensity = 1.8 + alarm * 1.2;
    overheadStripMat.emissiveIntensity = 1.25 + Math.sin(elapsedTime * 2.8) * 0.12;

    if (dust.visible) {
      const positions = dustGeometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const x = dustBasePositions[i * 3];
        const baseY = dustBasePositions[i * 3 + 1];
        const z = dustBasePositions[i * 3 + 2];
        positions.setXYZ(
          i,
          x + Math.sin(elapsedTime * 0.45 + z) * 0.12,
          0.6 + ((baseY + elapsedTime * 0.12) % 7.2),
          z + Math.cos(elapsedTime * 0.35 + x) * 0.12
        );
      }
      positions.needsUpdate = true;
    }
  };

  const dispose = () => {
    scene.remove(group);
    textures.dispose();
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  setQuality(quality, isSoftwareGl);

  return {
    group,
    raycastTargets,
    colliders,
    spawnPoints,
    reactorCoreMesh,
    beaconMeshes,
    keyLight,
    update,
    setQuality,
    dispose,
  };
}
