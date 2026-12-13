import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AudioManager } from './AudioManager';
import { AABBCollider, EnemySpec, EnemyType, SpawnPoint, WorldBounds } from './types';

interface EnemyModelGeometries {
  body: THREE.BufferGeometry;
  cloth: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  armUpper: THREE.BufferGeometry;
  armLower: THREE.BufferGeometry;
  legUpper: THREE.BufferGeometry;
  legLower: THREE.BufferGeometry;
}

export const ENEMY_SPECS: Record<EnemyType, EnemySpec> = {
  stalker: {
    type: 'stalker',
    label: 'Bio-Stalker',
    baseHealth: 55,
    baseSpeed: 6.1,
    damage: 11,
    attackRange: 1.9,
    attackCooldown: 0.85,
    radius: 0.55,
    height: 1.35,
    scoreValue: 100,
  },
  trooper: {
    type: 'trooper',
    label: 'Infected Guard',
    baseHealth: 105,
    baseSpeed: 4.15,
    damage: 16,
    attackRange: 2.05,
    attackCooldown: 1.05,
    radius: 0.6,
    height: 1.95,
    scoreValue: 150,
  },
  brute: {
    type: 'brute',
    label: 'Bio-Juggernaut',
    baseHealth: 245,
    baseSpeed: 2.85,
    damage: 26,
    attackRange: 2.4,
    attackCooldown: 1.4,
    radius: 0.85,
    height: 2.45,
    scoreValue: 320,
  },
};

export interface EnemyInstance {
  id: string;
  spec: EnemySpec;
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftElbow: THREE.Object3D;
  rightElbow: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftKnee: THREE.Object3D;
  rightKnee: THREE.Object3D;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  hitFlashStrength: number;
  health: number;
  maxHealth: number;
  speed: number;
  groundY: number;
  attackTimer: number;
  hitFlashTimer: number;
  dying: boolean;
  deathTimer: number;
  walkPhase: number;
  growlTimer: number;
}

export interface SupplyPickup {
  id: string;
  kind: 'medkit' | 'ammo';
  group: THREE.Group;
  position: THREE.Vector3;
  life: number;
}

const _toPlayer = new THREE.Vector3();
const _steer = new THREE.Vector3();
const _sep = new THREE.Vector3();

export class EnemyManager {
  public enemies: EnemyInstance[] = [];
  public pickups: SupplyPickup[] = [];
  public wave = 1;
  public totalKills = 0;

  private waveToSpawn: EnemyType[] = [];
  private spawnDelayTimer = 0;
  private waveIntermissionTimer = 0;
  private nextId = 1;
  private killsSinceDrop = 0;

  private readonly scene: THREE.Scene;
  private readonly spawnPoints: SpawnPoint[];
  private readonly colliders: AABBCollider[];
  private readonly getGroundHeight: (x: number, z: number) => number;
  private readonly worldBounds: WorldBounds;
  private readonly audio: AudioManager;

