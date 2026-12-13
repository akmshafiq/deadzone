import * as THREE from 'three';
import { AABBCollider } from './types';
import { isNearFrostfallRoute } from './FrostfallGeography';

type GroundHeight = (x: number, z: number) => number;

interface TreeInstance {
  x: number;
  z: number;
  ground: number;
  height: number;
  radius: number;
  rotation: number;
}

export interface FrostfallNature {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  colliders: AABBCollider[];
  dispose: () => void;
}

const TREE_COUNT = 170;

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function isNearCollider(x: number, z: number, colliders: AABBCollider[]): boolean {
  return colliders.some((collider) => {
    const closestX = THREE.MathUtils.clamp(x, collider.minX, collider.maxX);
    const closestZ = THREE.MathUtils.clamp(z, collider.minZ, collider.maxZ);
    return (x - closestX) ** 2 + (z - closestZ) ** 2 < 3.2 ** 2;
  });
}

function createTrees(
  getGroundHeight: GroundHeight,
  existingColliders: AABBCollider[]
): TreeInstance[] {
  const random = createRandom(0xf2057a11);
  const trees: TreeInstance[] = [];
  const regions = [
    { minX: -66, maxX: 66, minZ: 74, maxZ: 148, weight: 0.6 },
    { minX: -140, maxX: -45, minZ: -132, maxZ: -38, weight: 0.22 },
    { minX: 42, maxX: 140, minZ: -136, maxZ: -34, weight: 0.18 },
  ];
  const totalWeight = regions.reduce((sum, region) => sum + region.weight, 0);

  for (let attempt = 0; trees.length < TREE_COUNT && attempt < TREE_COUNT * 80; attempt++) {
    let choice = random() * totalWeight;
    let region = regions[0];
    for (const candidate of regions) {
      choice -= candidate.weight;
      if (choice <= 0) {
        region = candidate;
        break;
      }
    }

    const x = THREE.MathUtils.lerp(region.minX, region.maxX, random());
    const z = THREE.MathUtils.lerp(region.minZ, region.maxZ, random());
    if (Math.abs(x) > 145 || Math.abs(z) > 145) continue;
    if (Math.hypot(x, z) < 44 || Math.hypot(x, z + 140) < 18) continue;
    if (isNearFrostfallRoute(x, z, 3.4)) continue;
    if (isNearCollider(x, z, existingColliders)) continue;
    if (trees.some((tree) => (tree.x - x) ** 2 + (tree.z - z) ** 2 < 5.2 ** 2)) continue;

    trees.push({
      x,
      z,
      ground: getGroundHeight(x, z),
      height: 5.5 + random() * 3.5,
      radius: 0.26 + random() * 0.1,
      rotation: random() * Math.PI * 2,
    });
  }

  return trees;
}

export function buildFrostfallNature(
  parent: THREE.Group,
  getGroundHeight: GroundHeight,
  existingColliders: AABBCollider[]
): FrostfallNature {
  const group = new THREE.Group();
  group.name = 'Frostfall snowy pine forest';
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

  const trees = createTrees(getGroundHeight, existingColliders);
  if (trees.length === 0) {
    throw new Error('Frostfall tree placement produced no trees.');
  }

  const trunkMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.98 })
  );
  const pineMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 })
  );
  const snowMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0xe9f1f3, roughness: 1 })
  );
  const trunkMesh = new THREE.InstancedMesh(
    trackGeometry(new THREE.CylinderGeometry(0.7, 1, 1, 6, 1)),
    trunkMaterial,
    trees.length
  );
  const lowerBranches = new THREE.InstancedMesh(
    trackGeometry(new THREE.ConeGeometry(1, 1, 6)),
    pineMaterial,
    trees.length
  );
  const upperBranches = new THREE.InstancedMesh(
    trackGeometry(new THREE.ConeGeometry(1, 1, 6)),
    pineMaterial,
    trees.length
  );
  const snowCaps = new THREE.InstancedMesh(
    trackGeometry(new THREE.ConeGeometry(1, 1, 6)),
    snowMaterial,
    trees.length
  );
  const transform = new THREE.Object3D();
  const trunkColors = [0x514439, 0x5d4b3b, 0x493d34];
  const pineColors = [0x25382f, 0x2b4035, 0x31483b];

  trees.forEach((tree, index) => {
    const trunkHeight = tree.height * 0.48;
    const lowerHeight = tree.height * 0.58;
    const upperHeight = tree.height * 0.47;
    const trunkRadius = tree.radius;

    transform.position.set(tree.x, tree.ground + trunkHeight * 0.5, tree.z);
    transform.rotation.set(0, tree.rotation, 0);
    transform.scale.set(trunkRadius * 0.9, trunkHeight, trunkRadius * 0.9);
    transform.updateMatrix();
    trunkMesh.setMatrixAt(index, transform.matrix);
    trunkMesh.setColorAt(index, new THREE.Color(trunkColors[index % trunkColors.length]));

    transform.position.y = tree.ground + tree.height * 0.42;
    transform.scale.set(tree.height * 0.29, lowerHeight, tree.height * 0.29);
    transform.updateMatrix();
    lowerBranches.setMatrixAt(index, transform.matrix);
    lowerBranches.setColorAt(index, new THREE.Color(pineColors[index % pineColors.length]));

    transform.position.y = tree.ground + tree.height * 0.68;
    transform.scale.set(tree.height * 0.21, upperHeight, tree.height * 0.21);
    transform.updateMatrix();
    upperBranches.setMatrixAt(index, transform.matrix);
    upperBranches.setColorAt(index, new THREE.Color(pineColors[(index + 1) % pineColors.length]));

    transform.position.y = tree.ground + tree.height * 0.87;
    transform.scale.set(tree.height * 0.11, tree.height * 0.23, tree.height * 0.11);
    transform.updateMatrix();
    snowCaps.setMatrixAt(index, transform.matrix);

    colliders.push({
      minX: tree.x - trunkRadius,
      maxX: tree.x + trunkRadius,
      minY: tree.ground,
      maxY: tree.ground + trunkHeight,
      minZ: tree.z - trunkRadius,
      maxZ: tree.z + trunkRadius,
    });
  });

  for (const mesh of [trunkMesh, lowerBranches, upperBranches, snowCaps]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    raycastTargets.push(mesh);
  }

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
