import * as THREE from 'three';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type WeaponId = 'rifle' | 'shotgun' | 'pistol' | 'knife';

export type EnemyType = 'stalker' | 'trooper' | 'brute';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  masterVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
  muted: boolean;
  mouseSensitivity: number;
  fov: number;
  graphicsQuality: GraphicsQuality;
}

export interface WeaponSpec {
  id: WeaponId;
  slot: 1 | 2 | 3 | 4;
  name: string;
  shortName: string;
  fireMode: 'auto' | 'semi';
  damage: number;
  pellets: number;
  spread: number;
  fireRate: number; // shots per second
  reloadTime: number; // seconds
  magSize: number;
  maxReserve: number;
  startingReserve: number;
  range: number;
  recoilKick: number;
  headshotMultiplier: number;
  melee?: boolean;
}

export interface WeaponState {
  id: WeaponId;
  mag: number;
  reserve: number;
}

export interface EnemySpec {
  type: EnemyType;
  label: string;
  baseHealth: number;
  baseSpeed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  radius: number;
  height: number;
  scoreValue: number;
}

export interface AABBCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface HUDState {
  phase: GamePhase;
  pointerLocked: boolean;
  isAiming: boolean;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  score: number;
  bestScore: number;
  kills: number;
  shotsFired: number;
  shotsHit: number;
  wave: number;
  enemiesRemaining: number;
  waveBannerText: string | null;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponState>;
  isReloading: boolean;
  reloadProgress: number; // 0 to 1
  hitmarkerTimer: number; // > 0 means flash hitmarker
  hitmarkerKill: boolean;
  damageFlash: number; // 0 to 1
  pickupNotice: string | null;
}

export interface MatchSummary {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  wave: number;
  kills: number;
  accuracy: number;
  durationSeconds: number;
}

export interface SpawnPoint {
  position: THREE.Vector3;
  direction: THREE.Vector3;
}
