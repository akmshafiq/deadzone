import * as THREE from 'three';
import { buildFrostfallGeography } from './FrostfallGeography';
import { buildFrostfallLocations } from './FrostfallLocations';
import { buildFrostfallNature } from './FrostfallNature';
import { createSnowSurfaceTexture } from './Textures';
import { AABBCollider, GraphicsQuality, SpawnPoint, WorldBounds } from './types';

export interface FrostfallEnvironment {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  colliders: AABBCollider[];
  spawnPoints: SpawnPoint[];
  playerSpawn: THREE.Vector3;
  worldBounds: WorldBounds;
  getGroundHeight: (x: number, z: number) => number;
  update: (elapsedTime: number) => void;
  setQuality: (quality: GraphicsQuality, isSoftwareGl: boolean) => void;
  dispose: () => void;
}

const WORLD_HALF_SIZE = 150;
const TERRAIN_SEGMENTS = 128;
const WORLD_BOUNDS: WorldBounds = {
  minX: -148,
  maxX: 148,
  minZ: -148,
  maxZ: 148,
};
const PLAYER_SPAWN = new THREE.Vector3(0, 0, -140);
const GRID_STEP = (WORLD_HALF_SIZE * 2) / TERRAIN_SEGMENTS;
const MAX_SNOW_PARTICLES = 260;
const MOUNTAIN_PEAKS: Array<{
  x: number;
  z: number;
  height: number;
  radiusX: number;
  radiusZ: number;
}> = [
  { x: -126, z: 128, height: 44, radiusX: 29, radiusZ: 34 },
  { x: -68, z: 145, height: 27, radiusX: 31, radiusZ: 24 },
  { x: 2, z: 144, height: 37, radiusX: 36, radiusZ: 28 },
  { x: 74, z: 143, height: 29, radiusX: 32, radiusZ: 25 },
  { x: 128, z: 124, height: 41, radiusX: 30, radiusZ: 33 },
  { x: -146, z: 28, height: 32, radiusX: 24, radiusZ: 38 },
  { x: 146, z: -16, height: 35, radiusX: 25, radiusZ: 38 },
  { x: -128, z: -119, height: 25, radiusX: 32, radiusZ: 28 },
  { x: 119, z: -126, height: 31, radiusX: 30, radiusZ: 27 },
];
const FLAT_ZONES: Array<{
  x: number;
  z: number;
  radius: number;
  transition: number;
  height?: number;
}> = [
  { x: 0, z: 0, radius: 38, transition: 18, height: 0 },
  { x: -70, z: 40, radius: 17, transition: 18 },
  { x: 82, z: 40, radius: 17, transition: 18 },
  { x: 70, z: -65, radius: 17, transition: 18 },
  { x: -70, z: -65, radius: 17, transition: 18 },
  { x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z, radius: 22, transition: 32, height: 0 },
];
let terrainHeightGrid: Float32Array | undefined;

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function calculateTerrainHeight(x: number, z: number): number {
  let height = calculateBaseTerrainHeight(x, z);

  for (const zone of RESOLVED_FLAT_ZONES) {
    const distance = Math.hypot(x - zone.x, z - zone.z);
    const blend = 1 - smoothstep(zone.radius, zone.radius + zone.transition, distance);
    height = THREE.MathUtils.lerp(height, zone.height, blend);
  }

  return height;
}

function calculateBaseTerrainHeight(x: number, z: number): number {
  const rolling =
    Math.sin(x * 0.024 + Math.cos(z * 0.017)) * 2.2 +
    Math.cos(z * 0.031 - x * 0.014) * 1.7 +
    Math.sin((x + z) * 0.061) * 0.5;
  const edgeDistance = WORLD_HALF_SIZE - Math.max(Math.abs(x), Math.abs(z));
  const outerRidge =
    (1 - smoothstep(10, 72, edgeDistance)) *
    (12 + 3.5 * Math.sin(x * 0.037 + z * 0.021) * Math.cos(z * 0.031 - x * 0.019));
  const innerRidge =
    (1 - smoothstep(48, 108, edgeDistance)) *
    (4 + 1.6 * Math.sin(x * 0.028 - z * 0.033));
  const peaks = MOUNTAIN_PEAKS.reduce((height, peak) => {
    const dx = (x - peak.x) / peak.radiusX;
    const dz = (z - peak.z) / peak.radiusZ;
    return height + peak.height * Math.exp(-0.5 * (dx * dx + dz * dz));
  }, 0);
  const valley =
    -2.6 * Math.exp(-0.5 * (((x - 48) / 54) ** 2 + ((z - 72) / 42) ** 2));
  return rolling + outerRidge + innerRidge + peaks + valley;
}

