import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { GraphicsQuality, WeaponId, WeaponSpec, WeaponState } from './types';

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  rifle: {
    id: 'rifle',
    slot: 1,
    name: 'VX-47 Pulse Carbine',
    shortName: 'ASSAULT RIFLE',
    fireMode: 'auto',
    damage: 25,
    pellets: 1,
    spread: 0.014,
    fireRate: 9.5,
    reloadTime: 1.4,
    magSize: 30,
    maxReserve: 210,
    startingReserve: 150,
    range: 95,
    recoilKick: 0.022,
    headshotMultiplier: 1.6,
  },
  shotgun: {
    id: 'shotgun',
    slot: 2,
    name: 'M890 Breacher',
    shortName: 'SHOTGUN',
    fireMode: 'semi',
    damage: 16,
    pellets: 8,
    spread: 0.072,
    fireRate: 1.35,
    reloadTime: 1.75,
    magSize: 8,
    maxReserve: 64,
    startingReserve: 40,
    range: 42,
    recoilKick: 0.068,
    headshotMultiplier: 1.35,
  },
  pistol: {
    id: 'pistol',
    slot: 3,
    name: 'K-9 Tactical',
    shortName: 'PISTOL',
    fireMode: 'semi',
    damage: 34,
    pellets: 1,
    spread: 0.007,
    fireRate: 4.8,
    reloadTime: 1.05,
    magSize: 12,
    maxReserve: 144,
    startingReserve: 96,
    range: 80,
    recoilKick: 0.028,
    headshotMultiplier: 1.85,
  },
  knife: {
    id: 'knife',
    slot: 4,
    name: 'M-9 Field Knife',
    shortName: 'COMBAT KNIFE',
    fireMode: 'semi',
    damage: 58,
    pellets: 1,
    spread: 0,
    fireRate: 1.05,
    reloadTime: 0,
    magSize: 1,
    maxReserve: 0,
    startingReserve: 0,
    range: 2.4,
    recoilKick: 0.045,
    headshotMultiplier: 1.3,
    melee: true,
  },
};

interface ParticleItem {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface TracerItem {
  line: THREE.Line;
  life: number;
}

interface CasingItem {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rotation: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  life: number;
}

interface DecalItem {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  life: number;
  radius: number;
  active: boolean;
}

interface WeaponModel {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  mechanism: THREE.Object3D;
  reloadPart: THREE.Object3D;
}

interface WeaponMechanism {
  part: THREE.Object3D;
  partHomeZ: number;
  reloadPart: THREE.Object3D;
  reloadHomeY: number;
}

export interface ShotHitResult {
  shotsFired: number;
  shotsHit: number;
  hitEnemy: boolean;
  killedEnemy: boolean;
}

const MAX_PARTICLES = 36;
const MAX_TRACERS = 10;
const MAX_CASINGS = 24;
const MAX_DECALS = 32;

const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _hitNormal = new THREE.Vector3();
const _normalMatrix = new THREE.Matrix3();
const _effectTransform = new THREE.Object3D();
const _casingRight = new THREE.Vector3();
const _casingUp = new THREE.Vector3();
const _casingForward = new THREE.Vector3();
const _decalForward = new THREE.Vector3(0, 0, 1);
const _metalSparkColor = new THREE.Color(0xffc857);
const _concreteSparkColor = new THREE.Color(0xd0d8df);
const _bioSparkColor = new THREE.Color(0xff6b62);
const _decalMetalColor = new THREE.Color(0.13, 0.09, 0.055);
const _decalConcreteColor = new THREE.Color(0.21, 0.19, 0.16);

export class WeaponSystem {
  public activeWeapon: WeaponId = 'rifle';
  public weapons: Record<WeaponId, WeaponState>;
  public isReloading = false;
  public reloadProgress = 0;
  public isAiming = false;

  private reloadTimer = 0;
  private fireCooldown = 0;
  private triggerHeld = false;
  private semiReleased = true;
  private muzzleTimer = 0;
  private recoilOffsetZ = 0;
  private recoilRotX = 0;
  private switchAnim = 0;
  private bobTime = 0;
  private mechanismKick = 0;
  private aimBlend = 0;
  private meleeSwing = 0;
  private tracerCursor = 0;
  private particleCursor = 0;
  private casingCursor = 0;
  private decalCursor = 0;
  private activeParticleLimit = MAX_PARTICLES;
  private activeTracerLimit = MAX_TRACERS;
  private activeCasingLimit = MAX_CASINGS;
  private activeDecalLimit = MAX_DECALS;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly scene: THREE.Scene;
  private readonly audio: AudioManager;

  private readonly weaponRig = new THREE.Group();
  private readonly viewModels: Record<WeaponId, THREE.Group>;
  private readonly muzzleAnchors: Record<WeaponId, THREE.Object3D>;
  private readonly weaponMechanics: Record<WeaponId, WeaponMechanism>;
  private readonly muzzleFlashMesh: THREE.Mesh;
  private readonly muzzleLight: THREE.PointLight;

