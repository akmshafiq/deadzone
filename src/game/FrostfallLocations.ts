import * as THREE from 'three';
import { createProceduralTextures, ProceduralTextureSet, SurfaceTextureSet } from './Textures';
import { AABBCollider, GraphicsQuality } from './types';

type GroundHeight = (x: number, z: number) => number;

interface BuildingSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotation: number;
  wallColor: number;
  roofColor: number;
}

export interface FrostfallLocations {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  colliders: AABBCollider[];
  setQuality: (quality: GraphicsQuality, isSoftwareGl: boolean) => void;
  dispose: () => void;
}

const BUILDINGS: BuildingSpec[] = [
  // Frost Village
  { x: -77, z: 46, width: 5.2, depth: 5.2, height: 4.2, rotation: 0.12, wallColor: 0x75624f, roofColor: 0xd8e2e4 },
  { x: -70, z: 46, width: 5.2, depth: 5.2, height: 4.2, rotation: -0.18, wallColor: 0x80715d, roofColor: 0xe2e9e9 },
  { x: -63, z: 46, width: 5.2, depth: 5.2, height: 4.2, rotation: 0.08, wallColor: 0x665848, roofColor: 0xcbd8dc },
  { x: -77, z: 34, width: 5.2, depth: 5.2, height: 4.2, rotation: -0.1, wallColor: 0x83745e, roofColor: 0xd8e2e4 },
  { x: -70, z: 34, width: 5.2, depth: 5.2, height: 4.2, rotation: 0.2, wallColor: 0x705d4c, roofColor: 0xe2e9e9 },
  { x: -63, z: 34, width: 5.2, depth: 5.2, height: 4.2, rotation: -0.08, wallColor: 0x776451, roofColor: 0xcbd8dc },
  { x: -77, z: 22, width: 5.2, depth: 5.2, height: 4.2, rotation: -0.14, wallColor: 0x75624f, roofColor: 0xd8e2e4 },
  { x: -70, z: 22, width: 5.2, depth: 5.2, height: 4.2, rotation: 0.11, wallColor: 0x80715d, roofColor: 0xe2e9e9 },
  { x: -63, z: 22, width: 5.2, depth: 5.2, height: 4.2, rotation: -0.06, wallColor: 0x665848, roofColor: 0xcbd8dc },

  // Old Sawmill
  { x: 82, z: 40, width: 11, depth: 8, height: 5.2, rotation: 0.06, wallColor: 0x594a3b, roofColor: 0x4d5659 },
  { x: 73, z: 44, width: 6, depth: 6, height: 3.8, rotation: -0.18, wallColor: 0x6a5742, roofColor: 0x535e62 },
  { x: 92, z: 40, width: 6, depth: 7, height: 3.5, rotation: 0.14, wallColor: 0x65523e, roofColor: 0x626d70 },

  // Cabin Ridge
  { x: -76, z: -67, width: 6.2, depth: 6.2, height: 4.1, rotation: -0.12, wallColor: 0x59463a, roofColor: 0xd8e2e4 },
  { x: -64, z: -67, width: 6.2, depth: 6.2, height: 4.1, rotation: 0.14, wallColor: 0x6a5140, roofColor: 0xcbd8dc },
  { x: -70, z: -55, width: 6.2, depth: 6.2, height: 4.1, rotation: 0.08, wallColor: 0x5c493b, roofColor: 0xe2e9e9 },
  { x: -86, z: -67, width: 6.2, depth: 6.2, height: 4.1, rotation: 0.16, wallColor: 0x665043, roofColor: 0xd8e2e4 },
  { x: -54, z: -67, width: 6.2, depth: 6.2, height: 4.1, rotation: -0.1, wallColor: 0x705543, roofColor: 0xcbd8dc },

  // Arctic Research Base
  { x: 64, z: -70, width: 9, depth: 7, height: 5.4, rotation: 0.08, wallColor: 0x60696d, roofColor: 0x4a555b },
  { x: 76, z: -70, width: 7, depth: 6, height: 4.6, rotation: -0.08, wallColor: 0x70797c, roofColor: 0x58646a },
  { x: 64, z: -59, width: 6, depth: 6, height: 4.2, rotation: 0.16, wallColor: 0x545e62, roofColor: 0x465257 },
  { x: 76, z: -59, width: 6, depth: 6, height: 4.2, rotation: -0.14, wallColor: 0x657074, roofColor: 0x505c61 },

  // South Gate guard posts
  { x: -9, z: -128, width: 6, depth: 6, height: 3.8, rotation: 0, wallColor: 0x59636a, roofColor: 0x48535a },
  { x: 9, z: -128, width: 6, depth: 6, height: 3.8, rotation: 0, wallColor: 0x59636a, roofColor: 0x48535a },

  // North Watchtower station
  { x: 110, z: 110, width: 5.5, depth: 5.5, height: 6.5, rotation: 0.2, wallColor: 0x525d61, roofColor: 0x465157 },
];

