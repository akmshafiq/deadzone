import React from 'react';
import { Play, Settings, BookOpen, Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';

interface MainMenuProps {
  bestScore: number;
  muted: boolean;
  isFullscreen: boolean;
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenInstructions: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onHover: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  bestScore,
  muted,
  isFullscreen,
  onPlay,
  onOpenSettings,
  onOpenInstructions,
  onToggleMute,
  onToggleFullscreen,
  onHover,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/75 p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        {/* Left: Title & Actions */}
        <div className="md:col-span-7 bg-zinc-950/92 border border-zinc-800 rounded-lg p-8">
          <div className="text-xs font-semibold tracking-widest text-amber-400 uppercase mb-2">
            Frostfall · Northern Quarantine Zone
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-zinc-100 leading-none mb-4">
            DEADZONE
            <span className="block text-xl md:text-2xl font-bold text-zinc-400 mt-1.5 tracking-wide">
              FPS SURVIVAL
            </span>
          </h1>
          <p className="text-sm text-zinc-300 leading-relaxed mb-6">
            Deploy into a snowbound quarantine zone overrun by hostile bio-creatures. Hold your
            position, manage your ammunition, and survive escalating waves.
          </p>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onPlay}
              onMouseEnter={onHover}
              className="w-full h-12 flex items-center justify-center gap-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-base transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              Deploy at South Gate
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onOpenSettings}
                onMouseEnter={onHover}
                className="h-11 flex items-center justify-center gap-2 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-4 h-4 text-zinc-400" />
                Settings
              </button>

              <button
                type="button"
                onClick={onOpenInstructions}
                onMouseEnter={onHover}
                className="h-11 flex items-center justify-center gap-2 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-zinc-400" />
                Instructions
              </button>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
            <div className="tabular-nums">
              Personal Best Score:{' '}
              <strong className="text-zinc-100">{bestScore.toLocaleString()}</strong>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                className="h-9 px-3 flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:border-zinc-600 text-zinc-200 cursor-pointer"
              >
                {muted ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-red-400" /> Muted
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> Audio On
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="h-9 px-3 flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 hover:border-zinc-600 text-zinc-200 cursor-pointer"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" /> Exit
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Pre-Deployment Pointer Lock & Controls Card */}
        <div className="md:col-span-5 bg-zinc-950/92 border border-zinc-800 rounded-lg p-6">
          <h2 className="text-sm font-bold text-zinc-100 uppercase tracking-wider mb-3">
            Controls &amp; Aim Lock Notice
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed mb-4">
            Clicking <strong className="text-zinc-200">Deploy at South Gate</strong> locks your
            mouse cursor for 360-degree first-person aiming. Press{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 font-mono text-[11px]">
              ESC
            </kbd>{' '}
            at any time to unlock the cursor and pause.
          </p>

          <div className="space-y-2 text-xs border-t border-zinc-800 pt-4">
            <div className="flex justify-between">
              <span className="text-zinc-400">Move</span>
              <span className="font-mono text-zinc-200">W A S D</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Aim &amp; Shoot</span>
              <span className="font-mono text-zinc-200">Mouse + Left Click</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Sprint / Jump</span>
              <span className="font-mono text-zinc-200">Shift / Space</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Reload</span>
              <span className="font-mono text-zinc-200">R</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Switch Weapons</span>
              <span className="font-mono text-zinc-200">1 · 2 · 3 / Wheel</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Pause</span>
              <span className="font-mono text-zinc-200">ESC</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
