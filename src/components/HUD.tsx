import React from 'react';
import { Volume2, VolumeX, Pause } from 'lucide-react';
import { HUDState, WeaponId } from '../game/types';
import { WEAPON_SPECS } from '../game/WeaponSystem';

interface HUDProps {
  hud: HUDState;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onLockPointer: () => void;
}

const WEAPON_ORDER: WeaponId[] = ['rifle', 'shotgun', 'pistol', 'knife'];

export const HUD: React.FC<HUDProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onLockPointer,
}) => {
  const activeSpec = WEAPON_SPECS[hud.activeWeapon];
  const activeAmmo = hud.weapons[hud.activeWeapon];
  const healthPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const staminaPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const lowHealth = hud.health <= 30;
  const lowAmmo = !activeSpec.melee && activeAmmo.mag <= Math.ceil(activeSpec.magSize * 0.25);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5">
      {/* Red Damage Vignette */}
      {hud.damageFlash > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            opacity: hud.damageFlash * 0.65,
            background:
              'radial-gradient(circle at center, transparent 42%, rgba(220, 38, 38, 0.85) 100%)',
          }}
        />
      )}

      {/* Top Row: Wave Info & Score/Kills */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Wave & Threats */}
        <div className="bg-zinc-950/85 border border-zinc-800 rounded-md px-4 py-2.5 min-w-[190px]">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-xs font-semibold tracking-wider text-amber-400">
              WAVE {hud.wave}
            </span>
            <span className="text-xs text-zinc-400 tabular-nums">
              Hostiles: <strong className="text-zinc-100">{hud.enemiesRemaining}</strong>
            </span>
          </div>
        </div>

        {/* Top-Center: Wave Banner or Pickup Notice */}
        <div className="flex flex-col items-center gap-2">
          {hud.waveBannerText && (
            <div className="bg-zinc-950/90 border border-amber-500/60 rounded-md px-6 py-2 text-center">
              <div className="text-sm font-bold tracking-widest text-amber-400">
                {hud.waveBannerText}
              </div>
            </div>
          )}
          {hud.pickupNotice && (
            <div className="bg-zinc-950/90 border border-emerald-500/60 rounded-md px-4 py-1.5 text-xs font-semibold tracking-wide text-emerald-400">
              {hud.pickupNotice}
            </div>
          )}
        </div>

        {/* Top-Right: Score, Kills, Quick Controls */}
        <div className="flex items-center gap-2">
          <div className="bg-zinc-950/85 border border-zinc-800 rounded-md px-4 py-2 flex items-center gap-5 tabular-nums">
            <div>
              <div className="text-[11px] text-zinc-400">Score</div>
              <div className="text-base font-bold text-zinc-100 leading-tight">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="h-6 w-px bg-zinc-800" />
            <div>
              <div className="text-[11px] text-zinc-400">Kills</div>
              <div className="text-base font-bold text-amber-400 leading-tight">
                {hud.kills}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="pointer-events-auto h-11 w-11 flex items-center justify-center rounded-md bg-zinc-950/85 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-600 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            title="Pause (ESC)"
            className="pointer-events-auto h-11 w-11 flex items-center justify-center rounded-md bg-zinc-950/85 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-600 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Crosshair + Hitmarker + Pointer Lock Prompt */}
      {hud.isAiming && hud.activeWeapon === 'rifle' && (
        <div
          className="pointer-events-none fixed inset-0 z-[1]"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle at center, transparent 0 34%, rgba(0, 0, 0, 0.94) 41% 100%)',
          }}
        >
          <div className="absolute left-1/2 top-1/2 h-[min(68vmin,720px)] w-[min(68vmin,720px)] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-zinc-950/90 shadow-[0_0_0_2px_rgba(210,230,235,0.5)]" />
          <div className="absolute left-1/2 top-1/2 h-16 w-px -translate-x-1/2 -translate-y-1/2 bg-red-400/80" />
          <div className="absolute left-1/2 top-1/2 h-px w-16 -translate-x-1/2 -translate-y-1/2 bg-red-400/80" />
        </div>
      )}
      <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
        <div className="relative w-12 h-12 flex items-center justify-center">
          {/* Dynamic Reticle */}
          <div className="w-1 h-1 rounded-full bg-zinc-100" />
          <div className="absolute top-2.5 w-0.5 h-2 bg-zinc-100/90" />
          <div className="absolute bottom-2.5 w-0.5 h-2 bg-zinc-100/90" />
          <div className="absolute left-2.5 h-0.5 w-2 bg-zinc-100/90" />
          <div className="absolute right-2.5 h-0.5 w-2 bg-zinc-100/90" />

          {/* Hitmarker X */}
          {hud.hitmarkerTimer > 0 && (
            <svg
              viewBox="0 0 32 32"
              className={`absolute inset-0 w-full h-full ${
                hud.hitmarkerKill ? 'text-red-500' : 'text-amber-300'
              }`}
            >
              <line x1="7" y1="7" x2="12" y2="12" stroke="currentColor" strokeWidth="2.4" />
              <line x1="25" y1="7" x2="20" y2="12" stroke="currentColor" strokeWidth="2.4" />
              <line x1="7" y1="25" x2="12" y2="20" stroke="currentColor" strokeWidth="2.4" />
              <line x1="25" y1="25" x2="20" y2="20" stroke="currentColor" strokeWidth="2.4" />
            </svg>
          )}
        </div>

        {/* Reload Progress Indicator */}
        {hud.isReloading && (
          <div className="absolute mt-24 w-36 bg-zinc-950/90 border border-zinc-700 rounded-md px-3 py-1.5">
            <div className="text-[11px] font-medium text-amber-400 text-center mb-1">
              Reloading...
            </div>
            <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Pointer Lock Prompt if unlocked during active play */}
        {!hud.pointerLocked && hud.phase === 'playing' && (
          <button
            type="button"
            onClick={onLockPointer}
            className="pointer-events-auto absolute mt-44 bg-zinc-950/95 border border-amber-500/70 rounded-md px-5 py-2.5 text-sm font-semibold text-zinc-100 hover:bg-zinc-900 cursor-pointer"
          >
            Click here to lock mouse &amp; aim
          </button>
        )}
      </div>

      {/* Bottom Row: Health/Stamina & Weapon/Ammo */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Health & Stamina */}
        <div className="bg-zinc-950/85 border border-zinc-800 rounded-md px-4 py-3 w-72">
          <div className="flex items-baseline justify-between mb-1.5">
            <span className="text-xs font-medium text-zinc-400">Integrity</span>
            <span
              className={`text-xl font-bold tabular-nums ${
                lowHealth ? 'text-red-400' : 'text-zinc-100'
              }`}
            >
              {hud.health}
              <span className="text-xs font-normal text-zinc-500"> / {hud.maxHealth}</span>
            </span>
          </div>
          <div className="w-full h-2.5 bg-zinc-800 rounded-sm overflow-hidden mb-2.5">
            <div
              className={`h-full transition-all duration-100 ${
                lowHealth ? 'bg-red-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${healthPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
            <span>Stamina (Shift)</span>
            <span className="tabular-nums">{hud.stamina}%</span>
          </div>
          <div className="w-full h-1.5 bg-zinc-800 rounded-sm overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-75"
              style={{ width: `${staminaPct}%` }}
            />
          </div>
        </div>

        {/* Bottom-Right: Weapon Selector & Ammo */}
        <div className="bg-zinc-950/85 border border-zinc-800 rounded-md px-4 py-3 min-w-[310px]">
          <div className="flex items-baseline justify-between gap-4 mb-2">
            <div>
              <div className="text-xs font-semibold text-amber-400">{activeSpec.shortName}</div>
              <div className="text-xs text-zinc-400">{activeSpec.name}</div>
            </div>
            <div className="text-right tabular-nums">
              <span
                className={`text-2xl font-bold ${
                  lowAmmo ? 'text-red-400' : 'text-zinc-100'
                }`}
              >
                {activeSpec.melee ? '∞' : activeAmmo.mag}
              </span>
              {!activeSpec.melee && (
                <span className="text-sm text-zinc-400"> / {activeAmmo.reserve}</span>
              )}
            </div>
          </div>

          {/* Weapon Slots */}
          <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-zinc-800">
            {WEAPON_ORDER.map((id) => {
              const spec = WEAPON_SPECS[id];
              const st = hud.weapons[id];
              const active = id === hud.activeWeapon;
              return (
                <div
                  key={id}
                  className={`px-2 py-1 rounded text-[11px] tabular-nums border ${
                    active
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                      : 'bg-zinc-900/70 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div className="font-semibold">
                    [{spec.slot}] {id === 'knife' ? 'KNIFE' : id.toUpperCase()}
                  </div>
                  <div className="text-[10px] opacity-80">
                    {spec.melee ? 'MELEE' : `${st.mag}/${st.reserve}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