export function buildFrostfallLocations(
  parent: THREE.Group,
  getGroundHeight: GroundHeight,
  snowTextures: SurfaceTextureSet,
  quality: GraphicsQuality,
  isSoftwareGl: boolean,
  maxAnisotropy: number
): FrostfallLocations {
  const group = new THREE.Group();
  group.name = 'Frostfall settlements and structures';
  parent.add(group);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const raycastTargets: THREE.Object3D[] = [];
  const colliders: AABBCollider[] = [];
  const textures: ProceduralTextureSet = createProceduralTextures(maxAnisotropy);
  const normalMappedMaterials: Array<{
    material: THREE.MeshStandardMaterial;
    normalMap: THREE.Texture;
    roughnessMap: THREE.Texture;
  }> = [];
  const trackGeometry = <T extends THREE.BufferGeometry>(geometry: T): T => {
    geometries.push(geometry);
    return geometry;
  };
  const trackMaterial = <T extends THREE.Material>(material: T): T => {
    materials.push(material);
    return material;
  };

  const wallMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.wall,
      normalMap: textures.wallNormal,
      roughnessMap: textures.wallRoughness,
      roughness: 0.88,
      metalness: 0.12,
    })
  );
  const roofMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: snowTextures.color,
      normalMap: snowTextures.normal,
      roughnessMap: snowTextures.roughness,
      roughness: 0.92,
    })
  );
  const walls = new THREE.InstancedMesh(
    trackGeometry(new THREE.BoxGeometry(1, 1, 1)),
    wallMaterial,
    BUILDINGS.length
  );
  const roofs = new THREE.InstancedMesh(
    trackGeometry(new THREE.ConeGeometry(0.75, 0.9, 4)),
    roofMaterial,
    BUILDINGS.length
  );
  const doors = new THREE.InstancedMesh(
    trackGeometry(new THREE.BoxGeometry(1, 1, 1)),
    trackMaterial(new THREE.MeshStandardMaterial({ color: 0x302a25, roughness: 0.9 })),
    BUILDINGS.length
  );
  const windows = new THREE.InstancedMesh(
    trackGeometry(new THREE.BoxGeometry(1, 1, 1)),
    trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffc66d,
        emissive: 0xffa43a,
        emissiveIntensity: 0.8,
        roughness: 0.45,
      })
    ),
    BUILDINGS.length * 2
  );
  normalMappedMaterials.push(
    { material: wallMaterial, normalMap: textures.wallNormal, roughnessMap: textures.wallRoughness },
    { material: roofMaterial, normalMap: snowTextures.normal, roughnessMap: snowTextures.roughness }
  );
  const transform = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const rotation = new THREE.Quaternion();
  const doorOffset = new THREE.Vector3();
  const windowOffset = new THREE.Vector3();

  BUILDINGS.forEach((building, index) => {
    const ground = getGroundHeight(building.x, building.z);
    const roofHeight = Math.min(1.8, building.width * 0.18);
    const angle = building.rotation;
    rotation.setFromAxisAngle(up, angle);

    transform.position.set(
      building.x,
      ground + building.height * 0.5,
      building.z
    );
    transform.rotation.set(0, angle, 0);
    transform.scale.set(building.width, building.height, building.depth);
    transform.updateMatrix();
    walls.setMatrixAt(index, transform.matrix);
    walls.setColorAt(index, new THREE.Color(building.wallColor));

    transform.position.y = ground + building.height + roofHeight * 0.5;
    transform.scale.set(
      building.width / 1.5,
      roofHeight / 0.9,
      building.depth / 1.5
    );
    transform.updateMatrix();
    roofs.setMatrixAt(index, transform.matrix);
    roofs.setColorAt(index, new THREE.Color(building.roofColor));

    doorOffset.set(0, 1.05, building.depth * 0.5 + 0.055).applyQuaternion(rotation);
    transform.position.set(
      building.x + doorOffset.x,
      ground + 1.05,
      building.z + doorOffset.z
    );
    transform.rotation.set(0, angle, 0);
    transform.scale.set(1.05, 2.1, 0.1);
    transform.updateMatrix();
    doors.setMatrixAt(index, transform.matrix);

    for (let side = 0; side < 2; side++) {
      const localX = side === 0 ? -building.width * 0.24 : building.width * 0.24;
      windowOffset.set(localX, building.height * 0.62, building.depth * 0.5 + 0.06)
        .applyQuaternion(rotation);
      transform.position.set(
        building.x + windowOffset.x,
        ground + windowOffset.y,
        building.z + windowOffset.z
      );
      transform.rotation.set(0, angle, 0);
      transform.scale.set(0.9, 0.7, 0.08);
      transform.updateMatrix();
      windows.setMatrixAt(index * 2 + side, transform.matrix);
    }

    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const halfX = (cos * building.width + sin * building.depth) * 0.5;
    const halfZ = (sin * building.width + cos * building.depth) * 0.5;
    colliders.push({
      minX: building.x - halfX,
      maxX: building.x + halfX,
      minY: ground,
      maxY: ground + building.height + roofHeight,
      minZ: building.z - halfZ,
      maxZ: building.z + halfZ,
    });
  });

  for (const mesh of [walls, roofs, doors, windows]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    raycastTargets.push(mesh);
  }

  const containerSpecs = [
    { x: -89, z: 42, rotation: 0, color: 'red' },
    { x: 102, z: 42, rotation: Math.PI / 2, color: 'olive' },
    { x: 92, z: -72, rotation: Math.PI / 2, color: 'red' },
  ] as const;
  const containerLength = 6.4;
  const containerHeight = 2.85;
  const containerWidth = 2.6;
  const containerGeometry = trackGeometry(
    new THREE.BoxGeometry(containerLength, containerHeight, containerWidth)
  );
  const containerMaterials = {
    red: trackMaterial(
      new THREE.MeshStandardMaterial({
        map: textures.containerRed,
        normalMap: textures.containerRedNormal,
        roughnessMap: textures.containerRedRoughness,
        roughness: 0.72,
        metalness: 0.58,
      })
    ),
    olive: trackMaterial(
      new THREE.MeshStandardMaterial({
        map: textures.containerOlive,
        normalMap: textures.containerOliveNormal,
        roughnessMap: textures.containerOliveRoughness,
        roughness: 0.76,
        metalness: 0.52,
      })
    ),
  };
  normalMappedMaterials.push(
    {
      material: containerMaterials.red,
      normalMap: textures.containerRedNormal,
      roughnessMap: textures.containerRedRoughness,
    },
    {
      material: containerMaterials.olive,
      normalMap: textures.containerOliveNormal,
      roughnessMap: textures.containerOliveRoughness,
    }
  );
  const containerMeshes = {
    red: new THREE.InstancedMesh(
      containerGeometry,
      containerMaterials.red,
      containerSpecs.filter((container) => container.color === 'red').length
    ),
    olive: new THREE.InstancedMesh(
      containerGeometry,
      containerMaterials.olive,
      containerSpecs.filter((container) => container.color === 'olive').length
    ),
  };
  const frameMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x343a3d,
      roughness: 0.54,
      metalness: 0.72,
    })
  );
  const frameCount = containerSpecs.length * 4;
  const containerFrames = new THREE.InstancedMesh(
    trackGeometry(new THREE.BoxGeometry(0.16, containerHeight + 0.08, 0.16)),
    frameMaterial,
    frameCount
  );
  const roofRails = new THREE.InstancedMesh(
    trackGeometry(new THREE.BoxGeometry(containerLength, 0.1, 0.1)),
    frameMaterial,
    containerSpecs.length * 2
  );
  let redIndex = 0;
  let oliveIndex = 0;
  let frameIndex = 0;
  let railIndex = 0;
  for (const container of containerSpecs) {
    const ground = getGroundHeight(container.x, container.z);
    const mesh = containerMeshes[container.color];
    const instanceIndex = container.color === 'red' ? redIndex++ : oliveIndex++;
    transform.position.set(container.x, ground + containerHeight * 0.5, container.z);
    transform.rotation.set(0, container.rotation, 0);
    transform.scale.set(1, 1, 1);
    transform.updateMatrix();
    mesh.setMatrixAt(instanceIndex, transform.matrix);

    rotation.setFromAxisAngle(up, container.rotation);
    for (const localX of [-containerLength * 0.5, containerLength * 0.5]) {
      for (const localZ of [-containerWidth * 0.5, containerWidth * 0.5]) {
        doorOffset
          .set(localX, containerHeight * 0.5, localZ)
          .applyQuaternion(rotation);
        transform.position.set(
          container.x + doorOffset.x,
          ground + doorOffset.y,
          container.z + doorOffset.z
        );
        transform.rotation.set(0, container.rotation, 0);
        transform.scale.set(1, 1, 1);
        transform.updateMatrix();
        containerFrames.setMatrixAt(frameIndex++, transform.matrix);
      }
    }

    for (const localZ of [-containerWidth * 0.5, containerWidth * 0.5]) {
      doorOffset.set(0, containerHeight + 0.02, localZ).applyQuaternion(rotation);
      transform.position.set(
        container.x + doorOffset.x,
        ground + doorOffset.y,
        container.z + doorOffset.z
      );
      transform.rotation.set(0, container.rotation, 0);
      transform.scale.set(1, 1, 1);
      transform.updateMatrix();
      roofRails.setMatrixAt(railIndex++, transform.matrix);
    }

    const cos = Math.abs(Math.cos(container.rotation));
    const sin = Math.abs(Math.sin(container.rotation));
    const halfX = (cos * containerLength + sin * containerWidth) * 0.5;
    const halfZ = (sin * containerLength + cos * containerWidth) * 0.5;
    colliders.push({
      minX: container.x - halfX,
      maxX: container.x + halfX,
      minY: ground,
      maxY: ground + containerHeight,
      minZ: container.z - halfZ,
      maxZ: container.z + halfZ,
    });
  }
  const containerDetailMeshes = [
    ...Object.values(containerMeshes),
    containerFrames,
    roofRails,
  ];
  for (const mesh of containerDetailMeshes) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = mesh === containerFrames
      ? 'Container corner reinforcement'
      : mesh === roofRails
        ? 'Container roof rails'
        : 'Rusty supply containers';
    group.add(mesh);
  }
  raycastTargets.push(...Object.values(containerMeshes));

  const debris = new THREE.InstancedMesh(
    trackGeometry(new THREE.BoxGeometry(1, 1, 1)),
    trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x55595a,
        roughness: 0.86,
        metalness: 0.16,
      })
    ),
    containerSpecs.length * 5
  );
  let debrisSeed = 0x31a7c;
  const randomDebris = () => {
    debrisSeed = (debrisSeed * 1664525 + 1013904223) >>> 0;
    return debrisSeed / 0x100000000;
  };
  for (let i = 0; i < containerSpecs.length * 5; i++) {
    const container = containerSpecs[Math.floor(i / 5)];
    const ground = getGroundHeight(container.x, container.z);
    const angle = randomDebris() * Math.PI * 2;
    const distance = containerLength * 0.5 + 0.8 + randomDebris() * 2.2;
    const width = 0.25 + randomDebris() * 0.75;
    const height = 0.08 + randomDebris() * 0.13;
    transform.position.set(
      container.x + Math.cos(angle) * distance,
      ground + height * 0.5,
      container.z + Math.sin(angle) * distance
    );
    transform.rotation.set(
      (randomDebris() - 0.5) * 0.16,
      randomDebris() * Math.PI * 2,
      (randomDebris() - 0.5) * 0.16
    );
    transform.scale.set(width, height, 0.18 + randomDebris() * 0.3);
    transform.updateMatrix();
    debris.setMatrixAt(i, transform.matrix);
  }
  debris.instanceMatrix.needsUpdate = true;
  debris.name = 'Scattered industrial debris';
  debris.receiveShadow = true;
  group.add(debris);

  const gate = new THREE.InstancedMesh(
    trackGeometry(new THREE.BoxGeometry(1, 1, 1)),
    trackMaterial(new THREE.MeshStandardMaterial({ color: 0x535f64, roughness: 0.78 })),
    3
  );
  const gateParts = [
    { x: -6, y: 3.2, z: -121, sx: 1.1, sy: 6.4, sz: 1.1 },
    { x: 6, y: 3.2, z: -121, sx: 1.1, sy: 6.4, sz: 1.1 },
    { x: 0, y: 6.5, z: -121, sx: 13.1, sy: 0.8, sz: 1.1 },
  ];
  gateParts.forEach((part, index) => {
    const ground = getGroundHeight(part.x, part.z);
    transform.position.set(part.x, ground + part.y, part.z);
    transform.rotation.set(0, 0, 0);
    transform.scale.set(part.sx, part.sy, part.sz);
    transform.updateMatrix();
    gate.setMatrixAt(index, transform.matrix);
    if (index < 2) {
      colliders.push({
        minX: part.x - part.sx * 0.5,
        maxX: part.x + part.sx * 0.5,
        minY: ground,
        maxY: ground + part.sy,
        minZ: part.z - part.sz * 0.5,
        maxZ: part.z + part.sz * 0.5,
      });
    }
  });
  gate.instanceMatrix.needsUpdate = true;
  gate.name = 'South Gate checkpoint arch';
  gate.castShadow = true;
  gate.receiveShadow = true;
  group.add(gate);
  raycastTargets.push(gate);

  const coreMeshes = [walls, roofs, doors, windows, gate];
  const highDetailMeshes = [...containerDetailMeshes, debris];
  const setQuality = (nextQuality: GraphicsQuality, softwareGl: boolean) => {
    const useNormalMaps = !softwareGl && nextQuality !== 'low';
    const useRoughnessMaps = !softwareGl && nextQuality === 'high';
    for (const entry of normalMappedMaterials) {
      entry.material.normalMap = useNormalMaps ? entry.normalMap : null;
      entry.material.roughnessMap = useRoughnessMaps ? entry.roughnessMap : null;
      entry.material.normalScale.set(nextQuality === 'high' ? 0.62 : 0.4, nextQuality === 'high' ? 0.62 : 0.4);
      entry.material.needsUpdate = true;
    }
    for (const mesh of coreMeshes) {
      mesh.castShadow = !softwareGl && nextQuality !== 'low';
      mesh.receiveShadow = !softwareGl && nextQuality !== 'low';
    }
    for (const mesh of highDetailMeshes) {
      mesh.castShadow = !softwareGl && nextQuality === 'high';
      mesh.receiveShadow = !softwareGl && nextQuality !== 'low';
    }
  };
  setQuality(quality, isSoftwareGl);

  return {
    group,
    raycastTargets,
    colliders,
    setQuality,
    dispose: () => {
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      textures.dispose();
    },
  };
}
