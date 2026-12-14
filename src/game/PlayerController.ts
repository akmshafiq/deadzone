import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { AABBCollider, GameSettings, WorldBounds } from './types';

const PLAYER_EYE_HEIGHT = 1.72;
const PLAYER_RADIUS = 0.55;
const WALK_SPEED = 7.2;
const SPRINT_SPEED = 11.4;
const JUMP_SPEED = 6.4;
const GRAVITY = 18.5;
const MAX_WALKABLE_GRADE = 0.9;

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _cameraForward = new THREE.Vector3();

export class PlayerController {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly position = new THREE.Vector3();
  public readonly velocity = new THREE.Vector3();

  public health = 100;
  public readonly maxHealth = 100;
  public stamina = 100;
  public readonly maxStamina = 100;
  public isGrounded = true;
  public isMoving = false;
  public isSprinting = false;
  public isAiming = false;
  public isPointerLocked = false;
  public damageFlash = 0;

  private yaw = 0;
  private pitch = 0;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private screenShake = 0;
  private exhausted = false;

  private readonly keys: Record<string, boolean> = {};
  private readonly domElement: HTMLElement;
  private readonly colliders: AABBCollider[];
  private readonly playerSpawn: THREE.Vector3;
  private readonly getGroundHeight: (x: number, z: number) => number;
  private readonly worldBounds: WorldBounds;
  private readonly scene: THREE.Scene;
  private readonly audio: AudioManager;
  private readonly flashlight: THREE.SpotLight;
  private readonly flashlightTarget = new THREE.Object3D();
  private flashlightOn = true;
  private settings: GameSettings;