  // Shared geometries & materials for efficient enemy rendering
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];
  private readonly shadowTexture: THREE.CanvasTexture;
  private readonly unitBoxGeo: THREE.BoxGeometry;
  private readonly taperedLimbGeo: THREE.CylinderGeometry;
  private readonly forearmGeo: THREE.CylinderGeometry;
  private readonly torsoGeo: THREE.CylinderGeometry;
  private readonly jointGeo: THREE.SphereGeometry;
  private readonly headGeo: THREE.DodecahedronGeometry;
  private readonly armorGeo: THREE.DodecahedronGeometry;
  private readonly armorPlateGeo: THREE.ExtrudeGeometry;
  private readonly clawGeo: THREE.ConeGeometry;
  private readonly shadowGeo: THREE.CircleGeometry;
  private readonly hoseGeo: THREE.TorusGeometry;
  private readonly modelGeometries: Record<EnemyType, EnemyModelGeometries>;

  private readonly stalkerSkinMat: THREE.MeshStandardMaterial;
  private readonly stalkerClothMat: THREE.MeshStandardMaterial;
  private readonly stalkerEyeMat: THREE.MeshStandardMaterial;
  private readonly trooperArmorMat: THREE.MeshStandardMaterial;
  private readonly trooperClothMat: THREE.MeshStandardMaterial;
  private readonly trooperFleshMat: THREE.MeshStandardMaterial;
  private readonly trooperVisorMat: THREE.MeshStandardMaterial;
  private readonly bruteArmorMat: THREE.MeshStandardMaterial;
  private readonly bruteClothMat: THREE.MeshStandardMaterial;
  private readonly bruteFleshMat: THREE.MeshStandardMaterial;
  private readonly bruteCoreMat: THREE.MeshStandardMaterial;
  private readonly hitBoxMat: THREE.MeshBasicMaterial;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly medkitMat: THREE.MeshStandardMaterial;
  private readonly ammoMat: THREE.MeshStandardMaterial;

  constructor(
    scene: THREE.Scene,
    spawnPoints: SpawnPoint[],
    colliders: AABBCollider[],
    audio: AudioManager,
    getGroundHeight: (x: number, z: number) => number,
    worldBounds: WorldBounds
  ) {
    this.scene = scene;
    this.spawnPoints = spawnPoints;
    this.colliders = colliders;
    this.audio = audio;
    this.getGroundHeight = getGroundHeight;
    this.worldBounds = { ...worldBounds };

    const trackM = <T extends THREE.Material>(m: T): T => {
      this.sharedMats.push(m);
      return m;
    };

    this.stalkerSkinMat = trackM(new THREE.MeshStandardMaterial({ color: 0x3b4836, roughness: 0.72, metalness: 0.15 }));
    this.stalkerClothMat = trackM(new THREE.MeshStandardMaterial({ color: 0x695a49, roughness: 0.96 }));
    this.stalkerEyeMat = trackM(new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 2.2 }));

    this.trooperArmorMat = trackM(new THREE.MeshStandardMaterial({ color: 0x343d48, roughness: 0.42, metalness: 0.72 }));
    this.trooperClothMat = trackM(new THREE.MeshStandardMaterial({ color: 0x39463f, roughness: 0.96 }));
    this.trooperFleshMat = trackM(new THREE.MeshStandardMaterial({ color: 0x5c4440, roughness: 0.8, metalness: 0.1 }));
    this.trooperVisorMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 2.0 }));

    this.bruteArmorMat = trackM(new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.38, metalness: 0.82 }));
    this.bruteClothMat = trackM(new THREE.MeshStandardMaterial({ color: 0x493c3b, roughness: 0.98 }));
    this.bruteFleshMat = trackM(new THREE.MeshStandardMaterial({ color: 0x4c2b2e, roughness: 0.82, metalness: 0.1 }));
    this.bruteCoreMat = trackM(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 2.4 }));
    this.unitBoxGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    this.taperedLimbGeo = this.trackGeo(new THREE.CylinderGeometry(0.38, 0.5, 1, 8, 1));
    this.forearmGeo = this.trackGeo(new THREE.CylinderGeometry(0.27, 0.36, 1, 8, 1));
    this.torsoGeo = this.trackGeo(new THREE.CylinderGeometry(0.36, 0.48, 1, 9, 1));
    this.jointGeo = this.trackGeo(new THREE.SphereGeometry(1, 8, 6));
    this.headGeo = this.trackGeo(new THREE.DodecahedronGeometry(1, 0));
    this.armorGeo = this.trackGeo(new THREE.DodecahedronGeometry(1, 0));
    const armorShape = new THREE.Shape();
    armorShape.moveTo(-0.3, -0.15);
    armorShape.lineTo(-0.2, 0.17);
    armorShape.lineTo(-0.03, 0.24);
    armorShape.lineTo(0.23, 0.16);
    armorShape.lineTo(0.3, -0.16);
    armorShape.lineTo(0, -0.24);
    armorShape.closePath();
    this.armorPlateGeo = this.trackGeo(new THREE.ExtrudeGeometry(armorShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSegments: 1,
      steps: 1,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    }));
    this.clawGeo = this.trackGeo(new THREE.ConeGeometry(0.08, 0.24, 5));
    this.shadowGeo = this.trackGeo(new THREE.CircleGeometry(1, 16));
    this.hoseGeo = this.trackGeo(new THREE.TorusGeometry(0.15, 0.026, 4, 10, Math.PI * 1.35));
    this.modelGeometries = {
      stalker: this.createModelGeometries('stalker'),
      trooper: this.createModelGeometries('trooper'),
      brute: this.createModelGeometries('brute'),
    };

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 64;
    shadowCanvas.height = 64;
    const shadowContext = shadowCanvas.getContext('2d');
    if (!shadowContext) {
      throw new Error('Canvas 2D context is unavailable for enemy contact shadows.');
    }
    const gradient = shadowContext.createRadialGradient(32, 32, 4, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.46)');
    gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.2)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    shadowContext.fillStyle = gradient;
    shadowContext.fillRect(0, 0, 64, 64);
    this.shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    this.shadowTexture.colorSpace = THREE.SRGBColorSpace;
    this.shadowTexture.needsUpdate = true;

    this.shadowMat = trackM(new THREE.MeshBasicMaterial({
      map: this.shadowTexture,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      toneMapped: false,
    }));
    this.hitBoxMat = trackM(new THREE.MeshBasicMaterial({ visible: false }));
    this.medkitMat = trackM(new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.4, roughness: 0.35 }));
    this.ammoMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.3, roughness: 0.35 }));
  }

  public reset(): void {
    for (const e of this.enemies) {
      this.removeEnemy(e);
    }
    this.enemies = [];
    for (const p of this.pickups) {
      this.scene.remove(p.group);
    }
    this.pickups = [];
    this.wave = 1;
    this.totalKills = 0;
    this.killsSinceDrop = 0;
    this.waveToSpawn = [];
    this.spawnDelayTimer = 0;
    this.waveIntermissionTimer = 0;
  }

  public startWave(waveNumber: number): string {
    this.wave = waveNumber;
    this.waveToSpawn = [];
    const totalCount = Math.min(30, 5 + waveNumber * 3);

    for (let i = 0; i < totalCount; i++) {
      const r = Math.random();
      if (waveNumber >= 2 && r < Math.min(0.28, 0.08 + waveNumber * 0.04)) {
        this.waveToSpawn.push('brute');
      } else if (r < 0.55) {
        this.waveToSpawn.push('stalker');
      } else {
        this.waveToSpawn.push('trooper');
      }
    }

    this.spawnDelayTimer = 0.6;
    this.audio.playWaveBanner();
    return `WAVE ${waveNumber} — BREACH DETECTED`;
  }

  public getRemainingCount(): number {
    const alive = this.enemies.filter((e) => !e.dying).length;
    return alive + this.waveToSpawn.length;
  }

  public getRaycastHitTargets(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [];
    for (const e of this.enemies) {
      if (!e.dying) {
        for (const m of e.hitMeshes) list.push(m);
      }
    }
    return list;
  }

  public damageEnemy(
    enemyId: string,
    damage: number,
    onScore: (points: number) => void
  ): boolean {
    const enemy = this.enemies.find((e) => e.id === enemyId);
    if (!enemy || enemy.dying) return false;

    enemy.health -= damage;
    enemy.hitFlashTimer = 0.1;
    enemy.hitFlashStrength = THREE.MathUtils.clamp((damage / enemy.maxHealth) * 7, 0.55, 1.35);

    if (enemy.health <= 0) {
      enemy.health = 0;
      enemy.dying = true;
      enemy.deathTimer = 0.42;
      this.totalKills += 1;
      this.killsSinceDrop += 1;
      onScore(enemy.spec.scoreValue + (this.wave - 1) * 15);
      this.audio.playEnemySound('death');

      // Spawn a tactical pickup every 4 kills
      if (this.killsSinceDrop >= 4) {
        this.killsSinceDrop = 0;
        const kind = Math.random() < 0.55 ? 'medkit' : 'ammo';
        this.spawnPickup(enemy.group.position, kind);
      }
      return true;
    }
    return false;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    onAttackPlayer: (damage: number) => void,
    onPickup: (kind: 'medkit' | 'ammo') => void,
    onWaveStart: (bannerText: string) => void
  ): void {
    // Handle staggered spawning (cap active simultaneous enemies at 18 for smooth 60 FPS on 4GB laptops)
    if (this.waveToSpawn.length > 0) {
      this.spawnDelayTimer -= dt;
      const activeAlive = this.enemies.filter((e) => !e.dying).length;
      if (this.spawnDelayTimer <= 0 && activeAlive < 18) {
        const nextType = this.waveToSpawn.shift()!;
        this.spawnEnemy(nextType, playerPos);
        this.spawnDelayTimer = Math.max(0.45, 1.35 - this.wave * 0.08);
      }
    } else if (this.enemies.filter((e) => !e.dying).length === 0) {
      if (this.waveIntermissionTimer <= 0) {
        this.waveIntermissionTimer = 2.6;
        // Bonus pickup on wave clear
        this.spawnPickup(new THREE.Vector3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10), 'ammo');
      } else {
        this.waveIntermissionTimer -= dt;
        if (this.waveIntermissionTimer <= 0) {
          const banner = this.startWave(this.wave + 1);
          onWaveStart(banner);
        }
      }
    }

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) {
        e.deathTimer -= dt;
        const t = Math.max(0, e.deathTimer / 0.42);
        e.group.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, 0, t);
        e.group.position.y = e.groundY - 0.25 * (1 - t);
        e.group.scale.setScalar(Math.max(0.2, t));
        if (e.deathTimer <= 0) {
          this.removeEnemy(e);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      e.attackTimer = Math.max(0, e.attackTimer - dt);
      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      const flash = e.hitFlashTimer > 0
        ? Math.sin((1 - e.hitFlashTimer / 0.1) * Math.PI) * e.hitFlashStrength
        : 0;
      for (const material of e.hitFlashMaterials) {
        material.emissive.setRGB(0.36, 0.78, 1);
        material.emissiveIntensity = flash * 1.65;
      }
      e.growlTimer -= dt;
      if (e.growlTimer <= 0) {
        e.growlTimer = 5 + Math.random() * 8;
        if (e.group.position.distanceTo(playerPos) < 18) {
          this.audio.playEnemySound('growl');
        }
      }

      // Compute planar direction toward player
      _toPlayer.set(playerPos.x - e.group.position.x, 0, playerPos.z - e.group.position.z);
      const dist = _toPlayer.length();
      if (dist > 0.001) {
        _toPlayer.divideScalar(dist);
      }

      // Soft separation from other enemies
      _sep.set(0, 0, 0);
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j || this.enemies[j].dying) continue;
        const other = this.enemies[j];
        const dx = e.group.position.x - other.group.position.x;
        const dz = e.group.position.z - other.group.position.z;
        const d2 = dx * dx + dz * dz;
        const minD = e.spec.radius + other.spec.radius + 0.35;
        if (d2 > 0.0001 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          _sep.x += (dx / d) * ((minD - d) / minD);
          _sep.z += (dz / d) * ((minD - d) / minD);
        }
      }

      _steer.copy(_toPlayer).addScaledVector(_sep, 1.25).normalize();

      // Move if outside attack reach
      if (dist > e.spec.attackRange * 0.82) {
        e.group.position.x += _steer.x * e.speed * dt;
        e.group.position.z += _steer.z * e.speed * dt;
        this.resolveEnemyCollisions(e);

        // Limb animation
        e.walkPhase += dt * e.speed * 2.3;
        const swing = Math.sin(e.walkPhase) * 0.55;
        e.leftArm.rotation.x = swing;
        e.rightArm.rotation.x = -swing;
        e.leftLeg.rotation.x = -swing * 0.85;
        e.rightLeg.rotation.x = swing * 0.85;
        e.leftElbow.rotation.x = -0.12 - Math.max(0, swing) * 0.28;
        e.rightElbow.rotation.x = -0.12 - Math.max(0, -swing) * 0.28;
        e.leftKnee.rotation.x = Math.max(0, swing) * 0.38;
        e.rightKnee.rotation.x = Math.max(0, -swing) * 0.38;
      } else {
        // Attack lunge animation
        e.leftArm.rotation.x = -1.1 + Math.sin(e.attackTimer * 8) * 0.4;
        e.rightArm.rotation.x = -1.1 - Math.sin(e.attackTimer * 8) * 0.4;
        e.leftElbow.rotation.x = -0.38;
        e.rightElbow.rotation.x = -0.38;
      }

      // Face player smoothly
      const targetAngle = Math.atan2(_toPlayer.x, _toPlayer.z);
      e.group.rotation.y = targetAngle;

      // Hit recoil scale feedback
      if (e.hitFlashTimer > 0) {
        e.group.scale.set(1.06, 0.96, 1.06);
      } else {
        e.group.scale.set(1, 1, 1);
      }

      // Attack player if within range
      if (dist <= e.spec.attackRange && e.attackTimer <= 0) {
        e.attackTimer = e.spec.attackCooldown;
        this.audio.playEnemySound('attack');
        onAttackPlayer(e.spec.damage);
      }
    }

    // Update pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt;
      p.group.rotation.y += dt * 2.2;
      p.group.position.y = p.position.y + Math.sin(p.life * 3.5) * 0.12;

      const dx = playerPos.x - p.position.x;
      const dz = playerPos.z - p.position.z;
      if (dx * dx + dz * dz < 1.65 * 1.65) {
        this.audio.playPickup();
        onPickup(p.kind);
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.life <= 0) {
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
      }
    }
  }

  private spawnEnemy(type: EnemyType, playerPos: THREE.Vector3): void {
    // Pick spawn point furthest or out of immediate face range
    const candidates = this.spawnPoints.filter(
      (sp) => sp.position.distanceTo(playerPos) > 13
    );
    const pool = candidates.length > 0 ? candidates : this.spawnPoints;
    const sp = pool[Math.floor(Math.random() * pool.length)];

    const spec = ENEMY_SPECS[type];
    const hpScale = 1 + (this.wave - 1) * 0.14;
    const speedScale = Math.min(1.45, 1 + (this.wave - 1) * 0.045);

    const id = `enemy_${this.nextId++}`;
    const built = this.buildEnemyMesh(type, id);
    const spawnX = THREE.MathUtils.clamp(
      sp.position.x + (Math.random() - 0.5) * 2.2,
      this.worldBounds.minX + spec.radius,
      this.worldBounds.maxX - spec.radius
    );
    const spawnZ = THREE.MathUtils.clamp(
      sp.position.z + (Math.random() - 0.5) * 2.2,
      this.worldBounds.minZ + spec.radius,
      this.worldBounds.maxZ - spec.radius
    );
    built.group.position.set(spawnX, this.getGroundHeight(spawnX, spawnZ), spawnZ);
    this.scene.add(built.group);

    this.enemies.push({
      id,
      spec,
      group: built.group,
      hitMeshes: built.hitMeshes,
      leftArm: built.leftArm,
      rightArm: built.rightArm,
      leftElbow: built.leftElbow,
      rightElbow: built.rightElbow,
      leftLeg: built.leftLeg,
      rightLeg: built.rightLeg,
      leftKnee: built.leftKnee,
      rightKnee: built.rightKnee,
      hitFlashMaterials: built.hitFlashMaterials,
      hitFlashStrength: 0.8,
      health: Math.round(spec.baseHealth * hpScale),
      maxHealth: Math.round(spec.baseHealth * hpScale),
      speed: spec.baseSpeed * speedScale,
      groundY: built.group.position.y,
      attackTimer: 0.4,
      hitFlashTimer: 0,
      dying: false,
      deathTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      growlTimer: 1 + Math.random() * 4,
    });
  }

  private spawnPickup(pos: THREE.Vector3, kind: 'medkit' | 'ammo'): void {
    const g = new THREE.Group();
    const mat = kind === 'medkit' ? this.medkitMat : this.ammoMat;
    const box = new THREE.Mesh(this.unitBoxGeo, mat);
    box.scale.set(0.58, 0.42, 0.58);
    g.add(box);

    const stripe = new THREE.Mesh(this.unitBoxGeo, this.trooperArmorMat);
    stripe.scale.set(0.62, 0.1, 0.16);
    g.add(stripe);

    const clampedX = THREE.MathUtils.clamp(pos.x, this.worldBounds.minX + 1, this.worldBounds.maxX - 1);
    const clampedZ = THREE.MathUtils.clamp(pos.z, this.worldBounds.minZ + 1, this.worldBounds.maxZ - 1);
    const pickupPosition = new THREE.Vector3(
      clampedX,
      this.getGroundHeight(clampedX, clampedZ) + 0.5,
      clampedZ
    );
    g.position.copy(pickupPosition);
    this.scene.add(g);

    this.pickups.push({
      id: `pickup_${this.nextId++}`,
      kind,
      group: g,
      position: pickupPosition,
      life: 24,
    });
  }

  private resolveEnemyCollisions(e: EnemyInstance): void {
    const r = e.spec.radius;
    for (const c of this.colliders) {
      const closestX = Math.max(c.minX, Math.min(e.group.position.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(e.group.position.z, c.maxZ));
      const dx = e.group.position.x - closestX;
      const dz = e.group.position.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.001) {
          const overlap = r - dist;
          e.group.position.x += (dx / dist) * overlap;
          e.group.position.z += (dz / dist) * overlap;
        }
      }
    }
    e.group.position.x = THREE.MathUtils.clamp(
      e.group.position.x,
      this.worldBounds.minX + r,
      this.worldBounds.maxX - r
    );
    e.group.position.z = THREE.MathUtils.clamp(
      e.group.position.z,
      this.worldBounds.minZ + r,
      this.worldBounds.maxZ - r
    );
    e.groundY = this.getGroundHeight(e.group.position.x, e.group.position.z);
    e.group.position.y = e.groundY;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.sharedGeos.push(g);
    return g;
  }

  private createModelGeometries(type: EnemyType): EnemyModelGeometries {
    const bodyWidth = type === 'brute' ? 0.96 : type === 'stalker' ? 0.68 : 0.82;
    const makePart = (
      geometry: THREE.BufferGeometry,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ): THREE.BufferGeometry => {
      const source = geometry.clone();
      const transform = new THREE.Object3D();
      transform.position.set(x, y, z);
      transform.rotation.set(rx, ry, rz);
      transform.scale.set(sx, sy, sz);
      transform.updateMatrix();
      source.applyMatrix4(transform.matrix);
      return source;
    };
    const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
      const normalizedParts = parts.map((part) => {
        const normalized = part.index ? part.toNonIndexed() : part;
        if (normalized !== part) part.dispose();
        for (const attribute of Object.keys(normalized.attributes)) {
          if (attribute !== 'position' && attribute !== 'normal') {
            normalized.deleteAttribute(attribute);
          }
        }
        if (!normalized.getAttribute('normal')) normalized.computeVertexNormals();
        return normalized;
      });
      const geometry = mergeGeometries(normalizedParts, false);
      for (const part of normalizedParts) part.dispose();
      if (!geometry) {
        throw new Error(`Failed to combine ${type} enemy geometry.`);
      }
      return this.trackGeo(geometry);
    };

    const bodyParts = [
      makePart(this.torsoGeo, 0, 1.13, -0.015, bodyWidth, 0.84, 0.62, -0.08),
      makePart(this.jointGeo, 0, 0.77, -0.01, 0.34, 0.25, 0.3),
      makePart(this.armorPlateGeo, 0, 1.18, 0.265, 0.78, 0.82, 0.72),
      makePart(this.armorGeo, -0.48, 1.45, 0, 0.34, 0.28, 0.34, 0, 0, 0.18),
      makePart(this.armorGeo, 0.52, 1.4, -0.03, 0.31, 0.25, 0.34, 0, 0, -0.24),
      makePart(this.headGeo, 0, 1.78, type === 'stalker' ? 0.13 : 0.04, 0.25, 0.31, 0.25),
      makePart(this.hoseGeo, -0.36, 1.34, -0.1, 1, 1, 1, 0.2, Math.PI / 2, -0.45),
      makePart(this.hoseGeo, 0.36, 1.34, -0.1, 1, 1, 1, 0.2, Math.PI / 2, 0.45),
    ];

    const clothParts = [
      makePart(this.unitBoxGeo, 0, 1.12, 0.025, bodyWidth * 1.04, 0.68, 0.68),
      makePart(this.unitBoxGeo, 0, 0.77, 0.025, bodyWidth * 1.08, 0.2, 0.66),
      makePart(this.unitBoxGeo, 0, 1.56, 0.02, 0.52, 0.14, 0.48),
      makePart(this.headGeo, 0, 1.79, -0.105, 0.31, 0.34, 0.3),
      makePart(this.unitBoxGeo, -0.18, 1.3, 0.34, 0.11, 0.36, 0.07, 0.12, 0, -0.12),
      makePart(this.unitBoxGeo, 0.18, 1.3, 0.34, 0.11, 0.36, 0.07, 0.12, 0, 0.12),
    ];

    const glowParts: THREE.BufferGeometry[] = [];
    if (type === 'stalker') {
      glowParts.push(
        makePart(this.jointGeo, -0.105, 1.81, 0.25, 0.045, 0.035, 0.03),
        makePart(this.jointGeo, 0.105, 1.81, 0.25, 0.045, 0.035, 0.03)
      );
    } else {
      glowParts.push(
        makePart(this.unitBoxGeo, 0, 1.78, 0.26, 0.32, 0.075, 0.035)
      );
    }
    for (let i = 0; i < 3; i++) {
      glowParts.push(
        makePart(this.unitBoxGeo, 0, (1.45 - i * 0.17), -0.32, 0.095, 0.075, 0.035)
      );
    }

    return {
      body: merge(bodyParts),
      cloth: merge(clothParts),
      glow: merge(glowParts),
      armUpper: merge([
        makePart(this.taperedLimbGeo, 0, -0.22, 0, 0.145, 0.46, 0.15),
      ]),
      armLower: merge([
        makePart(this.forearmGeo, 0, -0.18, 0.015, 0.12, 0.38, 0.12),
        makePart(this.jointGeo, 0, 0, 0, 0.135, 0.13, 0.14),
        makePart(this.jointGeo, 0, -0.39, 0.04, 0.13, 0.13, 0.13),
        ...[-1, 0, 1].map((finger) =>
          makePart(this.clawGeo, finger * 0.085, -0.42, 0.13, 0.72, 0.72, 0.72, Math.PI / 2, 0, finger * -0.2)
        ),
      ]),
      legUpper: merge([
        makePart(this.taperedLimbGeo, 0, -0.22, 0, 0.17, 0.46, 0.16),
      ]),
      legLower: merge([
        makePart(this.forearmGeo, 0, -0.19, 0, 0.13, 0.4, 0.13),
        makePart(this.jointGeo, 0, 0, 0, 0.14, 0.13, 0.14),
        makePart(this.unitBoxGeo, 0, -0.4, 0.08, 0.28, 0.12, 0.42),
      ]),
    };
  }

  private buildEnemyMesh(
    type: EnemyType,
    enemyId: string
  ): {
    group: THREE.Group;
    hitMeshes: THREE.Mesh[];
    leftArm: THREE.Object3D;
    rightArm: THREE.Object3D;
    leftElbow: THREE.Object3D;
    rightElbow: THREE.Object3D;
    leftLeg: THREE.Object3D;
    rightLeg: THREE.Object3D;
    leftKnee: THREE.Object3D;
    rightKnee: THREE.Object3D;
    hitFlashMaterials: THREE.MeshStandardMaterial[];
  } {
    const group = new THREE.Group();
    const hitMeshes: THREE.Mesh[] = [];

    const spec = ENEMY_SPECS[type];
    const scale = type === 'brute' ? 1.22 : type === 'stalker' ? 0.88 : 1.0;
    const model = this.modelGeometries[type];

    const bodyMat =
      type === 'stalker'
        ? this.stalkerSkinMat
        : type === 'brute'
        ? this.bruteArmorMat
        : this.trooperArmorMat;
    const clothMat =
      type === 'stalker'
        ? this.stalkerClothMat
        : type === 'brute'
        ? this.bruteClothMat
        : this.trooperClothMat;
    const limbMat =
      type === 'stalker'
        ? this.stalkerSkinMat
        : type === 'brute'
        ? this.bruteFleshMat
        : this.trooperFleshMat;
    const glowMat =
      type === 'stalker'
        ? this.stalkerEyeMat
        : type === 'brute'
        ? this.bruteCoreMat
        : this.trooperVisorMat;
    const bodyFlashMat = bodyMat.clone();
    const limbFlashMat = limbMat === bodyMat ? bodyFlashMat : limbMat.clone();
    const hitFlashMaterials = limbFlashMat === bodyFlashMat
      ? [bodyFlashMat]
      : [bodyFlashMat, limbFlashMat];
    bodyFlashMat.emissive.set(0x000000);
    limbFlashMat.emissive.set(0x000000);
    bodyFlashMat.emissiveIntensity = 0;
    limbFlashMat.emissiveIntensity = 0;

    const visuals = new THREE.Group();
    visuals.scale.setScalar(scale);
    group.add(visuals);
    visuals.add(
      new THREE.Mesh(model.body, bodyFlashMat),
      new THREE.Mesh(model.cloth, clothMat),
      new THREE.Mesh(model.glow, glowMat)
    );

    const buildLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.22, 0.82, 0);
      visuals.add(leg);
      leg.add(new THREE.Mesh(model.legUpper, limbFlashMat));

      const knee = new THREE.Group();
      knee.position.y = -0.46;
      leg.add(knee);
      knee.add(new THREE.Mesh(model.legLower, limbFlashMat));
      return { leg, knee };
    };

    const { leg: leftLeg, knee: leftKnee } = buildLeg(-1);
    const { leg: rightLeg, knee: rightKnee } = buildLeg(1);

    const buildArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.48, 1.37, 0.015);
      visuals.add(arm);
      arm.add(new THREE.Mesh(model.armUpper, limbFlashMat));

      const elbow = new THREE.Group();
      elbow.position.y = -0.45;
      arm.add(elbow);
      elbow.add(new THREE.Mesh(model.armLower, limbFlashMat));
      return { arm, elbow };
    };

    const { arm: leftArm, elbow: leftElbow } = buildArm(-1);
    const { arm: rightArm, elbow: rightElbow } = buildArm(1);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    shadow.scale.set(spec.radius * 1.9, spec.radius * 1.9, 1);
    group.add(shadow);

    // Fast invisible hitboxes (Body + Head) for crisp raycast hit registration
    const bodyHit = new THREE.Mesh(this.unitBoxGeo, this.hitBoxMat);
    bodyHit.scale.set(spec.radius * 2.1, spec.height * 0.72, spec.radius * 2.1);
    bodyHit.position.y = spec.height * 0.4;
    bodyHit.userData = { enemyId, isHead: false };
    group.add(bodyHit);
    hitMeshes.push(bodyHit);

    const headHit = new THREE.Mesh(this.unitBoxGeo, this.hitBoxMat);
    headHit.scale.set(0.55 * scale, 0.55 * scale, 0.55 * scale);
    headHit.position.set(0, 1.72 * scale, type === 'stalker' ? 0.18 : 0);
    headHit.userData = { enemyId, isHead: true };
    group.add(headHit);
    hitMeshes.push(headHit);

    return {
      group,
      hitMeshes,
      leftArm,
      rightArm,
      leftElbow,
      rightElbow,
      leftLeg,
      rightLeg,
      leftKnee,
      rightKnee,
      hitFlashMaterials,
    };
  }

  private removeEnemy(enemy: EnemyInstance): void {
    this.scene.remove(enemy.group);
    for (const material of enemy.hitFlashMaterials) {
      material.dispose();
    }
  }

  public dispose(): void {
    this.reset();
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    this.shadowTexture.dispose();
  }
}