const RESOLVED_FLAT_ZONES = FLAT_ZONES.map((zone) => ({
  ...zone,
  height: zone.height ?? calculateBaseTerrainHeight(zone.x, zone.z),
}));

function getTerrainHeightGrid(): Float32Array {
  if (!terrainHeightGrid) {
    terrainHeightGrid = new Float32Array((TERRAIN_SEGMENTS + 1) ** 2);
    for (let row = 0; row <= TERRAIN_SEGMENTS; row++) {
      const z = -WORLD_HALF_SIZE + row * GRID_STEP;
      for (let column = 0; column <= TERRAIN_SEGMENTS; column++) {
        const x = -WORLD_HALF_SIZE + column * GRID_STEP;
        terrainHeightGrid[row * (TERRAIN_SEGMENTS + 1) + column] =
          calculateTerrainHeight(x, z);
      }
    }
  }
  return terrainHeightGrid;
}

export function getFrostfallGroundHeight(x: number, z: number): number {
  const heights = getTerrainHeightGrid();
  const gridX =
    ((THREE.MathUtils.clamp(x, -WORLD_HALF_SIZE, WORLD_HALF_SIZE) + WORLD_HALF_SIZE) /
      (WORLD_HALF_SIZE * 2)) *
    TERRAIN_SEGMENTS;
  const gridZ =
    ((THREE.MathUtils.clamp(z, -WORLD_HALF_SIZE, WORLD_HALF_SIZE) + WORLD_HALF_SIZE) /
      (WORLD_HALF_SIZE * 2)) *
    TERRAIN_SEGMENTS;
  const column = Math.min(Math.floor(gridX), TERRAIN_SEGMENTS - 1);
  const row = Math.min(Math.floor(gridZ), TERRAIN_SEGMENTS - 1);
  const u = gridX - column;
  const v = gridZ - row;
  const rowOffset = row * (TERRAIN_SEGMENTS + 1);
  const a = heights[rowOffset + column];
  const b = heights[rowOffset + column + 1];
  const d = heights[rowOffset + TERRAIN_SEGMENTS + 1 + column];
  const c = heights[rowOffset + TERRAIN_SEGMENTS + 2 + column];

  if (u + v <= 1) {
    return a * (1 - u - v) + d * v + b * u;
  }
  return b * (1 - v) + d * (1 - u) + c * (u + v - 1);
}

