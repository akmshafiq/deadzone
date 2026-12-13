import { GameSettings, HUDState, MatchSummary, WeaponId } from './types';

const SETTINGS_STORAGE_KEY = 'deadzone_fps_settings_v1';
const BEST_SCORE_STORAGE_KEY = 'deadzone_fps_best_score_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.75,
  sfxVolume: 0.85,
  ambienceVolume: 0.45,
  muted: false,
  mouseSensitivity: 1.0,
  fov: 75,
  graphicsQuality: 'medium',
};

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      masterVolume: clampNumber(parsed.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume),
      sfxVolume: clampNumber(parsed.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
      ambienceVolume: clampNumber(parsed.ambienceVolume, 0, 1, DEFAULT_SETTINGS.ambienceVolume),
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      mouseSensitivity: clampNumber(parsed.mouseSensitivity, 0.2, 3.0, DEFAULT_SETTINGS.mouseSensitivity),
      fov: clampNumber(parsed.fov, 60, 100, DEFAULT_SETTINGS.fov),
      graphicsQuality:
        parsed.graphicsQuality === 'low' ||
        parsed.graphicsQuality === 'medium' ||
        parsed.graphicsQuality === 'high'
          ? parsed.graphicsQuality
          : DEFAULT_SETTINGS.graphicsQuality,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): boolean {
  const prev = loadBestScore();
  if (score > prev) {
    try {
      window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(Math.floor(score)));
    } catch {
      // Ignore storage restrictions
    }
    return true;
  }
  return false;
}

export function createInitialHUDState(bestScore: number): HUDState {
  const weapons: Record<WeaponId, { id: WeaponId; mag: number; reserve: number }> = {
    rifle: { id: 'rifle', mag: 30, reserve: 150 },
    shotgun: { id: 'shotgun', mag: 8, reserve: 40 },
    pistol: { id: 'pistol', mag: 12, reserve: 96 },
    knife: { id: 'knife', mag: 1, reserve: 0 },
  };
  return {
    phase: 'menu',
    pointerLocked: false,
    isAiming: false,
    health: 100,
    maxHealth: 100,
    stamina: 100,
    maxStamina: 100,
    score: 0,
    bestScore,
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
    wave: 1,
    enemiesRemaining: 0,
    waveBannerText: null,
    activeWeapon: 'rifle',
    weapons,
    isReloading: false,
    reloadProgress: 0,
    hitmarkerTimer: 0,
    hitmarkerKill: false,
    damageFlash: 0,
    pickupNotice: null,
  };
}

export function buildMatchSummary(
  hud: HUDState,
  durationSeconds: number,
  isNewBest: boolean
): MatchSummary {
  const accuracy =
    hud.shotsFired > 0 ? Math.min(100, Math.round((hud.shotsHit / hud.shotsFired) * 100)) : 0;
  return {
    score: hud.score,
    bestScore: Math.max(hud.bestScore, hud.score),
    isNewBest,
    wave: hud.wave,
    kills: hud.kills,
    accuracy,
    durationSeconds: Math.max(1, Math.round(durationSeconds)),
  };
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}
