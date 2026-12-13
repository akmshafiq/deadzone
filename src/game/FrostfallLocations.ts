import * as THREE from 'three';
import { AABBCollider } from './types';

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

  // Old Sawmill
  { x: 82, z: 40, width: 11, depth: 8, height: 5.2, rotation: 0.06, wallColor: 0x594a3b, roofColor: 0x4d5659 },
  { x: 73, z: 44, width: 6, depth: 6, height: 3.8, rotation: -0.18, wallColor: 0x6a5742, roofColor: 0x535e62 },
  { x: 92, z: 40, width: 6, depth: 7, height: 3.5, rotation: 0.14, wallColor: 0x65523e, roofColor: 0x626d70 },

  // Cabin Ridge
  { x: -76, z: -67, width: 6.2, depth: 6.2, height: 4.1, rotation: -0.12, wallColor: 0x59463a, roofColor: 0xd8e2e4 },
  { x: -64, z: -67, width: 6.2, depth: 6.2, height: 4.1, rotation: 0.14, wallColor: 0x6a5140, roofColor: 0xcbd8dc },
  { x: -70, z: -55, width: 6.2, depth: 6.2, height: 4.1, rotation: 0.08, wallColor: 0x5c493b, roofColor: 0xe2e9e9 },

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
  getGroundHeight: GroundHeight
): FrostfallLocations {
  const group = new THREE.Group();
  group.name = 'Frostfall settlements and structures';
  parent.add(group);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const raycastTargets: THREE.Object3D[] = [];
  const colliders: AABBCollider[] = [];
  const trackGeometry = <T extends THREE.BufferGeometry>(geometry: T): T => {
    geometries.push(geometry);
    return geometry;
  };
  const trackMaterial = <T extends THREE.Material>(material: T): T => {
    materials.push(material);
    return material;
  };

  const walls = new THREE.InstancedMesh(
    trackGeometry(new THREE.BoxGeometry(1, 1, 1)),
    trackMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })),
    BUILDINGS.length
  );
  const roofs = new THREE.InstancedMesh(
    trackGeometry(new THREE.ConeGeometry(0.75, 0.9, 4)),
    trackMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94 })),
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
        emissiveIntensity: 0.55,
        roughness: 0.45,
      })
    ),
    BUILDINGS.length * 2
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

  return {
    group,
    raycastTargets,
    colliders,
    dispose: () => {
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