function createTerrainGeometry(): THREE.BufferGeometry {
  const vertexCount = (TERRAIN_SEGMENTS + 1) ** 2;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const colors = new Float32Array(vertexCount * 3);
  const indices: number[] = [];
  const snow = new THREE.Color(0xe9f3f8);
  const ridgeSnow = new THREE.Color(0xb9cbd5);
  const rock = new THREE.Color(0x727d82);
  const vertexColor = new THREE.Color();
  const heights = getTerrainHeightGrid();

  for (let row = 0; row <= TERRAIN_SEGMENTS; row++) {
    const z = -WORLD_HALF_SIZE + row * GRID_STEP;
    for (let column = 0; column <= TERRAIN_SEGMENTS; column++) {
      const x = -WORLD_HALF_SIZE + column * GRID_STEP;
      const index = row * (TERRAIN_SEGMENTS + 1) + column;
      const height = heights[index];
      positions[index * 3] = x;
      positions[index * 3 + 1] = height;
      positions[index * 3 + 2] = z;
      uvs[index * 2] = (x + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2);
      uvs[index * 2 + 1] = (z + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2);

      const left = calculateTerrainHeight(x - GRID_STEP, z);
      const right = calculateTerrainHeight(x + GRID_STEP, z);
      const north = calculateTerrainHeight(x, z + GRID_STEP);
      const south = calculateTerrainHeight(x, z - GRID_STEP);
      const slope = Math.hypot(
        (right - left) / (GRID_STEP * 2),
        (north - south) / (GRID_STEP * 2)
      );
      const elevationBlend = smoothstep(18, 48, height);
      const rockBlend =
        smoothstep(0.35, 0.9, slope) * (1 - smoothstep(20, 42, height)) * 0.7;
      const grain = Math.sin(x * 0.21 + z * 0.17) * Math.cos(z * 0.13 - x * 0.09);
      vertexColor.copy(snow).lerp(ridgeSnow, elevationBlend * 0.72).lerp(rock, rockBlend);
      vertexColor.offsetHSL(0, 0, grain * 0.035);
      vertexColor.toArray(colors, index * 3);
    }
  }

  for (let row = 0; row < TERRAIN_SEGMENTS; row++) {
    for (let column = 0; column < TERRAIN_SEGMENTS; column++) {
      const a = row * (TERRAIN_SEGMENTS + 1) + column;
      const b = a + 1;
      const d = a + TERRAIN_SEGMENTS + 1;
      const c = d + 1;
      indices.push(a, d, b, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function buildFrostfallEnvironment(
  scene: THREE.Scene,
  quality: GraphicsQuality,
  isSoftwareGl: boolean,
  maxAnisotropy: number
): FrostfallEnvironment {
  const group = new THREE.Group();
  const raycastTargets: THREE.Object3D[] = [];
  const colliders: AABBCollider[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeometry = <T extends THREE.BufferGeometry>(geometry: T): T => {
    geometries.push(geometry);
    return geometry;
  };
  const trackMaterial = <T extends THREE.Material>(material: T): T => {
    materials.push(material);
    return material;
  };
  const textureAnisotropy = isSoftwareGl
    ? 1
    : Math.min(maxAnisotropy, quality === 'high' ? 8 : quality === 'medium' ? 4 : 1);
  const snowTextures = createSnowSurfaceTexture(textureAnisotropy);

  scene.background = new THREE.Color(0x202c36);
  scene.fog = new THREE.FogExp2(0x263640, 0.0032);
  group.add(new THREE.HemisphereLight(0x849fb5, 0x252a2d, 0.72));

  const sunlight = new THREE.DirectionalLight(0xffd5a1, 1.25);
  sunlight.position.set(-42, 78, -24);
  sunlight.shadow.camera.near = 1;
  sunlight.shadow.camera.far = 280;
  sunlight.shadow.camera.left = -150;
  sunlight.shadow.camera.right = 150;
  sunlight.shadow.camera.top = 150;
  sunlight.shadow.camera.bottom = -150;
  sunlight.shadow.bias = -0.00035;
  sunlight.shadow.normalBias = 0.02;
  group.add(sunlight);

  const warmRimLight = new THREE.DirectionalLight(0xf39b57, 0.22);
  warmRimLight.position.set(65, 24, 48);
  group.add(warmRimLight);

  const landmarkLights = [
    { light: new THREE.PointLight(0xffad68, 0, 26, 2), position: new THREE.Vector3(-70, 5, 40), intensity: 8 },
    { light: new THREE.PointLight(0xff9852, 0, 24, 2), position: new THREE.Vector3(82, 5, 40), intensity: 7 },
    { light: new THREE.PointLight(0x8bc9e8, 0, 25, 2), position: new THREE.Vector3(68, 5, -65), intensity: 6 },
  ];
  for (const landmark of landmarkLights) {
    landmark.light.position.copy(landmark.position);
    group.add(landmark.light);
  }

  const terrainMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({
      map: snowTextures.color,
      normalMap: snowTextures.normal,
      roughnessMap: snowTextures.roughness,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.015,
    })
  );
  const terrain = new THREE.Mesh(trackGeometry(createTerrainGeometry()), terrainMaterial);
  terrain.name = 'Frostfall snow terrain';
  terrain.receiveShadow = true;
  group.add(terrain);
  raycastTargets.push(terrain);

  const geography = buildFrostfallGeography(group, getFrostfallGroundHeight);
  raycastTargets.push(...geography.raycastTargets);
  colliders.push(...geography.colliders);

  const locations = buildFrostfallLocations(
    group,
    getFrostfallGroundHeight,
    snowTextures,
    quality,
    isSoftwareGl,
    textureAnisotropy
  );
  raycastTargets.push(...locations.raycastTargets);
  colliders.push(...locations.colliders);

  const nature = buildFrostfallNature(group, getFrostfallGroundHeight, colliders);
  raycastTargets.push(...nature.raycastTargets);
  colliders.push(...nature.colliders);

  const snowPositions = new Float32Array(MAX_SNOW_PARTICLES * 3);
  const snowBases = new Float32Array(MAX_SNOW_PARTICLES * 3);
  let snowSeed = 0x71a4c39;
  const randomSnow = () => {
    snowSeed = (snowSeed * 1664525 + 1013904223) >>> 0;
    return snowSeed / 0x100000000;
  };
  for (let i = 0; i < MAX_SNOW_PARTICLES; i++) {
    snowBases[i * 3] = (randomSnow() - 0.5) * WORLD_HALF_SIZE * 2;
    snowBases[i * 3 + 1] = randomSnow() * 18;
    snowBases[i * 3 + 2] = (randomSnow() - 0.5) * WORLD_HALF_SIZE * 2;
  }
  const snowGeometry = trackGeometry(new THREE.BufferGeometry());
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMaterial = trackMaterial(
    new THREE.PointsMaterial({
      color: 0xd7e9f2,
      size: 0.065,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  const snowfall = new THREE.Points(snowGeometry, snowMaterial);
  snowfall.name = 'Wind-driven snowfall';
  snowfall.frustumCulled = false;
  group.add(snowfall);

  const spawnLayout: Array<[number, number]> = [
    [-26, -118], [26, -118],
    [-36, -136], [36, -136],
    [-20, -96], [20, -96],
    [-44, -112], [44, -112],
  ];
  const spawnPoints: SpawnPoint[] = spawnLayout.map(([x, z]) => ({
    position: new THREE.Vector3(x, getFrostfallGroundHeight(x, z), z),
    direction: new THREE.Vector3(0, 0, 1),
  }));
  const playerSpawn = new THREE.Vector3(
    PLAYER_SPAWN.x,
    geography.getGroundHeight(PLAYER_SPAWN.x, PLAYER_SPAWN.z),
    PLAYER_SPAWN.z
  );

  scene.add(group);

  let landmarkLightScale = 0;
  const setQuality = (nextQuality: GraphicsQuality, softwareGl: boolean) => {
    sunlight.castShadow = !softwareGl && nextQuality !== 'low';
    const shadowResolution = nextQuality === 'high' ? 2048 : nextQuality === 'medium' ? 1024 : 512;
    if (sunlight.shadow.mapSize.width !== shadowResolution) {
      sunlight.shadow.mapSize.set(shadowResolution, shadowResolution);
      sunlight.shadow.map?.dispose();
      sunlight.shadow.map = null;
    }
    terrainMaterial.normalMap = nextQuality === 'low' ? null : snowTextures.normal;
    terrainMaterial.roughnessMap = nextQuality === 'high' ? snowTextures.roughness : null;
    terrainMaterial.normalScale.set(nextQuality === 'high' ? 0.52 : 0.32, nextQuality === 'high' ? 0.52 : 0.32);
    terrainMaterial.needsUpdate = true;
    locations.setQuality(nextQuality, softwareGl);
    landmarkLightScale = softwareGl || nextQuality === 'low' ? 0 : nextQuality === 'high' ? 1 : 0.65;
    for (let i = 0; i < landmarkLights.length; i++) {
      const landmark = landmarkLights[i];
      const enabled = landmarkLightScale > 0 && (nextQuality === 'high' || i === 0);
      landmark.light.visible = enabled;
      landmark.light.intensity = enabled ? landmark.intensity * landmarkLightScale : 0;
    }
    const particleCount = softwareGl ? 0 : nextQuality === 'high' ? MAX_SNOW_PARTICLES : nextQuality === 'medium' ? 96 : 0;
    snowfall.visible = particleCount > 0;
    snowGeometry.setDrawRange(0, particleCount);
  };

  const update = (elapsedTime: number) => {
    const positions = snowGeometry.attributes.position as THREE.BufferAttribute;
    const particleCount = snowGeometry.drawRange.count;
    for (let i = 0; i < particleCount; i++) {
      const x = snowBases[i * 3];
      const baseHeight = snowBases[i * 3 + 1];
      const z = snowBases[i * 3 + 2];
      const y = calculateTerrainHeight(x, z) + 1 + ((baseHeight + elapsedTime * 0.8) % 18);
      positions.setXYZ(
        i,
        x + Math.sin(elapsedTime * 0.35 + z) * 0.32,
        y,
        z + Math.cos(elapsedTime * 0.28 + x) * 0.24
      );
    }
    positions.needsUpdate = particleCount > 0;
    for (let i = 0; i < landmarkLights.length; i++) {
      const light = landmarkLights[i].light;
      if (light.visible) {
        light.intensity =
          landmarkLights[i].intensity *
          landmarkLightScale *
          (0.97 + Math.sin(elapsedTime * (2.1 + i * 0.3) + i) * 0.03);
      }
    }
  };

  const dispose = () => {
    scene.remove(group);
    geography.dispose();
    locations.dispose();
    nature.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    snowTextures.color.dispose();
    snowTextures.normal.dispose();
    snowTextures.roughness.dispose();
  };

  setQuality(quality, isSoftwareGl);

  return {
    group,
    raycastTargets,
    colliders,
    spawnPoints,
    playerSpawn,
    worldBounds: { ...WORLD_BOUNDS },
    getGroundHeight: geography.getGroundHeight,
    update,
    setQuality,
    dispose,
  };
}
