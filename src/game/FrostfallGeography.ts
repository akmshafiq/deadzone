import * as THREE from 'three';
import { AABBCollider } from './types';

type GroundHeight = (x: number, z: number) => number;
type RoadPath = { points: Array<[number, number]>; width: number };

export interface FrostfallGeography {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  colliders: AABBCollider[];
  getGroundHeight: GroundHeight;
  dispose: () => void;
}

const LAKE_RADIUS_X = 30;
const LAKE_RADIUS_Z = 21;
const BRIDGE_HALF_LENGTH = 33;
const BRIDGE_HALF_WIDTH = 1.65;
const BRIDGE_DECK_HEIGHT = 0.16;

const MAIN_ROADS: RoadPath[] = [
  {
    width: 4.2,
    points: [[0, -145], [0, -112], [10, -82], [8, -54], [0, -31]],
  },
  {
    width: 4.0,
    points: [[0, -31], [-20, -25], [-34, -12], [-37, 0], [-32, 15], [-18, 25], [0, 30]],
  },
  {
    width: 3.8,
    points: [[-18, 25], [-34, 36], [-49, 42], [-70, 40]],
  },
  {
    width: 3.8,
    points: [[18, 25], [34, 36], [53, 42], [82, 40]],
  },
  {
    width: 3.7,
    points: [[0, 30], [-5, 49], [-3, 73], [0, 94], [0, 115]],
  },
  {
    width: 3.5,
    points: [[-3, 100], [-28, 112], [-58, 124], [-86, 124], [-110, 115]],
  },
  {
    width: 3.5,
    points: [[82, 40], [101, 57], [108, 80], [110, 110]],
  },
  {
    width: 3.6,
    points: [[-22, -24], [-40, -36], [-55, -51], [-70, -65]],
  },
  {
    width: 3.8,
    points: [[-70, -65], [-38, -82], [0, -88], [38, -79], [70, -65]],
  },
];

const FOOTPATHS: RoadPath[] = [
  { width: 1.7, points: [[-110, 115], [-100, 92], [-91, 67], [-70, 40]] },
  { width: 1.7, points: [[0, 115], [20, 92], [37, 71], [53, 42]] },
  { width: 1.7, points: [[110, 110], [94, 88], [86, 65], [82, 40]] },
  { width: 1.7, points: [[-70, -65], [-88, -79], [-97, -99]] },
  { width: 1.7, points: [[70, -65], [84, -82], [97, -101]] },
];

export function isNearFrostfallRoute(x: number, z: number, clearance: number): boolean {
  for (const paths of [MAIN_ROADS, FOOTPATHS]) {
    for (const path of paths) {
      const limitSq = (path.width * 0.5 + clearance) ** 2;
      for (let i = 0; i < path.points.length - 1; i++) {
        const [ax, az] = path.points[i];
        const [bx, bz] = path.points[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const lengthSq = dx * dx + dz * dz;
        const t = lengthSq > 0
          ? THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / lengthSq, 0, 1)
          : 0;
        const nearX = ax + dx * t;
        const nearZ = az + dz * t;
        const offsetX = x - nearX;
        const offsetZ = z - nearZ;
        if (offsetX * offsetX + offsetZ * offsetZ <= limitSq) return true;
      }
    }
  }
  return false;
}