  private readonly raycaster = new THREE.Raycaster();
  private readonly particles: ParticleItem[] = [];
  private readonly tracers: TracerItem[] = [];
  private readonly casings: CasingItem[] = [];
  private readonly decals: DecalItem[] = [];
  private readonly raycastTargets: THREE.Object3D[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly sparkGeo: THREE.BoxGeometry;
  private readonly sparkMat: THREE.MeshBasicMaterial;
  private readonly particleInstances: THREE.InstancedMesh;
  private readonly casingInstances: THREE.InstancedMesh;
  private readonly decalInstances: THREE.InstancedMesh;
  private readonly decalMat: THREE.MeshBasicMaterial;
  private readonly casingBaseQuaternion = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(0, 0, Math.PI / 2)
  );

  constructor(
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    audio: AudioManager,
    quality: GraphicsQuality = 'high',
    isSoftwareGl = false
  ) {
    this.camera = camera;
    this.scene = scene;
    this.audio = audio;

    this.weapons = this.createInitialInventory();

    // Shared particle & flash materials
    this.sparkGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
    this.geometries.push(this.sparkGeo);
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.materials.push(this.sparkMat);
    this.particleInstances = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, MAX_PARTICLES);
    this.particleInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleInstances.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
      });
      _effectTransform.scale.setScalar(0);
      _effectTransform.updateMatrix();
      this.particleInstances.setMatrixAt(i, _effectTransform.matrix);
    }
    this.particleInstances.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleInstances);

    const casingGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.062, 6, 1);
    const casingMat = new THREE.MeshStandardMaterial({
      color: 0xc99742,
      metalness: 0.74,
      roughness: 0.34,
    });
    this.geometries.push(casingGeo);
    this.materials.push(casingMat);
    this.casingInstances = new THREE.InstancedMesh(casingGeo, casingMat, MAX_CASINGS);
    this.casingInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.casingInstances.frustumCulled = false;
    for (let i = 0; i < MAX_CASINGS; i++) {
      this.casings.push({
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        rotation: new THREE.Vector3(),
        angularVelocity: new THREE.Vector3(),
        life: 0,
      });
      _effectTransform.scale.setScalar(0);
      _effectTransform.updateMatrix();
      this.casingInstances.setMatrixAt(i, _effectTransform.matrix);
    }
    this.casingInstances.instanceMatrix.needsUpdate = true;
    this.scene.add(this.casingInstances);

    const decalGeo = new THREE.PlaneGeometry(0.2, 0.2);
    this.decalMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      toneMapped: false,
    });
    this.geometries.push(decalGeo);
    this.materials.push(this.decalMat);
    this.decalInstances = new THREE.InstancedMesh(decalGeo, this.decalMat, MAX_DECALS);
    this.decalInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.decalInstances.frustumCulled = false;
    for (let i = 0; i < MAX_DECALS; i++) {
      this.decals.push({
        position: new THREE.Vector3(),
        normal: new THREE.Vector3(0, 1, 0),
        life: 0,
        radius: 0,
        active: false,
      });
      _effectTransform.scale.setScalar(0);
      _effectTransform.updateMatrix();
      this.decalInstances.setMatrixAt(i, _effectTransform.matrix);
    }
    this.decalInstances.instanceMatrix.needsUpdate = true;
    this.scene.add(this.decalInstances);

    for (let i = 0; i < MAX_TRACERS; i++) {
      const positions = new Float32Array(6);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const material = new THREE.LineBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const line = new THREE.Line(geometry, material);
      line.visible = false;
      line.frustumCulled = false;
      this.geometries.push(geometry);
      this.materials.push(material);
      this.tracers.push({ line, life: 0 });
      this.scene.add(line);
    }

    // Muzzle flash star & dynamic flash light
    const flashGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.geometries.push(flashGeo);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
    });
    this.materials.push(flashMat);
    this.muzzleFlashMesh = new THREE.Mesh(flashGeo, flashMat);
    this.muzzleFlashMesh.visible = false;

    this.muzzleLight = new THREE.PointLight(0xfbbf24, 0, 9, 2);

    const rifleModel = this.buildRifleModel();
    const shotgunModel = this.buildShotgunModel();
    const pistolModel = this.buildPistolModel();
    const knifeModel = this.buildKnifeModel();

    this.viewModels = {
      rifle: rifleModel.group,
      shotgun: shotgunModel.group,
      pistol: pistolModel.group,
      knife: knifeModel.group,
    };
    this.muzzleAnchors = {
      rifle: rifleModel.muzzle,
      shotgun: shotgunModel.muzzle,
      pistol: pistolModel.muzzle,
      knife: knifeModel.muzzle,
    };
    this.weaponMechanics = {
      rifle: {
        part: rifleModel.mechanism,
        partHomeZ: rifleModel.mechanism.position.z,
        reloadPart: rifleModel.reloadPart,
        reloadHomeY: rifleModel.reloadPart.position.y,
      },
      shotgun: {
        part: shotgunModel.mechanism,
        partHomeZ: shotgunModel.mechanism.position.z,
        reloadPart: shotgunModel.reloadPart,
        reloadHomeY: shotgunModel.reloadPart.position.y,
      },
      pistol: {
        part: pistolModel.mechanism,
        partHomeZ: pistolModel.mechanism.position.z,
        reloadPart: pistolModel.reloadPart,
        reloadHomeY: pistolModel.reloadPart.position.y,
      },
      knife: {
        part: knifeModel.mechanism,
        partHomeZ: knifeModel.mechanism.position.z,
        reloadPart: knifeModel.reloadPart,
        reloadHomeY: knifeModel.reloadPart.position.y,
      },
    };

    this.weaponRig.add(rifleModel.group, shotgunModel.group, pistolModel.group, knifeModel.group);
    this.weaponRig.add(this.muzzleFlashMesh, this.muzzleLight);
    this.camera.add(this.weaponRig);
    this.scene.add(this.camera);

    this.syncActiveModelVisibility();
    this.setQuality(quality, isSoftwareGl);
  }

  private createInitialInventory(): Record<WeaponId, WeaponState> {
    return {
      rifle: { id: 'rifle', mag: WEAPON_SPECS.rifle.magSize, reserve: WEAPON_SPECS.rifle.startingReserve },
      shotgun: { id: 'shotgun', mag: WEAPON_SPECS.shotgun.magSize, reserve: WEAPON_SPECS.shotgun.startingReserve },
      pistol: { id: 'pistol', mag: WEAPON_SPECS.pistol.magSize, reserve: WEAPON_SPECS.pistol.startingReserve },
      knife: { id: 'knife', mag: WEAPON_SPECS.knife.magSize, reserve: 0 },
    };
  }

  public reset(): void {
    this.weapons = this.createInitialInventory();
    this.activeWeapon = 'rifle';
    this.isReloading = false;
    this.reloadProgress = 0;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.triggerHeld = false;
    this.semiReleased = true;
    this.recoilOffsetZ = 0;
    this.recoilRotX = 0;
    this.switchAnim = 0;
    this.mechanismKick = 0;
    this.aimBlend = 0;
    this.meleeSwing = 0;
    this.viewModels.knife.rotation.x = 0;
    this.isAiming = false;
    this.muzzleTimer = 0;
    this.muzzleFlashMesh.visible = false;
    this.muzzleLight.intensity = 0;
    for (const id of Object.keys(this.weaponMechanics) as WeaponId[]) {
      const mechanic = this.weaponMechanics[id];
      mechanic.part.position.z = mechanic.partHomeZ;
      mechanic.reloadPart.position.y = mechanic.reloadHomeY;
    }
    this.clearEffects();
    this.syncActiveModelVisibility();
  }

  public clearEffects(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].life = 0;
      _effectTransform.position.set(0, 0, 0);
      _effectTransform.scale.setScalar(0);
      _effectTransform.updateMatrix();
      this.particleInstances.setMatrixAt(i, _effectTransform.matrix);
    }
    this.particleInstances.instanceMatrix.needsUpdate = true;
    this.particleCursor = 0;

    for (const tracer of this.tracers) {
      tracer.life = 0;
      tracer.line.visible = false;
    }
    this.tracerCursor = 0;

    for (let i = 0; i < MAX_CASINGS; i++) {
      this.casings[i].life = 0;
      _effectTransform.position.set(0, 0, 0);
      _effectTransform.scale.setScalar(0);
      _effectTransform.updateMatrix();
      this.casingInstances.setMatrixAt(i, _effectTransform.matrix);
    }
    this.casingInstances.instanceMatrix.needsUpdate = true;
    this.casingCursor = 0;

    for (let i = 0; i < MAX_DECALS; i++) {
      this.decals[i].life = 0;
      this.decals[i].active = false;
      _effectTransform.position.set(0, 0, 0);
      _effectTransform.scale.setScalar(0);
      _effectTransform.updateMatrix();
      this.decalInstances.setMatrixAt(i, _effectTransform.matrix);
    }
    this.decalInstances.instanceMatrix.needsUpdate = true;
    this.decalCursor = 0;
  }

  public setQuality(quality: GraphicsQuality, isSoftwareGl: boolean): void {
    const level = isSoftwareGl ? 'low' : quality;
    this.activeParticleLimit = level === 'high' ? MAX_PARTICLES : level === 'medium' ? 24 : 12;
    this.activeTracerLimit = level === 'high' ? MAX_TRACERS : level === 'medium' ? 8 : 5;
    this.activeCasingLimit = level === 'high' ? MAX_CASINGS : level === 'medium' ? 16 : 8;
    this.activeDecalLimit = level === 'high' ? MAX_DECALS : level === 'medium' ? 20 : 10;
    this.clearEffects();
    this.particleInstances.count = this.activeParticleLimit;
    this.casingInstances.count = this.activeCasingLimit;
    this.decalInstances.count = this.activeDecalLimit;
  }

  public refillAmmoFraction(fraction: number): number {
    let addedTotal = 0;
    (Object.keys(this.weapons) as WeaponId[]).forEach((id) => {
      const spec = WEAPON_SPECS[id];
      const state = this.weapons[id];
      const amount = Math.max(spec.magSize, Math.round(spec.maxReserve * fraction));
      const before = state.reserve;
      state.reserve = Math.min(spec.maxReserve, state.reserve + amount);
      addedTotal += state.reserve - before;
    });
    return addedTotal;
  }

  public setTrigger(held: boolean): void {
    this.triggerHeld = held;
    if (!held) {
      this.semiReleased = true;
    }
  }

  public setAiming(aiming: boolean): void {
    this.isAiming = aiming && this.activeWeapon === 'rifle';
  }

  public switchWeapon(id: WeaponId): void {
    if (this.activeWeapon === id) return;
    this.activeWeapon = id;
    this.setAiming(false);
    this.isReloading = false;
    this.reloadTimer = 0;
    this.reloadProgress = 0;
    this.switchAnim = 1.0;
    this.fireCooldown = 0.16;
    this.audio.playMenuClick();
    this.syncActiveModelVisibility();
  }

  public cycleWeapon(direction: 1 | -1): void {
    const order: WeaponId[] = ['rifle', 'shotgun', 'pistol', 'knife'];
    const idx = order.indexOf(this.activeWeapon);
    const nextIdx = (idx + direction + order.length) % order.length;
    this.switchWeapon(order[nextIdx]);
  }

  public startReload(): void {
    if (this.isReloading) return;
    const spec = WEAPON_SPECS[this.activeWeapon];
    const state = this.weapons[this.activeWeapon];
    if (spec.melee || state.mag >= spec.magSize || state.reserve <= 0) return;

    this.isReloading = true;
    this.reloadTimer = 0;
    this.reloadProgress = 0;
    this.audio.playReload('start');
  }

  public update(
    dt: number,
    isMoving: boolean,
    isSprinting: boolean,
    envTargets: THREE.Object3D[],
    enemyTargets: THREE.Object3D[],
    onHitEnemy: (enemyId: string, damage: number, hitPoint: THREE.Vector3) => boolean,
    onPlayerRecoil: (kick: number) => void
  ): ShotHitResult {
    const result: ShotHitResult = {
      shotsFired: 0,
      shotsHit: 0,
      hitEnemy: false,
      killedEnemy: false,
    };

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    // Reload progression
    if (this.isReloading) {
      const spec = WEAPON_SPECS[this.activeWeapon];
      this.reloadTimer += dt;
      this.reloadProgress = Math.min(1, this.reloadTimer / spec.reloadTime);
      if (this.reloadTimer >= spec.reloadTime) {
        const state = this.weapons[this.activeWeapon];
        const needed = spec.magSize - state.mag;
        const transfer = Math.min(needed, state.reserve);
        state.mag += transfer;
        state.reserve -= transfer;
        this.isReloading = false;
        this.reloadProgress = 0;
        this.reloadTimer = 0;
        this.audio.playReload('finish');
      }
    }

    // Firing check
    const spec = WEAPON_SPECS[this.activeWeapon];
    const state = this.weapons[this.activeWeapon];
    const canAutoFire = spec.fireMode === 'auto' && this.triggerHeld;
    const canSemiFire = spec.fireMode === 'semi' && this.triggerHeld && this.semiReleased;

    if (spec.melee && !this.isReloading && canSemiFire && this.fireCooldown <= 0) {
      this.semiReleased = false;
      this.fireCooldown = 1 / spec.fireRate;
      this.meleeSwing = 1;
      this.audio.playKnifeAttack();
      onPlayerRecoil(spec.recoilKick);
      result.shotsFired = 1;
      this.raycastTargets.length = 0;
      this.raycastTargets.push(...enemyTargets, ...envTargets);
      _rayOrigin.copy(this.camera.position);
      _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.near = 0.2;
      this.raycaster.far = spec.range;
      const first = this.raycaster.intersectObjects(this.raycastTargets, false)[0];
      const enemyId = first?.object.userData?.enemyId as string | undefined;
      if (first && enemyId) {
        const isHead = Boolean(first.object.userData?.isHead);
        const damage = Math.round(spec.damage * (isHead ? spec.headshotMultiplier : 1));
        result.shotsHit = 1;
        result.hitEnemy = true;
        result.killedEnemy = onHitEnemy(enemyId, damage, first.point);
        this.spawnImpactParticles(first.point, true, false);
        this.audio.playHitmarker(result.killedEnemy);
      }
    } else if (!spec.melee && !this.isReloading && (canAutoFire || canSemiFire) && this.fireCooldown <= 0) {
      if (spec.fireMode === 'semi') {
        this.semiReleased = false;
      }

      if (state.mag > 0) {
        state.mag -= 1;
        this.fireCooldown = 1 / spec.fireRate;
        result.shotsFired = 1;

        this.audio.playGunshot(this.activeWeapon);
        onPlayerRecoil(spec.recoilKick);
        this.recoilOffsetZ = Math.min(0.12, this.recoilOffsetZ + 0.065);
        this.recoilRotX = Math.min(0.24, this.recoilRotX + 0.14);
        this.triggerMuzzleFlash();
        this.mechanismKick = 1;

        this.muzzleAnchors[this.activeWeapon].getWorldPosition(_muzzleWorld);
        this.spawnCasing(_muzzleWorld);
        this.raycastTargets.length = 0;
        this.raycastTargets.push(...enemyTargets, ...envTargets);
        let anyEnemyHit = false;
        let anyKill = false;

        for (let p = 0; p < spec.pellets; p++) {
          _rayOrigin.copy(this.camera.position);
          _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
          _rayDir.x += (Math.random() - 0.5) * spec.spread;
          _rayDir.y += (Math.random() - 0.5) * spec.spread;
          _rayDir.z += (Math.random() - 0.5) * spec.spread;
          _rayDir.normalize();

          this.raycaster.set(_rayOrigin, _rayDir);
          this.raycaster.near = 0.2;
          this.raycaster.far = spec.range;

          const hits = this.raycaster.intersectObjects(this.raycastTargets, false);
          if (hits.length > 0) {
            const first = hits[0];
            _hitPoint.copy(first.point);
            this.spawnTracer(_muzzleWorld, _hitPoint);

            const enemyId = first.object.userData?.enemyId as string | undefined;
            if (enemyId) {
              anyEnemyHit = true;
              const isHead = Boolean(first.object.userData?.isHead);
              const dmg = Math.round(spec.damage * (isHead ? spec.headshotMultiplier : 1));
              const killed = onHitEnemy(enemyId, dmg, _hitPoint);
              if (killed) anyKill = true;
              this.spawnImpactParticles(_hitPoint, true, false);
            } else {
              _hitNormal.set(0, 1, 0);
              if (first.face) {
                _hitNormal.copy(first.face.normal)
                  .applyMatrix3(_normalMatrix.getNormalMatrix(first.object.matrixWorld))
                  .normalize();
              }
              const isMetal = this.isMetalSurface(first.object);
              this.spawnImpactDecal(_hitPoint, _hitNormal, isMetal);
              this.spawnImpactParticles(_hitPoint, false, isMetal);
            }
          } else {
            _hitPoint.copy(_rayOrigin).addScaledVector(_rayDir, spec.range * 0.7);
            this.spawnTracer(_muzzleWorld, _hitPoint);
          }
        }

        if (anyEnemyHit) {
          result.shotsHit = 1;
          result.hitEnemy = true;
          result.killedEnemy = anyKill;
          this.audio.playHitmarker(anyKill);
        }

        // Auto-start reload if magazine reaches 0 and reserve exists
        if (state.mag === 0 && state.reserve > 0) {
          this.startReload();
        }
      } else {
        this.fireCooldown = 0.25;
        this.audio.playDryFire();
        if (state.reserve > 0) {
          this.startReload();
        }
      }
    }

    // Muzzle flash fade
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.muzzleFlashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // Animate weapon rig (walk bob, sprint tilt, recoil recovery, reload dip, switch anim)
    this.recoilOffsetZ = THREE.MathUtils.damp(this.recoilOffsetZ, 0, 14, dt);
    this.recoilRotX = THREE.MathUtils.damp(this.recoilRotX, 0, 14, dt);
    this.mechanismKick = THREE.MathUtils.damp(this.mechanismKick, 0, 28, dt);
    this.switchAnim = Math.max(0, this.switchAnim - dt * 4.5);
    this.aimBlend = THREE.MathUtils.damp(this.aimBlend, this.isAiming ? 1 : 0, 13, dt);
    this.meleeSwing = Math.max(0, this.meleeSwing - dt * 5);

    if (isMoving) {
      this.bobTime += dt * (isSprinting ? 13 : 8.5);
    } else {
      this.bobTime += dt * 1.6;
    }

    const bobAmpX = isMoving ? (isSprinting ? 0.018 : 0.01) : 0.002;
    const bobAmpY = isMoving ? (isSprinting ? 0.016 : 0.009) : 0.0025;
    const bobX = Math.cos(this.bobTime * 0.5) * bobAmpX;
    const bobY = Math.abs(Math.sin(this.bobTime)) * -bobAmpY;

    const reloadDip = this.isReloading ? Math.sin(this.reloadProgress * Math.PI) * 0.16 : 0;
    const reloadRoll = this.isReloading ? Math.sin(this.reloadProgress * Math.PI) * 0.45 : 0;
    const switchDip = this.switchAnim * 0.22;
    const sprintTilt = isSprinting && isMoving && !this.isReloading && !this.isAiming ? -0.22 : 0;
    const hipX = THREE.MathUtils.lerp(0.24, 0, this.aimBlend);
    const hipY = THREE.MathUtils.lerp(-0.23, -0.09, this.aimBlend);

    this.weaponRig.position.set(
      hipX + bobX * (1 - this.aimBlend),
      hipY + bobY * (1 - this.aimBlend) - reloadDip - switchDip,
      -0.42 + this.recoilOffsetZ
    );
    this.weaponRig.rotation.set(
      this.recoilRotX - reloadDip * 1.4,
      sprintTilt * 0.6,
      reloadRoll + sprintTilt
    );
    this.viewModels.knife.rotation.x =
      -Math.sin((1 - this.meleeSwing) * Math.PI) * 0.85;

    for (const id of Object.keys(this.weaponMechanics) as WeaponId[]) {
      if (id === 'knife') continue;
      const mechanic = this.weaponMechanics[id];
      const kickDistance = id === 'shotgun' ? 0.1 : 0.055;
      mechanic.part.position.z = mechanic.partHomeZ + this.mechanismKick * kickDistance;
      const reloadAmount = id === 'shotgun' ? 0.045 : 0.11;
      mechanic.reloadPart.position.y = mechanic.reloadHomeY - reloadDip / 0.16 * reloadAmount;
    }

    this.updateEffects(dt);
    return result;
  }

  private triggerMuzzleFlash(): void {
    const anchor = this.muzzleAnchors[this.activeWeapon];
    this.muzzleFlashMesh.position.copy(anchor.position);
    // Offset by viewmodel local position
    const vm = this.viewModels[this.activeWeapon];
    this.muzzleFlashMesh.position.add(vm.position);
    this.muzzleFlashMesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );
    const scale = this.activeWeapon === 'shotgun' ? 1.45 : 0.95;
    this.muzzleFlashMesh.scale.setScalar(scale * (0.85 + Math.random() * 0.35));
    this.muzzleFlashMesh.visible = true;

    this.muzzleLight.position.copy(this.muzzleFlashMesh.position);
    this.muzzleLight.intensity = this.activeWeapon === 'shotgun' ? 8 : 5;
    this.muzzleTimer = 0.045;
  }

  private spawnImpactParticles(point: THREE.Vector3, isEnemy: boolean, isMetal: boolean): void {
    const count = isEnemy ? 4 : isMetal ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const index = this.particleCursor++ % this.activeParticleLimit;
      const particle = this.particles[index];
      particle.position.copy(point);
      particle.velocity.set(
        (Math.random() - 0.5) * 4.5,
        1.2 + Math.random() * 3.5,
        (Math.random() - 0.5) * 4.5
      );
      particle.life = 0.28 + Math.random() * 0.14;
      particle.maxLife = particle.life;
      this.particleInstances.setColorAt(
        index,
        isEnemy ? _bioSparkColor : isMetal ? _metalSparkColor : _concreteSparkColor
      );
    }
    this.particleInstances.instanceColor!.needsUpdate = true;
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3): void {
    const tracer = this.tracers[this.tracerCursor++ % this.activeTracerLimit];
    const positions = (tracer.line.geometry.attributes.position as THREE.BufferAttribute);
    positions.setXYZ(0, start.x, start.y, start.z);
    positions.setXYZ(1, end.x, end.y, end.z);
    positions.needsUpdate = true;
    tracer.life = 0.055;
    tracer.line.visible = true;
    (tracer.line.material as THREE.LineBasicMaterial).opacity = 0.72;
  }

  private updateEffects(dt: number): void {
    for (let i = 0; i < this.activeParticleLimit; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        _effectTransform.position.set(0, 0, 0);
        _effectTransform.scale.setScalar(0);
        _effectTransform.updateMatrix();
        this.particleInstances.setMatrixAt(i, _effectTransform.matrix);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        _effectTransform.position.set(0, 0, 0);
        _effectTransform.scale.setScalar(0);
      } else {
        p.velocity.y -= 12 * dt;
        p.position.addScaledVector(p.velocity, dt);
        _effectTransform.position.copy(p.position);
        _effectTransform.scale.setScalar(Math.max(0.12, p.life / p.maxLife));
      }
      _effectTransform.updateMatrix();
      this.particleInstances.setMatrixAt(i, _effectTransform.matrix);
    }
    this.particleInstances.instanceMatrix.needsUpdate = true;

    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.line.visible = false;
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity = 0.72 * (t.life / 0.055);
      }
    }

    this.updateCasings(dt);
    this.updateDecals(dt);
  }

  private spawnCasing(origin: THREE.Vector3): void {
    const index = this.casingCursor++ % this.activeCasingLimit;
    const casing = this.casings[index];
    _casingRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    _casingUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    _casingForward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    casing.position.copy(origin)
      .addScaledVector(_casingRight, 0.06)
      .addScaledVector(_casingUp, -0.035);
    casing.velocity.copy(_casingRight).multiplyScalar(1.4 + Math.random() * 0.8)
      .addScaledVector(_casingUp, 0.75 + Math.random() * 0.55)
      .addScaledVector(_casingForward, (Math.random() - 0.5) * 0.65);
    casing.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    casing.angularVelocity.set(
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18
    );
    casing.life = 5.5;
  }

  private updateCasings(dt: number): void {
    for (let i = 0; i < this.activeCasingLimit; i++) {
      const casing = this.casings[i];
      if (casing.life <= 0) {
        _effectTransform.position.set(0, 0, 0);
        _effectTransform.scale.setScalar(0);
      } else {
        casing.life -= dt;
        if (casing.life <= 0) {
          _effectTransform.position.set(0, 0, 0);
          _effectTransform.scale.setScalar(0);
        } else {
          casing.velocity.y -= 9.8 * dt;
          casing.position.addScaledVector(casing.velocity, dt);
          casing.rotation.addScaledVector(casing.angularVelocity, dt);
          if (casing.position.y < 0.045) {
            casing.position.y = 0.045;
            casing.velocity.y = Math.abs(casing.velocity.y) * 0.22;
            casing.velocity.x *= 0.72;
            casing.velocity.z *= 0.72;
            casing.angularVelocity.multiplyScalar(0.94);
            if (casing.velocity.lengthSq() < 0.025) casing.velocity.set(0, 0, 0);
          }
          _effectTransform.position.copy(casing.position);
          _effectTransform.rotation.set(casing.rotation.x, casing.rotation.y, casing.rotation.z);
          _effectTransform.quaternion.multiply(this.casingBaseQuaternion);
          _effectTransform.scale.setScalar(0.82);
        }
      }
      _effectTransform.updateMatrix();
      this.casingInstances.setMatrixAt(i, _effectTransform.matrix);
    }
    this.casingInstances.instanceMatrix.needsUpdate = true;
  }

  private spawnImpactDecal(point: THREE.Vector3, normal: THREE.Vector3, isMetal: boolean): void {
    const index = this.decalCursor++ % this.activeDecalLimit;
    const decal = this.decals[index];
    decal.position.copy(point);
    decal.normal.copy(normal).normalize();
    decal.life = 18 + Math.random() * 8;
    decal.radius = isMetal ? 0.09 + Math.random() * 0.035 : 0.12 + Math.random() * 0.045;
    decal.active = true;
    this.decalInstances.setColorAt(index, isMetal ? _decalMetalColor : _decalConcreteColor);
    this.decalInstances.instanceColor!.needsUpdate = true;
  }

  private updateDecals(dt: number): void {
    for (let i = 0; i < this.activeDecalLimit; i++) {
      const decal = this.decals[i];
      if (decal.active) {
        decal.life -= dt;
        if (decal.life <= 0) decal.active = false;
      }
      if (!decal.active) {
        _effectTransform.position.set(0, 0, 0);
        _effectTransform.scale.setScalar(0);
      } else {
        _effectTransform.position.copy(decal.position).addScaledVector(decal.normal, 0.008);
        _effectTransform.quaternion.setFromUnitVectors(_decalForward, decal.normal);
        _effectTransform.rotateZ((i * 2.399) % (Math.PI * 2));
        const fade = Math.min(1, decal.life / 3);
        _effectTransform.scale.set(decal.radius * fade, decal.radius * fade, 1);
      }
      _effectTransform.updateMatrix();
      this.decalInstances.setMatrixAt(i, _effectTransform.matrix);
    }
    this.decalInstances.instanceMatrix.needsUpdate = true;
  }

  private isMetalSurface(object: THREE.Object3D): boolean {
    const surfaceType = object.userData?.surfaceType as string | undefined;
    if (surfaceType) return surfaceType === 'metal';
    const material = (object as THREE.Mesh).material;
    if (Array.isArray(material)) {
      return material.some((item) => item instanceof THREE.MeshStandardMaterial && item.metalness > 0.48);
    }
    return material instanceof THREE.MeshStandardMaterial && material.metalness > 0.48;
  }

  private syncActiveModelVisibility(): void {
    (Object.keys(this.viewModels) as WeaponId[]).forEach((id) => {
      this.viewModels[id].visible = id === this.activeWeapon;
    });
  }

  private track<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildRifleModel(): WeaponModel {
    const g = new THREE.Group();
    const gunMetal = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.35, metalness: 0.85 }));
    const polymer = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.78, metalness: 0.15 }));
    const scopeGlass = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x67d9ff,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    const receiver = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.068, 0.095, 0.36)), polymer);
    g.add(receiver);

    const upperRail = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.052, 0.025, 0.34)), gunMetal);
    upperRail.position.set(0, 0.058, -0.01);
    g.add(upperRail);

    const barrel = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.014, 0.016, 0.34, 10)), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.32);
    g.add(barrel);

    const shroud = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.055, 0.065, 0.22)), gunMetal);
    shroud.position.set(0, 0.015, -0.25);
    g.add(shroud);

    const mag = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.04, 0.15, 0.072)), gunMetal);
    mag.position.set(0, -0.1, -0.04);
    mag.rotation.x = 0.18;
    g.add(mag);

    const bolt = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.018, 0.025, 0.07)), gunMetal);
    bolt.position.set(0.039, 0.035, -0.07);
    g.add(bolt);

    const grip = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.042, 0.11, 0.055)), polymer);
    grip.position.set(0, -0.085, 0.11);
    grip.rotation.x = -0.24;
    g.add(grip);

    const scopeTube = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.034, 0.034, 0.17, 12, 1, true)),
      gunMetal
    );
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.099, 0.02);
    g.add(scopeTube);

    const scopeRingGeometry = this.track(new THREE.TorusGeometry(0.036, 0.006, 6, 12));
    for (const z of [-0.067, 0.107]) {
      const ring = new THREE.Mesh(scopeRingGeometry, gunMetal);
      ring.position.set(0, 0.099, z);
      g.add(ring);
    }

    for (const z of [-0.067, 0.107]) {
      const lens = new THREE.Mesh(
        this.track(new THREE.CircleGeometry(0.031, 12)),
        scopeGlass
      );
      lens.position.set(0, 0.099, z);
      g.add(lens);
    }

    const scopeMount = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.06, 0.026, 0.045)), gunMetal);
    scopeMount.position.set(0, 0.071, 0.02);
    g.add(scopeMount);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.02, -0.5);
    g.add(muzzle);

    return { group: g, muzzle, mechanism: bolt, reloadPart: mag };
  }

  private buildShotgunModel(): WeaponModel {
    const g = new THREE.Group();
    const steel = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2d3239, roughness: 0.38, metalness: 0.85 }));
    const gripMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.78, metalness: 0.08 }));
    const shellAccent = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55, metalness: 0.1 }));

    const receiver = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.072, 0.09, 0.28)), steel);
    g.add(receiver);

    const barrel = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.019, 0.02, 0.44, 10)), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, -0.34);
    g.add(barrel);

    const magTube = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.016, 0.016, 0.38, 10)), steel);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, -0.015, -0.31);
    g.add(magTube);

    const pump = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.062, 0.058, 0.17)), gripMat);
    pump.position.set(0, -0.02, -0.25);
    g.add(pump);

    const stock = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.056, 0.085, 0.22)), gripMat);
    stock.position.set(0, -0.03, 0.21);
    stock.rotation.x = 0.12;
    g.add(stock);

    const sideSaddle = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.014, 0.042, 0.12)), shellAccent);
    sideSaddle.position.set(-0.04, 0.0, 0.01);
    g.add(sideSaddle);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.025, -0.57);
    g.add(muzzle);

    return { group: g, muzzle, mechanism: pump, reloadPart: sideSaddle };
  }

  private buildPistolModel(): WeaponModel {
    const g = new THREE.Group();
    const slideMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x333942, roughness: 0.3, metalness: 0.9 }));
    const frameMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.8, metalness: 0.15 }));
    const sightGlow = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.8 }));

    const slide = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.044, 0.048, 0.25)), slideMat);
    slide.position.set(0, 0.02, -0.04);
    g.add(slide);

    const frame = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.042, 0.034, 0.22)), frameMat);
    frame.position.set(0, -0.016, -0.02);
    g.add(frame);

    const grip = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.04, 0.12, 0.058)), frameMat);
    grip.position.set(0, -0.08, 0.055);
    grip.rotation.x = -0.22;
    g.add(grip);

    const magazine = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.031, 0.08, 0.044)), slideMat);
    magazine.position.set(0, -0.105, 0.07);
    magazine.rotation.x = -0.22;
    g.add(magazine);

    const barrel = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 8)), slideMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.18);
    g.add(barrel);

    const sight = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.018, 0.01, 0.012)), sightGlow);
    sight.position.set(0, 0.048, 0.07);
    g.add(sight);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.02, -0.22);
    g.add(muzzle);

    return { group: g, muzzle, mechanism: slide, reloadPart: magazine };
  }

  private buildKnifeModel(): WeaponModel {
    const group = new THREE.Group();
    const steel = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc5d0d5,
        roughness: 0.24,
        metalness: 0.88,
      })
    );
    const darkSteel = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x323941,
        roughness: 0.48,
        metalness: 0.7,
      })
    );
    const gripMaterial = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x202923,
        roughness: 0.86,
        metalness: 0.05,
      })
    );

    const handle = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.052, 0.045, 0.19)),
      gripMaterial
    );
    handle.position.z = 0.12;
    group.add(handle);

    const guard = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.14, 0.025, 0.045)),
      darkSteel
    );
    guard.position.set(0, 0.008, 0.005);
    group.add(guard);

    const blade = new THREE.Mesh(
      this.track(new THREE.ConeGeometry(0.044, 0.34, 4)),
      steel
    );
    blade.rotation.x = -Math.PI / 2;
    blade.position.z = -0.19;
    group.add(blade);

    const pommel = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.032, 6, 5)),
      darkSteel
    );
    pommel.position.z = 0.235;
    group.add(pommel);

    const muzzle = new THREE.Object3D();
    muzzle.position.z = -0.36;
    group.add(muzzle);
    return { group, muzzle, mechanism: guard, reloadPart: handle };
  }

  public dispose(): void {
    this.clearEffects();
    this.camera.remove(this.weaponRig);
    this.scene.remove(this.particleInstances, this.casingInstances, this.decalInstances);
    for (const tracer of this.tracers) {
      this.scene.remove(tracer.line);
    }
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
