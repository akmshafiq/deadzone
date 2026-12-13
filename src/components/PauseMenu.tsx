import React from 'react';
import { Play, RotateCcw, Settings, BookOpen, Home, Maximize2, Minimize2 } from 'lucide-react';

interface PauseMenuProps {
  wave: number;
  score: number;
  kills: number;
  isFullscreen: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onOpenInstructions: () => void;
  onToggleFullscreen: () => void;
  onMainMenu: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  wave,
  score,
  kills,
  isFullscreen,
  onResume,
  onRestart,
  onOpenSettings,
  onOpenInstructions,
  onToggleFullscreen,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/80 p-6">
      <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-lg p-7">
        <div className="text-xs font-semibold tracking-wider text-amber-400 uppercase mb-1">
          Simulation Paused
        </div>
        <h2 className="text-2xl font-bold text-zinc-100 mb-2">Mission Suspended</h2>
        <div className="flex items-center gap-4 text-xs text-zinc-400 tabular-nums mb-6 pb-4 border-b border-zinc-800">
          <span>Wave {wave}</span>
          <span aria-hidden="true">·</span>
          <span>Score {score.toLocaleString()}</span>
          <span aria-hidden="true">·</span>
          <span>Kills {kills}</span>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume &amp; Lock Aim
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenSettings}
              className="h-10 flex items-center justify-center gap-2 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm font-medium cursor-pointer"
            >
              <Settings className="w-4 h-4 text-zinc-400" />
              Settings
            </button>
            <button
              type="button"
              onClick={onOpenInstructions}
              className="h-10 flex items-center justify-center gap-2 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm font-medium cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-zinc-400" />
              Instructions
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="w-full h-10 flex items-center justify-center gap-2 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm font-medium cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4 text-zinc-400" /> Exit Fullscreen
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 text-zinc-400" /> Enter Fullscreen
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full h-10 flex items-center justify-center gap-2 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm font-medium cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-zinc-400" />
            Restart Match
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full h-10 flex items-center justify-center gap-2 rounded-md bg-zinc-900 hover:bg-red-950/60 border border-zinc-800 hover:border-red-800 text-zinc-300 hover:text-red-200 text-sm font-medium cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