  private onUnlockCallback: (() => void) | null = null;
  private onLockCallback: (() => void) | null = null;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    colliders: AABBCollider[],
    audio: AudioManager,
    settings: GameSettings,
    playerSpawn: THREE.Vector3,
    getGroundHeight: (x: number, z: number) => number,
    worldBounds: WorldBounds,
    scene: THREE.Scene
  ) {
    this.camera = camera;
    this.camera.rotation.order = 'YXZ';
    this.domElement = domElement;
    this.colliders = colliders;
    this.audio = audio;
    this.settings = { ...settings };
    this.playerSpawn = playerSpawn.clone();
    this.getGroundHeight = getGroundHeight;
    this.worldBounds = { ...worldBounds };
    this.scene = scene;
    this.flashlight = new THREE.SpotLight(0xffe7c7, 0, 40, Math.PI / 7, 0.5, 1.5);
    this.flashlight.name = 'Player flashlight';
    this.flashlight.castShadow = false;
    this.flashlight.target = this.flashlightTarget;
    this.scene.add(this.flashlight, this.flashlightTarget);

    this.bindEvents();
    this.updateFlashlightQuality();
    this.reset();
  }

  public setLockCallbacks(onLock: () => void, onUnlock: () => void): void {
    this.onLockCallback = onLock;
    this.onUnlockCallback = onUnlock;
  }

  public applySettings(settings: GameSettings): void {
    this.settings = { ...settings };
    this.camera.fov = settings.fov;
    this.camera.updateProjectionMatrix();
    this.updateFlashlightQuality();
  }

  public setAiming(aiming: boolean): void {
    this.isAiming = aiming;
  }

  public reset(): void {
    this.position.set(
      this.playerSpawn.x,
      this.getGroundHeight(this.playerSpawn.x, this.playerSpawn.z) + PLAYER_EYE_HEIGHT,
      this.playerSpawn.z
    );
    this.velocity.set(0, 0, 0);
    this.yaw = Math.PI;
    this.pitch = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.isAiming = false;
    this.screenShake = 0;
    this.health = this.maxHealth;
    this.stamina = this.maxStamina;
    this.exhausted = false;
    this.isGrounded = true;
    this.damageFlash = 0;
    this.clearKeys();
    this.syncCamera(0);
  }

  public clearKeys(): void {
    for (const k of Object.keys(this.keys)) {
      this.keys[k] = false;
    }
  }

  public requestLock(): void {
    try {
      if (document.pointerLockElement !== this.domElement) {
        const maybePromise = this.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (maybePromise && typeof maybePromise.catch === 'function') {
          maybePromise.catch(() => {
            // Pointer lock can reject if not triggered by direct gesture; handled gracefully via pause overlay
          });
        }
      }
    } catch {
      // Ignore browser pointer lock exceptions
    }
  }

  public exitLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore
    }
  }

  public addRecoil(kick: number): void {
    this.recoilPitch += kick;
    this.recoilYaw += (Math.random() - 0.5) * kick * 0.45;
  }

  public takeDamage(amount: number): boolean {
    if (this.health <= 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.damageFlash = 1.0;
    this.screenShake = Math.min(0.18, this.screenShake + 0.08);
    this.audio.playPlayerDamage();
    return this.health <= 0;
  }

  public heal(amount: number): number {
    const prev = this.health;
    this.health = Math.min(this.maxHealth, this.health + amount);
    return Math.round(this.health - prev);
  }

  public update(dt: number): void {
    // Decay damage vignette & recoil
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.screenShake = Math.max(0, this.screenShake - dt * 0.65);

    const recoilDecay = Math.exp(-12 * dt);
    this.recoilPitch *= recoilDecay;
    this.recoilYaw *= recoilDecay;

    const moveZ = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
                  (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const moveX = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
                  (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    const wantsMove = moveX !== 0 || moveZ !== 0;
    const wantsSprint = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);

    if (wantsMove && wantsSprint && !this.exhausted && this.stamina > 0) {
      this.isSprinting = true;
      this.stamina = Math.max(0, this.stamina - dt * 26);
      if (this.stamina <= 0) {
        this.exhausted = true;
      }
    } else {
      this.isSprinting = false;
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 18);
      if (this.exhausted && this.stamina >= 25) {
        this.exhausted = false;
      }
    }

    const targetSpeed = this.isSprinting ? SPRINT_SPEED : WALK_SPEED;

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

    _moveDir.set(0, 0, 0);
    if (moveZ !== 0) _moveDir.addScaledVector(_forward, moveZ);
    if (moveX !== 0) _moveDir.addScaledVector(_right, moveX);
    if (_moveDir.lengthSq() > 0) _moveDir.normalize();

    const accel = this.isGrounded ? 15 : 6;
    const blend = 1 - Math.exp(-accel * dt);
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, _moveDir.x * targetSpeed, blend);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, _moveDir.z * targetSpeed, blend);

    // Jump & gravity
    if (this.keys['Space'] && this.isGrounded) {
      this.velocity.y = JUMP_SPEED;
      this.isGrounded = false;
    }
    if (!this.isGrounded) {
      this.velocity.y -= GRAVITY * dt;
    }

    // Integrate X then resolve collisions
    const previousX = this.position.x;
    const nextX = previousX + this.velocity.x * dt;
    if (
      !this.isGrounded ||
      this.canTraverseSlope(previousX, this.position.z, nextX, this.position.z)
    ) {
      this.position.x = nextX;
    } else {
      this.velocity.x = 0;
    }
    this.resolveCollisions('x');

    // Integrate Z then resolve collisions
    const previousZ = this.position.z;
    const nextZ = previousZ + this.velocity.z * dt;
    if (
      !this.isGrounded ||
      this.canTraverseSlope(this.position.x, previousZ, this.position.x, nextZ)
    ) {
      this.position.z = nextZ;
    } else {
      this.velocity.z = 0;
    }
    this.resolveCollisions('z');

    this.position.x = THREE.MathUtils.clamp(
      this.position.x,
      this.worldBounds.minX + PLAYER_RADIUS,
      this.worldBounds.maxX - PLAYER_RADIUS
    );
    this.position.z = THREE.MathUtils.clamp(
      this.position.z,
      this.worldBounds.minZ + PLAYER_RADIUS,
      this.worldBounds.maxZ - PLAYER_RADIUS
    );

    const groundEyeHeight = this.getGroundHeight(this.position.x, this.position.z) + PLAYER_EYE_HEIGHT;
    this.position.y += this.velocity.y * dt;
    if (this.position.y <= groundEyeHeight) {
      this.position.y = groundEyeHeight;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else if (this.isGrounded) {
      this.position.y = groundEyeHeight;
      this.velocity.y = 0;
    }

    const horizSpeedSq = this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z;
    this.isMoving = horizSpeedSq > 0.6;

    this.syncCamera(dt);
  }

  private canTraverseSlope(startX: number, startZ: number, endX: number, endZ: number): boolean {
    const distance = Math.hypot(endX - startX, endZ - startZ);
    if (distance < 0.0001) return true;
    const elevationChange = Math.abs(
      this.getGroundHeight(endX, endZ) - this.getGroundHeight(startX, startZ)
    );
    return elevationChange / distance <= MAX_WALKABLE_GRADE;
  }

  private resolveCollisions(axis: 'x' | 'z'): void {
    const px = this.position.x;
    const pz = this.position.z;
    const feetY = this.position.y - PLAYER_EYE_HEIGHT;

    for (const c of this.colliders) {
      if (feetY >= c.maxY - 0.1 || this.position.y <= c.minY) continue;

      const closestX = Math.max(c.minX, Math.min(px, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pz, c.maxZ));
      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = PLAYER_RADIUS - dist;
          this.position.x += (dx / dist) * overlap;
          this.position.z += (dz / dist) * overlap;
        } else {
          // Fallback push along movement axis
          if (axis === 'x') {
            this.position.x = px < (c.minX + c.maxX) / 2 ? c.minX - PLAYER_RADIUS : c.maxX + PLAYER_RADIUS;
          } else {
            this.position.z = pz < (c.minZ + c.maxZ) / 2 ? c.minZ - PLAYER_RADIUS : c.maxZ + PLAYER_RADIUS;
          }
        }
      }
    }
  }

  private syncCamera(dt: number): void {
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;

    this.camera.position.set(
      this.position.x + shakeX,
      this.position.y + shakeY,
      this.position.z
    );

    const clampedPitch = THREE.MathUtils.clamp(
      this.pitch + this.recoilPitch,
      -Math.PI / 2 + 0.06,
      Math.PI / 2 - 0.06
    );
    this.camera.rotation.set(clampedPitch, this.yaw + this.recoilYaw, 0, 'YXZ');
    this.syncFlashlight();

    // Subtle sprint FOV boost
    const targetFov = this.isAiming
      ? Math.max(38, this.settings.fov - 30)
      : this.isSprinting
      ? Math.min(110, this.settings.fov + 5)
      : this.settings.fov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-10 * (dt || 0.016)));
      this.camera.updateProjectionMatrix();
    }
  }

  private readonly onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (e.code === 'KeyF' && !e.repeat && this.isPointerLocked) {
      this.flashlightOn = !this.flashlightOn;
      this.updateFlashlightVisibility();
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private readonly onMouseMove = (e: MouseEvent) => {
    if (!this.isPointerLocked) return;
    const sens = 0.0021 * this.settings.mouseSensitivity;
    // Guard against huge pointer jump bugs on initial lock
    const mx = THREE.MathUtils.clamp(e.movementX, -220, 220);
    const my = THREE.MathUtils.clamp(e.movementY, -220, 220);

    this.yaw -= mx * sens;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - my * sens,
      -Math.PI / 2 + 0.06,
      Math.PI / 2 - 0.06
    );
  };

  private readonly onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.domElement;
    this.isPointerLocked = locked;
    this.updateFlashlightVisibility();
    if (locked) {
      this.onLockCallback?.();
    } else {
      this.clearKeys();
      this.onUnlockCallback?.();
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.scene.remove(this.flashlight, this.flashlightTarget);
    this.exitLock();
  }

  private updateFlashlightQuality(): void {
    const quality = this.settings.graphicsQuality;
    this.flashlight.intensity = quality === 'high' ? 72 : quality === 'medium' ? 50 : 30;
    this.flashlight.distance = quality === 'high' ? 48 : quality === 'medium' ? 36 : 26;
    this.updateFlashlightVisibility();
  }

  private updateFlashlightVisibility(): void {
    this.flashlight.visible = this.isPointerLocked && this.flashlightOn;
  }

  private syncFlashlight(): void {
    this.camera.getWorldDirection(_cameraForward);
    this.flashlight.position.copy(this.camera.position);
    this.flashlight.target.position
      .copy(this.camera.position)
      .addScaledVector(_cameraForward, this.flashlight.distance);
  }
}
