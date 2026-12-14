import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AudioManager } from './AudioManager';
import { crazyGamesSDK } from './CrazyGamesSDK';
import { EnemyManager } from './EnemyAI';
import { buildFrostfallEnvironment, FrostfallEnvironment } from './FrostfallEnvironment';
import {
  buildMatchSummary,
  createInitialHUDState,
  loadBestScore,
  saveBestScore,
} from './GameState';
import { PlayerController } from './PlayerController';
import { GamePhase, GameSettings, HUDState, MatchSummary, WeaponId } from './types';
import { WeaponSystem } from './WeaponSystem';

export interface EngineCallbacks {
  onHUDUpdate: (hud: HUDState) => void;
  onGameOver: (summary: MatchSummary) => void;
  onContextLost: (lost: boolean) => void;
}

const CINEMATIC_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    contrast: { value: 1.04 },
    vignetteStrength: { value: 0.18 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float contrast;
    uniform float vignetteStrength;
    varying vec2 vUv;
    void main() {
      vec4 source = texture2D(tDiffuse, vUv);
      vec3 color = (source.rgb - 0.5) * contrast + 0.5;
      color *= vec3(1.02, 1.0, 0.98);
      float edge = smoothstep(0.35, 0.78, length(vUv - 0.5));
      color *= 1.0 - edge * vignetteStrength;
      gl_FragColor = vec4(color, source.a);
    }
  `,
};

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly environment: FrostfallEnvironment;
  private composer: EffectComposer | null = null;
  private readonly audio: AudioManager;
  private readonly player: PlayerController;
  private readonly weapons: WeaponSystem;
  private readonly enemies: EnemyManager;

  private settings: GameSettings;
  private phase: GamePhase = 'menu';
  private score = 0;
  private bestScore = loadBestScore();
  private shotsFired = 0;
  private shotsHit = 0;
  private matchStartTime = 0;
  private matchElapsed = 0;

  private waveBannerText: string | null = null;
  private waveBannerTimer = 0;
  private pickupNotice: string | null = null;
  private pickupNoticeTimer = 0;
  private hitmarkerTimer = 0;
  private hitmarkerKill = false;

  private frameId = 0;
  private lastTime = performance.now();
  private elapsedTime = 0;
  private hudSyncTimer = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;

    this.isSoftwareGl = GameEngine.detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, width / height, 0.1, 500);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.applyPixelRatio();
    this.renderer.setSize(width, height);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.environment = buildFrostfallEnvironment(
      this.scene,
      this.settings.graphicsQuality,
      this.isSoftwareGl,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.configurePostProcessing(this.settings.graphicsQuality);

    this.audio = new AudioManager(this.settings);
    this.player = new PlayerController(
      this.camera,
      this.renderer.domElement,
      this.environment.colliders,
      this.audio,
      this.settings,
      this.environment.playerSpawn,
      this.environment.getGroundHeight,
      this.environment.worldBounds,
      this.scene
    );
    this.weapons = new WeaponSystem(
      this.camera,
      this.scene,
      this.audio,
      this.settings.graphicsQuality,
      this.isSoftwareGl
    );
    this.enemies = new EnemyManager(
      this.scene,
      this.environment.spawnPoints,
      this.environment.colliders,
      this.audio,
      this.environment.getGroundHeight,
      this.environment.worldBounds
    );

    this.player.setLockCallbacks(
      () => {
        this.emitHUD();
      },
      () => {
        this.weapons.setTrigger(false);
        this.setAiming(false);
        if (this.phase === 'playing') {
          this.pauseGame();
        } else {
          this.emitHUD();
        }
      }
    );

    crazyGamesSDK.bindCallbacks({
      onMuteChange: (muted) => this.audio.setAdMute(muted),
      onForcePause: () => {
        if (this.phase === 'playing') {
          this.pauseGame();
        }
      },
    });
    void crazyGamesSDK.init();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.positionMenuCamera(0);
    this.emitHUD();
    this.startLoop();
  }

  private static detectSoftwareWebGL(): boolean {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  public startNewGame(): void {
    this.audio.init();
    this.audio.startAmbience();

    this.player.reset();
    this.weapons.reset();
    this.enemies.reset();

    this.score = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.matchStartTime = performance.now();
    this.matchElapsed = 0;
    this.hitmarkerTimer = 0;
    this.pickupNotice = null;
    this.pickupNoticeTimer = 0;

    this.waveBannerText = this.enemies.startWave(1);
    this.waveBannerTimer = 3.0;

    this.phase = 'playing';
    this.setAiming(false);
    this.player.requestLock();
    crazyGamesSDK.gameplayStart();
    this.emitHUD();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.init();
    this.audio.startAmbience();
    this.phase = 'playing';
    this.setAiming(false);
    this.lastTime = performance.now();
    this.player.requestLock();
    crazyGamesSDK.gameplayStart();
    this.emitHUD();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.weapons.setTrigger(false);
    this.setAiming(false);
    this.player.clearKeys();
    this.player.exitLock();
    crazyGamesSDK.gameplayStop();
    this.emitHUD();
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.weapons.setTrigger(false);
    this.setAiming(false);
    this.player.clearKeys();
    this.player.exitLock();
    this.enemies.reset();
    this.weapons.reset();
    this.audio.stopAmbience();
    crazyGamesSDK.gameplayStop();
    this.emitHUD();
  }

  public lockPointerFromCanvas(): void {
    if (this.phase === 'playing' && !this.player.isPointerLocked) {
      this.audio.init();
      this.player.requestLock();
    }
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.applySettings(next);
    this.player.applySettings(next);
    this.setAiming(false);
    this.applyPixelRatio();
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.graphicsQuality !== 'low';
    this.environment.setQuality(next.graphicsQuality, this.isSoftwareGl);
    this.configurePostProcessing(next.graphicsQuality);
    this.weapons.setQuality(next.graphicsQuality, this.isSoftwareGl);
  }

  public playMenuClick(): void {
    this.audio.playMenuClick();
  }

  public playMenuHover(): void {
    this.audio.playMenuHover();
  }

  public switchWeapon(id: WeaponId): void {
    if (this.phase !== 'playing') return;
    this.weapons.switchWeapon(id);
    this.player.setAiming(false);
    this.emitHUD();
  }

  private applyPixelRatio(): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxDpr =
      this.settings.graphicsQuality === 'low'
        ? 1
        : this.settings.graphicsQuality === 'medium'
        ? 1.5
        : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.weapons.setTrigger(false);
    this.setAiming(false);
    this.player.clearKeys();
    this.player.exitLock();
    this.audio.stopAmbience();
    crazyGamesSDK.gameplayStop();

    const isNewBest = saveBestScore(this.score);
    if (isNewBest) {
      this.bestScore = this.score;
      crazyGamesSDK.happytime();
    }

    const hud = this.buildHUD();
    this.callbacks.onHUDUpdate(hud);
    this.callbacks.onGameOver(buildMatchSummary(hud, this.matchElapsed, isNewBest));
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.step(dt);
      if (this.composer) {
        this.composer.render(dt);
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private step(dt: number): void {
    this.elapsedTime += dt;
    this.environment.update(this.elapsedTime);

    if (this.phase === 'menu') {
      this.positionMenuCamera(this.elapsedTime);
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    this.matchElapsed += dt;

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) {
        this.waveBannerText = null;
      }
    }

    if (this.pickupNoticeTimer > 0) {
      this.pickupNoticeTimer -= dt;
      if (this.pickupNoticeTimer <= 0) {
        this.pickupNotice = null;
      }
    }

    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    }

    this.player.update(dt);

    const enemyTargets = this.enemies.getRaycastHitTargets();
    const shotResult = this.weapons.update(
      dt,
      this.player.isMoving,
      this.player.isSprinting,
      this.environment.raycastTargets,
      enemyTargets,
      (enemyId, damage) => {
        return this.enemies.damageEnemy(enemyId, damage, (pts) => {
          this.score += pts;
        });
      },
      (kick) => this.player.addRecoil(kick)
    );

    if (shotResult.shotsFired > 0) {
      this.shotsFired += shotResult.shotsFired;
    }
    if (shotResult.shotsHit > 0) {
      this.shotsHit += shotResult.shotsHit;
    }
    if (shotResult.hitEnemy) {
      this.hitmarkerTimer = 0.14;
      this.hitmarkerKill = shotResult.killedEnemy;
    }

    this.enemies.update(
      dt,
      this.player.position,
      (dmg) => {
        const died = this.player.takeDamage(dmg);
        if (died) {
          this.triggerGameOver();
        }
      },
      (kind) => {
        if (kind === 'medkit') {
          const healed = this.player.heal(35);
          this.pickupNotice = healed > 0 ? `MEDKIT +${healed} HP` : 'MEDKIT COLLECTED (FULL HP)';
        } else {
          this.weapons.refillAmmoFraction(0.5);
          this.pickupNotice = 'AMMO RESUPPLY +50%';
        }
        this.pickupNoticeTimer = 2.2;
      },
      (banner) => {
        this.waveBannerText = banner;
        this.waveBannerTimer = 3.2;
        this.score += 250;
      }
    );

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.04) {
      this.hudSyncTimer = 0;
      this.emitHUD();
    }
  }

  private positionMenuCamera(t: number): void {
    if (Math.abs(this.camera.fov - this.settings.fov) > 0.05) {
      this.camera.fov = this.settings.fov;
      this.camera.updateProjectionMatrix();
    }
    const angle = t * 0.035;
    const radius = 78;
    const x = Math.sin(angle) * radius;
    const z = -Math.cos(angle) * radius;
    this.camera.position.set(x, this.environment.getGroundHeight(x, z) + 24, z);
    this.camera.lookAt(0, this.environment.getGroundHeight(0, 0) + 2, 0);
  }

  private buildHUD(): HUDState {
    const base = createInitialHUDState(this.bestScore);
    base.phase = this.phase;
    base.pointerLocked = this.player.isPointerLocked;
    base.health = Math.ceil(this.player.health);
    base.maxHealth = this.player.maxHealth;
    base.stamina = Math.round(this.player.stamina);
    base.maxStamina = this.player.maxStamina;
    base.score = this.score;
    base.bestScore = Math.max(this.bestScore, this.score);
    base.kills = this.enemies.totalKills;
    base.shotsFired = this.shotsFired;
    base.shotsHit = this.shotsHit;
    base.wave = this.enemies.wave;
    base.enemiesRemaining = this.enemies.getRemainingCount();
    base.waveBannerText = this.waveBannerText;
    base.activeWeapon = this.weapons.activeWeapon;
    base.isAiming = this.weapons.isAiming;
    base.weapons = {
      rifle: { ...this.weapons.weapons.rifle },
      shotgun: { ...this.weapons.weapons.shotgun },
      pistol: { ...this.weapons.weapons.pistol },
      knife: { ...this.weapons.weapons.knife },
    };
    base.isReloading = this.weapons.isReloading;
    base.reloadProgress = this.weapons.reloadProgress;
    base.hitmarkerTimer = this.hitmarkerTimer;
    base.hitmarkerKill = this.hitmarkerKill;
    base.damageFlash = this.player.damageFlash;
    base.pickupNotice = this.pickupNotice;
    return base;
  }

  private emitHUD(): void {
    this.callbacks.onHUDUpdate(this.buildHUD());
  }

  private readonly onResize = () => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyPixelRatio();
    this.renderer.setSize(w, h);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
  };

  private readonly onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (e.button === 2) {
      if (this.player.isPointerLocked) this.setAiming(true);
      return;
    }
    if (e.button !== 0) return;

    if (!this.player.isPointerLocked) {
      if (e.target === this.renderer.domElement) {
        this.player.requestLock();
      }
      return;
    }
    this.weapons.setTrigger(true);
  };

  private readonly onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.weapons.setTrigger(false);
    } else if (e.button === 2) {
      this.setAiming(false);
    }
  };

  private readonly onContextMenu = (e: MouseEvent) => {
    if (this.phase === 'playing') e.preventDefault();
  };

  private setAiming(aiming: boolean): void {
    const shouldAim =
      aiming && this.phase === 'playing' && this.weapons.activeWeapon === 'rifle' && this.player.isPointerLocked;
    this.weapons.setAiming(shouldAim);
    this.player.setAiming(shouldAim);
    this.emitHUD();
  }

  private readonly onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || !this.player.isPointerLocked) return;
    if (Math.abs(e.deltaY) < 4) return;
    this.weapons.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    this.player.setAiming(false);
    this.emitHUD();
  };

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (this.phase === 'playing') {
      if (e.code === 'Digit1') this.switchWeapon('rifle');
      else if (e.code === 'Digit2') this.switchWeapon('shotgun');
      else if (e.code === 'Digit3') this.switchWeapon('pistol');
      else if (e.code === 'Digit4') this.switchWeapon('knife');
      else if (e.code === 'KeyR') this.weapons.startReload();
      else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        this.pauseGame();
      }
    } else if (this.phase === 'paused') {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.resumeGame();
      }
    }
  };

  private readonly onVisibilityChange = () => {
    if (document.hidden && this.phase === 'playing') {
      this.pauseGame();
    }
  };

  private readonly onWindowBlur = () => {
    if (this.phase === 'playing') {
      this.pauseGame();
    }
  };

  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private readonly onContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private configurePostProcessing(quality: GameSettings['graphicsQuality']): void {
    if (this.composer) {
      for (const pass of this.composer.passes) pass.dispose();
      this.composer.dispose();
      this.composer = null;
    }
    if (this.isSoftwareGl || quality === 'low') return;

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.setSize(width, height);
    composer.addPass(new RenderPass(this.scene, this.camera));

    if (quality === 'high') {
      const ssaoPass = new SSAOPass(this.scene, this.camera, width, height);
      ssaoPass.kernelRadius = 8;
      ssaoPass.minDistance = 0.005;
      ssaoPass.maxDistance = 0.12;
      composer.addPass(ssaoPass);
    }

    composer.addPass(new ShaderPass(CINEMATIC_GRADE_SHADER));
    if (quality === 'high') {
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.18, 0.35, 0.86));
    }
    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('blur', this.onWindowBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('blur', this.onWindowBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    crazyGamesSDK.gameplayStop();
    this.player.dispose();
    this.weapons.dispose();
    this.enemies.dispose();
    this.environment.dispose();
    this.audio.dispose();
    if (this.composer) {
      for (const pass of this.composer.passes) pass.dispose();
      this.composer.dispose();
      this.composer = null;
    }

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
