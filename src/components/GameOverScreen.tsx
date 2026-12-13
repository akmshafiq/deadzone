import React from 'react';
import { RotateCcw, Home } from 'lucide-react';
import { MatchSummary } from '../game/types';

interface GameOverScreenProps {
  summary: MatchSummary;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  summary,
  onRestart,
  onMainMenu,
}) => {
  const mins = Math.floor(summary.durationSeconds / 60);
  const secs = summary.durationSeconds % 60;
  const timeStr = `${mins}:${String(secs).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/88 p-6">
      <div className="w-full max-w-md bg-zinc-950 border border-red-900/60 rounded-lg p-7">
        <div className="text-xs font-semibold tracking-wider text-red-400 uppercase mb-1">
          Operative Down
        </div>
        <h2 className="text-3xl font-extrabold text-zinc-100 mb-1">Signal Lost</h2>
        <p className="text-xs text-zinc-400 mb-6">
          {summary.isNewBest
            ? 'New personal survival record established.'
            : 'Hostile forces overwhelmed the containment perimeter.'}
        </p>

        <div className="grid grid-cols-2 gap-3 mb-6 tabular-nums">
          <div className="bg-zinc-900 border border-zinc-800 rounded-md p-3.5">
            <div className="text-xs text-zinc-400">Final Score</div>
            <div className="text-2xl font-bold text-amber-400 mt-0.5">
              {summary.score.toLocaleString()}
            </div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-md p-3.5">
            <div className="text-xs text-zinc-400">Best Score</div>
            <div className="text-2xl font-bold text-zinc-100 mt-0.5">
              {summary.bestScore.toLocaleString()}
            </div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-md p-3.5">
            <div className="text-xs text-zinc-400">Wave Reached</div>
            <div className="text-xl font-bold text-zinc-100 mt-0.5">{summary.wave}</div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-md p-3.5">
            <div className="text-xs text-zinc-400">Hostiles Eliminated</div>
            <div className="text-xl font-bold text-zinc-100 mt-0.5">{summary.kills}</div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-md p-3.5">
            <div className="text-xs text-zinc-400">Accuracy</div>
            <div className="text-xl font-bold text-zinc-100 mt-0.5">{summary.accuracy}%</div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-md p-3.5">
            <div className="text-xs text-zinc-400">Time Survived</div>
            <div className="text-xl font-bold text-zinc-100 mt-0.5">{timeStr}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Deploy Again
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full h-10 flex items-center justify-center gap-2 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-sm font-medium transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