export function buildFrostfallGeography(
  parent: THREE.Group,
  getTerrainHeight: GroundHeight
): FrostfallGeography {
  const group = new THREE.Group();
  group.name = 'Frostfall roads and frozen lake';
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

  const createRoadGeometry = (paths: RoadPath[]): THREE.BufferGeometry => {
    const positions: number[] = [];
    const indices: number[] = [];

    for (const path of paths) {
      const curve = new THREE.CatmullRomCurve3(
        path.points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        false,
        'centripetal'
      );
      const steps = Math.max(12, Math.ceil(curve.getLength() / 2.5));
      const baseVertex = positions.length / 3;

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const point = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t).setY(0).normalize();
        const sideX = tangent.z;
        const sideZ = -tangent.x;
        const halfWidth = path.width * 0.5;

        for (const side of [-1, 1]) {
          const x = point.x + sideX * halfWidth * side;
          const z = point.z + sideZ * halfWidth * side;
          positions.push(x, getTerrainHeight(x, z) + 0.035, z);
        }

        if (i < steps) {
          const left = baseVertex + i * 2;
          const right = left + 1;
          const nextLeft = left + 2;
          const nextRight = left + 3;
          indices.push(left, nextLeft, right, right, nextLeft, nextRight);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    );
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  };

  const roadMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xc8d4d8,
      roughness: 0.98,
      metalness: 0,
      side: THREE.DoubleSide,
    })
  );
  const roads = new THREE.Mesh(trackGeometry(createRoadGeometry(MAIN_ROADS)), roadMaterial);
  roads.name = 'Packed snow roads';
  roads.receiveShadow = true;
  group.add(roads);
  raycastTargets.push(roads);

  const footpathMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xdde7e9,
      roughness: 1,
      metalness: 0,
      side: THREE.DoubleSide,
    })
  );
  const footpaths = new THREE.Mesh(
    trackGeometry(createRoadGeometry(FOOTPATHS)),
    footpathMaterial
  );
  footpaths.name = 'Snow footpaths';
  group.add(footpaths);
  raycastTargets.push(footpaths);

  const shorePositions: number[] = [];
  const shoreIndices: number[] = [];
  const shoreSegments = 96;
  for (let i = 0; i <= shoreSegments; i++) {
    const angle = (i / shoreSegments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const innerX = cos * LAKE_RADIUS_X;
    const innerZ = sin * LAKE_RADIUS_Z;
    const outerX = cos * (LAKE_RADIUS_X + 4.5);
    const outerZ = sin * (LAKE_RADIUS_Z + 4.5);
    shorePositions.push(
      innerX,
      getTerrainHeight(innerX, innerZ) + 0.055,
      innerZ,
      outerX,
      getTerrainHeight(outerX, outerZ) + 0.055,
      outerZ
    );
    if (i < shoreSegments) {
      const inner = i * 2;
      const outer = inner + 1;
      shoreIndices.push(
        inner,
        inner + 2,
        outer,
        outer,
        inner + 2,
        outer + 2
      );
    }
  }

  const shoreGeometry = new THREE.BufferGeometry();
  shoreGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(shorePositions, 3)
  );
  shoreGeometry.setIndex(shoreIndices);
  shoreGeometry.computeVertexNormals();
  const shore = new THREE.Mesh(
    trackGeometry(shoreGeometry),
    trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe7f0f3,
        roughness: 1,
        metalness: 0,
        side: THREE.DoubleSide,
      })
    )
  );
  shore.name = 'Frozen Lake snowbank';
  group.add(shore);
  raycastTargets.push(shore);

  const ice = new THREE.Mesh(
    trackGeometry(new THREE.CircleGeometry(1, 96)),
    trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x91b3c0,
        roughness: 0.38,
        metalness: 0.08,
      })
    )
  );
  ice.name = 'Frozen Lake ice';
  ice.rotation.x = -Math.PI / 2;
  ice.position.y = 0.045;
  ice.scale.set(LAKE_RADIUS_X, LAKE_RADIUS_Z, 1);
  ice.receiveShadow = true;
  group.add(ice);
  raycastTargets.push(ice);

  const crackPositions: number[] = [];
  const cracks: Array<Array<[number, number]>> = [
    [[-21, -6], [-15, -3], [-11, 0], [-5, 1], [1, 5]],
    [[-10, 7], [-6, 4], [-2, 1], [2, -2], [8, -5]],
    [[4, 12], [7, 8], [8, 3], [12, 0], [17, -2]],
    [[-23, 3], [-18, 5], [-15, 9], [-12, 12]],
    [[14, 8], [11, 5], [10, 2], [7, -1]],
    [[-4, -14], [-1, -10], [4, -8], [7, -4]],
    [[21, 0], [17, 1], [14, 4], [11, 6]],
    [[-16, -12], [-12, -9], [-8, -7], [-6, -4]],
  ];
  for (const crack of cracks) {
    for (let i = 0; i < crack.length - 1; i++) {
      const [x0, z0] = crack[i];
      const [x1, z1] = crack[i + 1];
      crackPositions.push(x0, 0.065, z0, x1, 0.065, z1);
    }
  }
  const crackGeometry = new THREE.BufferGeometry();
  crackGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(crackPositions, 3)
  );
  const cracksMesh = new THREE.LineSegments(
    trackGeometry(crackGeometry),
    trackMaterial(
      new THREE.LineBasicMaterial({
        color: 0x668d9a,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    )
  );
  cracksMesh.name = 'Frozen Lake ice cracks';
  group.add(cracksMesh);

  const bridgeMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x66513b,
      roughness: 0.92,
      metalness: 0,
    })
  );
  const plankGeometry = trackGeometry(
    new THREE.BoxGeometry(2.8, 0.14, BRIDGE_HALF_WIDTH * 2)
  );
  const plankCount = 25;
  const planks = new THREE.InstancedMesh(plankGeometry, bridgeMaterial, plankCount);
  const instance = new THREE.Object3D();
  for (let i = 0; i < plankCount; i++) {
    const x = -BRIDGE_HALF_LENGTH + (i / (plankCount - 1)) * BRIDGE_HALF_LENGTH * 2;
    instance.position.set(x, BRIDGE_DECK_HEIGHT - 0.07, 0);
    instance.rotation.set(0, 0, 0);
    instance.updateMatrix();
    planks.setMatrixAt(i, instance.matrix);
  }
  planks.instanceMatrix.needsUpdate = true;
  planks.name = 'Frozen Lake wooden bridge deck';
  group.add(planks);
  raycastTargets.push(planks);

  const railGeometry = trackGeometry(new THREE.BoxGeometry(BRIDGE_HALF_LENGTH * 2, 0.42, 0.16));
  const rails = new THREE.InstancedMesh(railGeometry, bridgeMaterial, 2);
  for (let i = 0; i < 2; i++) {
    instance.position.set(0, 0.42, i === 0 ? -1.55 : 1.55);
    instance.rotation.set(0, 0, 0);
    instance.updateMatrix();
    rails.setMatrixAt(i, instance.matrix);
  }
  rails.instanceMatrix.needsUpdate = true;
  rails.name = 'Frozen Lake bridge rails';
  group.add(rails);
  raycastTargets.push(rails);

  const getGroundHeight: GroundHeight = (x, z) => {
    if (
      Math.abs(x) <= BRIDGE_HALF_LENGTH &&
      Math.abs(z) <= BRIDGE_HALF_WIDTH
    ) {
      return BRIDGE_DECK_HEIGHT;
    }
    return getTerrainHeight(x, z);
  };

  return {
    group,
    raycastTargets,
    colliders,
    getGroundHeight,
    dispose: () => {
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
